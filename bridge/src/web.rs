//! Web server: serves the web app (embedded in the executable) and relays telemetry over a WebSocket.
//!
//! WebSocket protocol, JSON text messages:
//! - server → app: {"type":"auth","ok":bool}, {"type":"status","data":Status},
//!   {"type":"actions","data":[ActionInfo]}, {"type":"snapshot","data":Snapshot|null},
//!   {"type":"result","id":n,"data":TriggerReply}
//! - app → server: {"type":"trigger","id":n,"action":"v_...","holdMs":n?}, sent only when the player
//!   taps a control.

use std::sync::Arc;

use axum::{
    extract::{
        ws::{Message, WebSocket},
        Query, State, WebSocketUpgrade,
    },
    http::{header, StatusCode, Uri},
    response::{IntoResponse, Response},
    routing::get,
    Router,
};
use rust_embed::Embed;
use serde::Deserialize;
use tokio::sync::{mpsc, oneshot};

use crate::hub::{Command, Hub, TriggerReply};

#[derive(Embed)]
#[folder = "../web/"]
struct Assets;

#[derive(Clone)]
struct AppState {
    hub: Hub,
    access_code: Arc<str>,
}

pub fn router(hub: Hub, access_code: String) -> Router {
    Router::new()
        .route("/ws", get(websocket))
        .fallback(static_file)
        .with_state(AppState { hub, access_code: access_code.into() })
}

async fn static_file(uri: Uri) -> Response {
    let path = uri.path().trim_start_matches('/');
    let path = if path.is_empty() { "index.html" } else { path };
    match Assets::get(path) {
        Some(file) => {
            let mime = mime_guess::from_path(path).first_or_octet_stream();
            ([(header::CONTENT_TYPE, mime.as_ref().to_owned()), (header::CACHE_CONTROL, "no-cache".to_owned())], file.data)
                .into_response()
        }
        None => (StatusCode::NOT_FOUND, "Not found").into_response(),
    }
}

#[derive(Deserialize)]
struct WsQuery {
    k: Option<String>,
}

async fn websocket(State(state): State<AppState>, Query(query): Query<WsQuery>, upgrade: WebSocketUpgrade) -> Response {
    let authorized = query.k.as_deref().map(str::trim) == Some(&*state.access_code);
    upgrade.on_upgrade(move |socket| client(socket, state.hub, authorized))
}

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum Incoming {
    #[serde(rename_all = "camelCase")]
    Trigger { id: u64, action: String, hold_ms: Option<u32> },
}

fn text(value: serde_json::Value) -> Message {
    Message::Text(value.to_string().into())
}

async fn client(mut socket: WebSocket, mut hub: Hub, authorized: bool) {
    if !authorized {
        let _ = socket.send(text(serde_json::json!({ "type": "auth", "ok": false }))).await;
        let _ = socket.send(Message::Close(None)).await;
        return;
    }
    tracing::info!("web app connected");

    // First messages: current state.
    let hello = [
        text(serde_json::json!({ "type": "auth", "ok": true })),
        text(serde_json::json!({ "type": "status", "data": *hub.status.borrow_and_update() })),
        text(serde_json::json!({ "type": "actions", "data": **hub.actions.borrow_and_update() })),
        snapshot_message(hub.snapshot.borrow_and_update().clone()),
    ];
    for message in hello {
        if socket.send(message).await.is_err() {
            return;
        }
    }

    let (replies_tx, mut replies) = mpsc::channel::<(u64, TriggerReply)>(16);
    loop {
        let outgoing = tokio::select! {
            changed = hub.snapshot.changed() => {
                if changed.is_err() { break; }
                snapshot_message(hub.snapshot.borrow_and_update().clone())
            }
            changed = hub.status.changed() => {
                if changed.is_err() { break; }
                text(serde_json::json!({ "type": "status", "data": *hub.status.borrow_and_update() }))
            }
            changed = hub.actions.changed() => {
                if changed.is_err() { break; }
                text(serde_json::json!({ "type": "actions", "data": **hub.actions.borrow_and_update() }))
            }
            Some((id, reply)) = replies.recv() => {
                text(serde_json::json!({ "type": "result", "id": id, "data": reply }))
            }
            incoming = socket.recv() => {
                match incoming {
                    Some(Ok(Message::Text(body))) => {
                        handle(&body, &hub, &replies_tx).await;
                        continue;
                    }
                    Some(Ok(Message::Close(_))) | None | Some(Err(_)) => break,
                    Some(Ok(_)) => continue,
                }
            }
        };
        if socket.send(outgoing).await.is_err() {
            break;
        }
    }
    tracing::info!("web app disconnected");
}

fn snapshot_message(json: Option<Arc<str>>) -> Message {
    match json {
        Some(json) => Message::Text(json.as_ref().into()),
        None => text(serde_json::json!({ "type": "snapshot", "data": null })),
    }
}

/// An engine action id: letters, digits and underscores.
fn is_action_name(name: &str) -> bool {
    !name.is_empty() && name.len() <= 96 && name.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_')
}

async fn handle(body: &str, hub: &Hub, replies: &mpsc::Sender<(u64, TriggerReply)>) {
    let Ok(Incoming::Trigger { id, action, hold_ms }) = serde_json::from_str::<Incoming>(body) else {
        tracing::debug!("ignored message from web app");
        return;
    };
    if !is_action_name(&action) {
        let _ = replies.send((id, TriggerReply::new("notAllowed", "Nom d'action invalide"))).await;
        return;
    }
    let (reply_tx, reply_rx) = oneshot::channel();
    let command = Command { action, hold_ms: hold_ms.map(|ms| ms.min(10_000)), reply: reply_tx };
    if hub.commands.send(command).await.is_err() {
        let _ = replies.send((id, TriggerReply::new("notConnected", "Relais arrêté"))).await;
        return;
    }
    let replies = replies.clone();
    tokio::spawn(async move {
        let reply = reply_rx.await.unwrap_or_else(|_| TriggerReply::new("error", "Pas de réponse"));
        let _ = replies.send((id, reply)).await;
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn action_names() {
        assert!(is_action_name("v_power_toggle_weapons"));
        assert!(!is_action_name(""));
        assert!(!is_action_name("v_lights; rm"));
        assert!(!is_action_name(&"a".repeat(200)));
    }

    #[test]
    fn web_app_is_embedded() {
        assert!(Assets::get("index.html").is_some());
        assert!(Assets::get("app.js").is_some());
    }
}
