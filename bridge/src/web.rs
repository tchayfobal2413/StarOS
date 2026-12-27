//! Web server: serves the web app (embedded in the executable) and relays telemetry over a WebSocket.
//!
//! WebSocket protocol, JSON text messages:
//! - server → app: {"type":"auth","ok":bool}, {"type":"status","data":Status}, {"type":"catalog","data":...}
//!   (Star Map catalog status; the catalog itself is at /catalog.json, see catalog.rs),
//!   {"type":"actions","data":[ActionInfo]}, {"type":"snapshot","data":Snapshot|null},
//!   {"type":"result","id":n,"data":TriggerReply}, {"type":"nav","data":...} (destinations, see nav.rs)
//! The models/ folder next to the executable is served at /models/ (list at /models/index.json), so
//! the player can add 3D models without rebuilding; its files win over the models built into the app
//! (web/models/).
//!
//! - app → server: {"type":"trigger","id":n,"action":"v_...","holdMs":n?}, sent only when the player
//!   taps a control. Destinations: {"type":"navGo","id":n,"destination":"d1"} (plots the route),
//!   {"type":"navCancel","id":n} (cancels it),
//!   {"type":"navSave","id":n,"destinations":[{id?,name,query}]},
//!   {"type":"navSettings","id":n,"openKey":"F2","routeKey":"R","closeAfter":bool,"slowness":1.0,"viewKey"?:"F4+*","hangarKey"?:"LALT+N"},
//!   {"type":"viewReset","id":n} (presses the view reset shortcut in the game),
//!   {"type":"hangarCall","id":n} (presses the one that asks to land or take off),
//!   {"type":"heal","id":n} (the emergency heal: key 4, left click, key 1),
//!   {"type":"healSpeed","id":n,"speed":"fast"|"medium"|"slow"} (how long it waits between them),
//!   {"type":"shortcutsSave","id":n,"shortcuts":[{id,name,key,long}]} (the player's own shortcuts),
//!   {"type":"shortcut","id":n,"shortcut":"k1"} (presses one, once),
//!   {"type":"navCalibrate","id":n,"point":"search"|"result"},
//!   {"type":"navGoPlace","id":n,"node":"st4"} (a catalog place), {"type":"catalogRefresh","id":n};
//!   Anti-AFK: {"type":"afkStart","id":n,"minutes":30}, {"type":"afkStop","id":n};
//!   Hathor tracker (see hathor.rs): {"type":"hathorStep","id":n,"step":0..4,"done":bool},
//!   {"type":"hathorFire","id":n}, {"type":"hathorReset","id":n},
//!   Places added to the map (see places.rs): {"type":"placeAdd","id":n,"game":"…","name":"…","kind":"poi","parent":"p4"},
//!   {"type":"placeLink","id":n,"game":"…","name":"…","node":"st4"}, {"type":"placeIgnore","id":n,"game":"…","name":"…"},
//!   {"type":"placeForget","id":n,"game":"…"};
//!   {"type":"hathorSettings","id":n,"site":"…","durationMin":120,"respawnMin":45,"warnMin":5};
//!   each answered by a result.
//!   Power distribution (see power.rs): {"type":"powerRaise","id":n,"system":"weapons"|"thrusters"|"shields"},
//!   {"type":"powerReset","id":n}, {"type":"powerLevel","id":n,"system":...,"level":n},
//!   {"type":"powerPreset","id":n,"system":...|null}, {"type":"powerSettings","id":n,"settings":{...}},
//!   {"type":"powerLower","id":n,"system":...}, {"type":"powerShip","id":n,"ship":"<class name>","name":"...",
//!   "max":[w,t,s],"model":"triangle"|"independent"}, {"type":"powerShipForget","id":n,"ship":"..."};
//!   each answered by a result. The estimated levels come as {"type":"power","data":...}.
//!   Tiles shown (see layout.rs): {"type":"layoutSave","id":n,"layout":{"ship"|"foot"|"power":[{"id":"gear","shown":bool,"size"?:"small"|"wide"|"large"}]}}
//!   (the decks given replace the saved ones; an empty list is the default again), answered by a result;
//!   the saved tiles come as {"type":"layout","data":{...}}.
//! - server → app: {"type":"app","data":{"version":"0.2.28","update":"0.2.29"|null}} at connection
//!   and when the desktop app finds a newer version.
//!   Mining: {"type":"miningMode","id":n,"mode":"auto"|"on"|"off"}, {"type":"miningClear","id":n},
//!   {"type":"miningRefresh","id":n}; each answered by a result.
//!   {"type":"miningMarket","id":n,"mineral":"Quantainium"} is answered by
//!   {"type":"miningMarket","id":n,"data":Market|null,"error":string|null} (UEX prices, see mining.rs).
//! Voice commands (see voice.rs): {"type":"voiceSettings","id":n,"settings":{...}},
//!   {"type":"voicePhrases","id":n,"command":"gearDown","phrases":["…"]|null}, {"type":"voiceSay","id":n,"text":"…"} (demo),
//!   {"type":"voiceInstall","id":n} (downloads the better voice), {"type":"voiceMore","id":n,"voice":10} (Jessica and Pierre, then takes that one), {"type":"voiceTry","id":n};
//!   each answered by a result. State, phrases and last phrase heard come as {"type":"voice","data":{...}}.
//! Mining status (seat, readings read on screen, table) comes as {"type":"mining","data":...}; the
//! signature table itself is at /mining.json.

use std::net::SocketAddr;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;

use axum::{
    extract::{
        ws::{Message, WebSocket},
        ConnectInfo, Path as UrlPath, Query, State, WebSocketUpgrade,
    },
    http::{header, StatusCode, Uri},
    response::{IntoResponse, Response},
    routing::{get, post},
    Router,
};
use rust_embed::Embed;
use serde::Deserialize;
use tokio::sync::{mpsc, oneshot, watch};

use crate::{
    blueprints,
    catalog,
    fleet,
    hathor::Hathor,
    places,
    layout::{Layout, Layouts},
    report::Report,
    sessions,
    activities,
    online::{self, Online, Op},
    power::{Model as PowerModel, Power, Settings as PowerSettings},
    hub::{Command, Hub, TriggerReply},
    mining::{Mining, Mode},
    nav::{DestinationIn, HealSpeed, Nav, Shortcut},
    voice::{Settings as VoiceSettings, Voice},
};

#[derive(Embed)]
#[folder = "../web/"]
pub(crate) struct Assets;

/// Called when another copy of the bridge is started on this PC: shows this one instead.
pub type OnShow = Arc<dyn Fn() + Send + Sync>;

#[derive(Clone)]
struct AppState {
    hub: Hub,
    nav: Arc<Nav>,
    catalog: Arc<catalog::Store>,
    mining: Arc<Mining>,
    hathor: Arc<Hathor>,
    layouts: Arc<Layouts>,
    power: Arc<Power>,
    fleet: Arc<fleet::Store>,
    blueprints: Arc<blueprints::Store>,
    sessions: Arc<sessions::Store>,
    activities: Arc<activities::Store>,
    online: Arc<Online>,
    voice: Arc<Voice>,
    report: Report,
    /// Can change while running ("new code" in the desktop window).
    access_code: watch::Receiver<Arc<str>>,
    /// A newer version on offer (desktop app's update check).
    update: watch::Receiver<Option<Arc<str>>>,
    models: Arc<PathBuf>,
    /// Web apps connected right now.
    clients: Arc<AtomicUsize>,
    on_show: Option<OnShow>,
}

/// Serve it with `into_make_service_with_connect_info::<SocketAddr>()`.
pub fn router(
    hub: Hub,
    nav: Arc<Nav>,
    catalog: Arc<catalog::Store>,
    mining: Arc<Mining>,
    hathor: Arc<Hathor>,
    layouts: Arc<Layouts>,
    power: Arc<Power>,
    fleet: Arc<fleet::Store>,
    blueprints: Arc<blueprints::Store>,
    sessions: Arc<sessions::Store>,
    activities: Arc<activities::Store>,
    online: Arc<Online>,
    voice: Arc<Voice>,
    report: Report,
    access_code: watch::Receiver<Arc<str>>,
    update: watch::Receiver<Option<Arc<str>>>,
    models: PathBuf,
    clients: Arc<AtomicUsize>,
    on_show: Option<OnShow>,
) -> Router {
    Router::new()
        .route("/ws", get(websocket))
        .route("/catalog.json", get(catalog_file))
        .route("/mining.json", get(mining_file))
        .route("/blueprints.json", get(blueprints_file))
        .route("/blueprint-how/{id}", get(blueprint_how))
        .route("/blueprint-image", get(blueprint_image))
        .route("/models/index.json", get(model_list))
        .route("/models/{file}", get(model_file))
        .route("/local/show", post(show))
        .fallback(static_file)
        .with_state(AppState { hub, nav, catalog, mining, hathor, layouts, power, fleet, blueprints, sessions, activities, online, voice, report, access_code, update, models: Arc::new(models), clients, on_show })
}

/// From this PC only: another copy of the bridge asks this one to show its window, then quits.
async fn show(State(state): State<AppState>, ConnectInfo(peer): ConnectInfo<SocketAddr>) -> StatusCode {
    match &state.on_show {
        Some(on_show) if peer.ip().is_loopback() => {
            on_show();
            StatusCode::NO_CONTENT
        }
        _ => StatusCode::NOT_FOUND,
    }
}

const MODEL_EXTENSIONS: [&str; 8] = ["glb", "gltf", "bin", "json", "png", "jpg", "jpeg", "webp"];

/// A plain file name in the models folder, with an extension a model may use. No paths.
fn is_model_file(name: &str) -> bool {
    let extension = Path::new(name).extension().and_then(|e| e.to_str()).map(str::to_ascii_lowercase);
    !name.is_empty()
        && name.len() <= 128
        && !name.starts_with('.')
        && name.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.' | ' '))
        && extension.is_some_and(|e| MODEL_EXTENSIONS.contains(&e.as_str()))
}

async fn model_list(State(state): State<AppState>) -> Response {
    let mut names = Vec::new();
    if let Ok(mut entries) = tokio::fs::read_dir(&*state.models).await {
        while let Ok(Some(entry)) = entries.next_entry().await {
            if let Some(name) = entry.file_name().to_str() {
                if is_model_file(name) {
                    names.push(name.to_owned());
                }
            }
        }
    }
    for path in Assets::iter() {
        if let Some(name) = path.strip_prefix("models/") {
            if is_model_file(name) && !names.iter().any(|n| n == name) {
                names.push(name.to_owned());
            }
        }
    }
    names.sort();
    ([(header::CACHE_CONTROL, "no-cache")], axum::Json(names)).into_response()
}

async fn model_file(State(state): State<AppState>, UrlPath(file): UrlPath<String>) -> Response {
    if !is_model_file(&file) {
        return (StatusCode::NOT_FOUND, "Not found").into_response();
    }
    let data = match tokio::fs::read(state.models.join(&file)).await {
        Ok(data) => Some(data),
        Err(_) => Assets::get(&format!("models/{file}")).map(|f| f.data.into_owned()),
    };
    match data {
        Some(data) => {
            let mime = match Path::new(&file).extension().and_then(|e| e.to_str()).map(str::to_ascii_lowercase).as_deref() {
                Some("glb") => "model/gltf-binary".to_owned(),
                Some("gltf") => "model/gltf+json".to_owned(),
                _ => mime_guess::from_path(&file).first_or_octet_stream().to_string(),
            };
            ([(header::CONTENT_TYPE, mime), (header::CACHE_CONTROL, "no-cache".to_owned())], data).into_response()
        }
        None => (StatusCode::NOT_FOUND, "Not found").into_response(),
    }
}

/// Public game data (UEX), so served like the web app's own files.
async fn catalog_file(State(state): State<AppState>) -> Response {
    let json = state.catalog.json();
    ([(header::CONTENT_TYPE, "application/json"), (header::CACHE_CONTROL, "no-cache")], json.to_string()).into_response()
}

/// Public game data (Star Citizen Wiki): the mining signatures.
async fn mining_file(State(state): State<AppState>) -> Response {
    let json = state.mining.json();
    ([(header::CONTENT_TYPE, "application/json"), (header::CACHE_CONTROL, "no-cache")], json.to_string()).into_response()
}

/// The full list of blueprints (community wiki), public too.
async fn blueprints_file(State(state): State<AppState>) -> Response {
    let json = state.blueprints.json();
    ([(header::CONTENT_TYPE, "application/json"), (header::CACHE_CONTROL, "no-cache")], json.to_string()).into_response()
}

/// The missions that give a blueprint of the list (community wiki), public too.
async fn blueprint_how(State(state): State<AppState>, axum::extract::Path(id): axum::extract::Path<String>) -> Response {
    axum::Json(state.blueprints.how(&id).await).into_response()
}

#[derive(serde::Deserialize)]
struct Item {
    name: String,
}

/// The picture of what a blueprint of the list makes (community wiki), public too.
async fn blueprint_image(State(state): State<AppState>, axum::extract::Query(item): axum::extract::Query<Item>) -> Response {
    let picture = state.blueprints.image(&item.name).await.and_then(|b| Some((crate::blueprint_images::kind(&b)?, b)));
    match picture {
        Some((kind, bytes)) => ([(header::CONTENT_TYPE, kind), (header::CACHE_CONTROL, "max-age=604800")], bytes).into_response(),
        None => (StatusCode::NOT_FOUND, [(header::CACHE_CONTROL, "no-store")], "Not found").into_response(),
    }
}

async fn static_file(uri: Uri, headers: axum::http::HeaderMap) -> Response {
    let path = uri.path().trim_start_matches('/');
    let path = if path.is_empty() { "index.html" } else { path };
    match Assets::get(path) {
        Some(file) => {
            let mime = mime_guess::from_path(path).first_or_octet_stream();
            // The tablet asks at each opening, but only downloads again what changed.
            let tag = format!("\"{}\"", file.metadata.sha256_hash().iter().take(16).map(|b| format!("{b:02x}")).collect::<String>());
            let known = headers.get(header::IF_NONE_MATCH).and_then(|v| v.to_str().ok()).is_some_and(|v| v.contains(&tag));
            let about = [(header::CONTENT_TYPE, mime.as_ref().to_owned()), (header::CACHE_CONTROL, "no-cache".to_owned()), (header::ETAG, tag)];
            if known { (StatusCode::NOT_MODIFIED, about).into_response() } else { (about, file.data).into_response() }
        }
        None => (StatusCode::NOT_FOUND, "Not found").into_response(),
    }
}

#[derive(Deserialize)]
struct WsQuery {
    k: Option<String>,
}

async fn websocket(State(state): State<AppState>, Query(query): Query<WsQuery>, upgrade: WebSocketUpgrade) -> Response {
    let code = state.access_code.borrow().clone();
    let authorized = query.k.as_deref().map(str::trim) == Some(&*code);
    upgrade.on_upgrade(move |socket| async move {
        if authorized {
            state.clients.fetch_add(1, Ordering::Relaxed);
        }
        client(socket, state.hub, state.nav, state.catalog, state.mining, state.hathor, state.layouts, state.power, state.fleet, state.blueprints, state.sessions, state.activities, state.online, state.voice, state.report, state.update, authorized).await;
        if authorized {
            state.clients.fetch_sub(1, Ordering::Relaxed);
        }
    })
}

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum Incoming {
    #[serde(rename_all = "camelCase")]
    Trigger { id: u64, action: String, hold_ms: Option<u32> },
    NavGo { id: u64, destination: String },
    NavSave { id: u64, destinations: Vec<DestinationIn> },
    #[serde(rename_all = "camelCase")]
    NavSettings {
        id: u64,
        open_key: String,
        route_key: String,
        close_after: bool,
        slowness: f64,
        #[serde(default)]
        view_key: Option<String>,
        #[serde(default)]
        hangar_key: Option<String>,
    },
    ViewReset { id: u64 },
    HangarCall { id: u64 },
    Heal { id: u64 },
    HealSpeed { id: u64, speed: HealSpeed },
    NavCancel { id: u64 },
    ShortcutsSave { id: u64, shortcuts: Vec<Shortcut> },
    Shortcut { id: u64, shortcut: String },
    NavCalibrate { id: u64, point: String },
    NavGoPlace { id: u64, node: String },
    CatalogRefresh { id: u64 },
    AfkStart { id: u64, minutes: u32 },
    AfkStop { id: u64 },
    MiningMode { id: u64, mode: Mode },
    MiningClear { id: u64 },
    MiningRefresh { id: u64 },
    MiningMarket { id: u64, mineral: String },
}

fn text(value: serde_json::Value) -> Message {
    Message::Text(value.to_string().into())
}

async fn client(
    mut socket: WebSocket,
    mut hub: Hub,
    nav: Arc<Nav>,
    catalog: Arc<catalog::Store>,
    mining: Arc<Mining>,
    hathor: Arc<Hathor>,
    layouts: Arc<Layouts>,
    power: Arc<Power>,
    fleet: Arc<fleet::Store>,
    blueprints: Arc<blueprints::Store>,
    sessions: Arc<sessions::Store>,
    activities: Arc<activities::Store>,
    online: Arc<Online>,
    voice: Arc<Voice>,
    report: Report,
    mut update: watch::Receiver<Option<Arc<str>>>,
    authorized: bool,
) {
    if !authorized {
        let _ = socket.send(text(serde_json::json!({ "type": "auth", "ok": false }))).await;
        let _ = socket.send(Message::Close(None)).await;
        return;
    }
    tracing::info!("web app connected");
    let mut nav_state = nav.subscribe();
    let mut catalog_state = catalog.subscribe();
    hathor.publish();
    let mut hathor_state = hathor.subscribe();
    let mut power_state = power.subscribe();
    let mut layout_state = layouts.subscribe();
    let mut mining_state = mining.subscribe();
    let mut fleet_state = fleet.subscribe();
    let mut sessions_state = sessions.subscribe();
    let mut activities_state = activities.subscribe();
    let mut blueprints_state = blueprints.subscribe();
    let mut online_state = online.subscribe();
    let mut voice_state = voice.subscribe();

    // First messages: current state.
    let hello = [
        text(serde_json::json!({ "type": "auth", "ok": true })),
        text(serde_json::json!({ "type": "status", "data": *hub.status.borrow_and_update() })),
        text(serde_json::json!({ "type": "actions", "data": **hub.actions.borrow_and_update() })),
        snapshot_message(hub.snapshot.borrow_and_update().clone()),
        Message::Text(nav_state.borrow_and_update().as_ref().into()),
        Message::Text(catalog_state.borrow_and_update().as_ref().into()),
        Message::Text(hathor_state.borrow_and_update().as_ref().into()),
        Message::Text(power_state.borrow_and_update().as_ref().into()),
        Message::Text(layout_state.borrow_and_update().as_ref().into()),
        Message::Text(fleet_state.borrow_and_update().as_ref().into()),
        Message::Text(sessions_state.borrow_and_update().as_ref().into()),
        Message::Text(activities_state.borrow_and_update().as_ref().into()),
        Message::Text(blueprints_state.borrow_and_update().as_ref().into()),
        Message::Text(online_state.borrow_and_update().as_ref().into()),
        Message::Text(voice_state.borrow_and_update().as_ref().into()),
        app_message(&update.borrow_and_update()),
        Message::Text(mining_state.borrow_and_update().as_ref().into()),
    ];
    for message in hello {
        if socket.send(message).await.is_err() {
            return;
        }
    }

    let (replies_tx, mut replies) = mpsc::channel::<(u64, TriggerReply)>(16);
    let (others_tx, mut others) = mpsc::channel::<serde_json::Value>(8);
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
            changed = catalog_state.changed() => {
                if changed.is_err() { break; }
                Message::Text(catalog_state.borrow_and_update().as_ref().into())
            }
            changed = hathor_state.changed() => {
                if changed.is_err() { break; }
                Message::Text(hathor_state.borrow_and_update().as_ref().into())
            }
            changed = update.changed() => {
                if changed.is_err() { break; }
                app_message(&update.borrow_and_update())
            }
            changed = power_state.changed() => {
                if changed.is_err() { break; }
                Message::Text(power_state.borrow_and_update().as_ref().into())
            }
            changed = layout_state.changed() => {
                if changed.is_err() { break; }
                Message::Text(layout_state.borrow_and_update().as_ref().into())
            }
            changed = mining_state.changed() => {
                if changed.is_err() { break }
                Message::Text(mining_state.borrow_and_update().as_ref().into())
            }
            changed = activities_state.changed() => {
                if changed.is_err() { break }
                Message::Text(activities_state.borrow_and_update().as_ref().into())
            }
            changed = online_state.changed() => {
                if changed.is_err() { break }
                Message::Text(online_state.borrow_and_update().as_ref().into())
            }
            changed = voice_state.changed() => {
                if changed.is_err() { break }
                Message::Text(voice_state.borrow_and_update().as_ref().into())
            }
            changed = sessions_state.changed() => {
                if changed.is_err() { break }
                Message::Text(sessions_state.borrow_and_update().as_ref().into())
            }
            Some(message) = others.recv() => text(message),
            changed = fleet_state.changed() => {
                if changed.is_err() { break; }
                Message::Text(fleet_state.borrow_and_update().as_ref().into())
            }
            changed = blueprints_state.changed() => {
                if changed.is_err() { break; }
                Message::Text(blueprints_state.borrow_and_update().as_ref().into())
            }
            changed = nav_state.changed() => {
                if changed.is_err() { break; }
                Message::Text(nav_state.borrow_and_update().as_ref().into())
            }
            Some((id, reply)) = replies.recv() => {
                text(serde_json::json!({ "type": "result", "id": id, "data": reply }))
            }
            incoming = socket.recv() => {
                match incoming {
                    Some(Ok(Message::Text(body))) => {
                        if let Ok(tap) = serde_json::from_str::<TapIn>(&body) {
                            let (id, op) = tap.op();
                            let _ = replies_tx.send((id, online.tap(op))).await;
                            continue;
                        }
                        if let Ok(edit) = serde_json::from_str::<online::Edit>(&body) {
                            let (online, replies) = (online.clone(), replies_tx.clone());
                            tokio::spawn(async move { let _ = replies.send(online.edit(edit).await).await; });
                            continue;
                        }
                        if let Ok(edit) = serde_json::from_str::<places::Edit>(&body) {
                            let _ = replies_tx.send((edit.id(), catalog.edit(edit))).await;
                            continue;
                        }
                        if let Ok(ask) = serde_json::from_str::<ReportIn>(&body) {
                            let (report, replies) = (report.clone(), replies_tx.clone());
                            tokio::task::spawn_blocking(move || {
                                let (id, text) = match ask {
                                    ReportIn::BugReport { id } => (id, report.text()),
                                    ReportIn::GameKeys { id } => (id, serde_json::to_string(&report.game_keys()).unwrap_or_default()),
                                };
                                let _ = replies.blocking_send((id, TriggerReply::new("ok", text)));
                            });
                            continue;
                        }
                        if let Ok(message) = serde_json::from_str::<VoiceIn>(&body) {
                            let (voice, replies) = (voice.clone(), replies_tx.clone());
                            tokio::spawn(async move {
                                let _ = replies.send(match message {
                                    VoiceIn::VoiceSettings { id, settings } => (id, voice.save_settings(settings)),
                                    VoiceIn::VoicePhrases { id, command, phrases } => (id, voice.save_phrases(&command, phrases)),
                                    VoiceIn::VoiceSay { id, text } => (id, voice.simulate(&text).await),
                                    VoiceIn::VoiceInstall { id } => (id, voice.install_better()),
                                    VoiceIn::VoiceMore { id, voice: n } => (id, voice.install_more(n)),
                                    VoiceIn::VoiceTry { id } => (id, voice.try_voice()),
                                }).await;
                            });
                            continue;
                        }
                        if let Ok(edit) = serde_json::from_str::<sessions::Edit>(&body) {
                            let _ = replies_tx.send(sessions.edit(edit)).await;
                            continue;
                        }
                        if let Ok(edit) = serde_json::from_str::<fleet::Edit>(&body) {
                            let _ = replies_tx.send(fleet.edit(edit)).await;
                            continue;
                        }
                        if let Ok(edit) = serde_json::from_str::<blueprints::Edit>(&body) {
                            let _ = replies_tx.send(blueprints.edit(edit)).await;
                            continue;
                        }
                        if let Ok(LayoutIn::LayoutSave { id, layout }) = serde_json::from_str::<LayoutIn>(&body) {
                            let _ = replies_tx.send((id, layouts.save(layout))).await;
                            continue;
                        }
                        if let Ok(message) = serde_json::from_str::<PowerIn>(&body) {
                            let power = power.clone();
                            let replies = replies_tx.clone();
                            tokio::spawn(async move {
                                let _ = replies.send(power_message(&power, message).await).await;
                            });
                            continue;
                        }
                        handle(&body, &hub, &nav, &catalog, &mining, &replies_tx, &others_tx).await;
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

/// What the player ticks and times (see hathor.rs, activities.rs), answered at once by a result.
#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "camelCase", rename_all_fields = "camelCase")]
enum TapIn {
    HathorStep { id: u64, step: usize, done: bool },
    HathorFire { id: u64 },
    HathorReset { id: u64 },
    HathorSettings { id: u64, site: String, duration_min: u32, respawn_min: u32, warn_min: u32 },
    ActivityStep { id: u64, key: String, done: bool },
    /// Starts the timer as if `ago` ms had already passed; None stops it.
    ActivityTimer { id: u64, key: String, ago: Option<u64> },
    ActivityReset { id: u64, activity: String },
    GroupMeet { id: u64, place: Option<online::Spot> },
}

impl TapIn {
    fn op(self) -> (u64, Op) {
        match self {
            TapIn::HathorStep { id, step, done } => (id, Op::HathorStep { step, done }),
            TapIn::GroupMeet { id, place } => (id, Op::Meet { place }),
            TapIn::HathorFire { id } => (id, Op::HathorFire { ago: 0 }),
            TapIn::HathorReset { id } => (id, Op::HathorReset),
            TapIn::HathorSettings { id, site, duration_min, respawn_min, warn_min } => (id, Op::HathorSettings { site, duration_min, respawn_min, warn_min }),
            TapIn::ActivityStep { id, key, done } => (id, Op::Step { key, done }),
            TapIn::ActivityTimer { id, key, ago } => (id, Op::Timer { key, ago }),
            TapIn::ActivityReset { id, activity } => (id, Op::Reset { activity }),
        }
    }
}

/// What is read on demand, in the result's message: the text of a bug report, for the player to read
/// (see report.rs), and the shortcuts changed in the game (JSON, see gamekeys.rs).
#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum ReportIn {
    BugReport { id: u64 },
    GameKeys { id: u64 },
}

/// Voice commands (see voice.rs), answered by a result.
#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum VoiceIn {
    VoiceSettings { id: u64, settings: VoiceSettings },
    /// None: the default phrases again.
    VoicePhrases { id: u64, command: String, phrases: Option<Vec<String>> },
    /// Demo only: a phrase typed instead of said.
    VoiceSay { id: u64, text: String },
    /// Downloads the better voice (speech.rs).
    VoiceInstall { id: u64 },
    /// Downloads Jessica and Pierre, then takes this one.
    VoiceMore { id: u64, voice: u8 },
    /// Says a sentence with the voice chosen.
    VoiceTry { id: u64 },
}

/// Tiles shown (see layout.rs).
#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum LayoutIn {
    LayoutSave { id: u64, layout: Layout },
}

/// Power distribution messages (see power.rs): key presses, answered by a result.
#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum PowerIn {
    PowerRaise { id: u64, system: String },
    PowerLower { id: u64, system: String },
    PowerShip { id: u64, ship: String, name: String, max: [u8; 3], model: PowerModel },
    PowerShipForget { id: u64, ship: String },
    PowerReset { id: u64 },
    PowerLevel { id: u64, system: String, level: u8 },
    PowerPreset { id: u64, system: Option<String> },
    PowerSettings { id: u64, settings: PowerSettings },
}

async fn power_message(power: &Arc<Power>, message: PowerIn) -> (u64, TriggerReply) {
    match message {
        PowerIn::PowerRaise { id, system } => (id, power.raise(&system).await),
        PowerIn::PowerLower { id, system } => (id, power.lower(&system).await),
        PowerIn::PowerShip { id, ship, name, max, model } => (id, power.save_ship(&ship, &name, max, model)),
        PowerIn::PowerShipForget { id, ship } => (id, power.forget_ship(&ship)),
        PowerIn::PowerReset { id } => (id, power.reset().await),
        PowerIn::PowerLevel { id, system, level } => (id, power.set_level(&system, level).await),
        PowerIn::PowerPreset { id, system } => (id, power.preset(system.as_deref()).await),
        PowerIn::PowerSettings { id, settings } => (id, power.save_settings(settings)),
    }
}

/// This program's version, and a newer one if the desktop app found one: the web app reloads
/// itself when the version changes (after an update) and shows the newer one.
fn app_message(update: &Option<Arc<str>>) -> Message {
    text(serde_json::json!({ "type": "app", "data": { "version": env!("CARGO_PKG_VERSION"), "update": update.as_deref() } }))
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

async fn handle(
    body: &str,
    hub: &Hub,
    nav: &Arc<Nav>,
    catalog: &Arc<catalog::Store>,
    mining: &Arc<Mining>,
    replies: &mpsc::Sender<(u64, TriggerReply)>,
    others: &mpsc::Sender<serde_json::Value>,
) {
    let (id, action, hold_ms) = match serde_json::from_str::<Incoming>(body) {
        Ok(Incoming::Trigger { id, action, hold_ms }) => (id, action, hold_ms),
        Ok(Incoming::MiningMarket { id, mineral }) => {
            let mining = mining.clone();
            let others = others.clone();
            tokio::spawn(async move {
                let message = match mining.market(&mineral).await {
                    Ok(market) => serde_json::json!({ "type": "miningMarket", "id": id, "data": market, "error": null }),
                    Err(error) => serde_json::json!({ "type": "miningMarket", "id": id, "data": null, "error": error }),
                };
                let _ = others.send(message).await;
            });
            return;
        }
        Ok(other) => {
            // Destination messages: answered in the background (a macro takes a few seconds).
            let nav = nav.clone();
            let catalog = catalog.clone();
            let mining = mining.clone();
            let replies = replies.clone();
            tokio::spawn(async move {
                let (id, reply) = match other {
                    Incoming::NavGo { id, destination } => (id, nav.go(&destination).await),
                    Incoming::AfkStart { id, minutes } => (id, nav.afk_start(minutes)),
                    Incoming::AfkStop { id } => (id, nav.afk_stop()),
                    Incoming::NavSave { id, destinations } => (id, nav.save_destinations(destinations)),
                    Incoming::NavSettings { id, open_key, route_key, close_after, slowness, view_key, hangar_key } => {
                        (id, nav.save_settings(open_key, route_key, close_after, slowness, view_key, hangar_key))
                    }
                    Incoming::NavCalibrate { id, point } => (id, nav.calibrate(&point).await),
                    Incoming::NavCancel { id } => (id, nav.cancel_route().await),
                    Incoming::ViewReset { id } => (id, nav.view_reset().await),
                    Incoming::HangarCall { id } => (id, nav.hangar_call().await),
                    Incoming::Heal { id } => (id, nav.heal().await),
                    Incoming::HealSpeed { id, speed } => (id, nav.save_heal_speed(speed)),
                    Incoming::ShortcutsSave { id, shortcuts } => (id, nav.save_shortcuts(shortcuts)),
                    Incoming::Shortcut { id, shortcut } => (id, nav.shortcut(&shortcut).await),
                    Incoming::NavGoPlace { id, node } => match catalog.find(&node) {
                        Some(place) => (id, nav.go_to(&place.name, place.query()).await),
                        None => (id, TriggerReply::new("notAllowed", "Lieu absent du catalogue")),
                    },
                    Incoming::CatalogRefresh { id } => {
                        catalog.refresh().await;
                        (id, TriggerReply::new("ok", ""))
                    }
                    Incoming::MiningMode { id, mode } => {
                        mining.set_mode(mode);
                        (id, TriggerReply::new("ok", ""))
                    }
                    Incoming::MiningClear { id } => {
                        mining.clear_readings();
                        (id, TriggerReply::new("ok", ""))
                    }
                    Incoming::MiningRefresh { id } => {
                        mining.refresh(true).await;
                        (id, TriggerReply::new("ok", ""))
                    }
                    Incoming::Trigger { .. } | Incoming::MiningMarket { .. } => unreachable!(),
                };
                let _ = replies.send((id, reply)).await;
            });
            return;
        }
        Err(_) => {
            tracing::debug!("ignored message from web app");
            return;
        }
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
    fn model_files() {
        assert!(is_model_file("anvil-asgard.glb"));
        assert!(is_model_file("Asgard v2.GLTF"));
        assert!(is_model_file("anvil-asgard.json"));
        assert!(!is_model_file("../secret.glb"));
        assert!(!is_model_file("a/b.glb"));
        assert!(!is_model_file("..\\b.glb"));
        assert!(!is_model_file(".hidden.glb"));
        assert!(!is_model_file("staros-bridge.toml"));
        assert!(!is_model_file("model.exe"));
    }

    #[test]
    fn asgard_model_is_embedded() {
        assert!(Assets::get("models/anvil-asgard.glb").is_some());
        assert!(Assets::get("models/anvil-asgard.json").is_some());
    }

    #[tokio::test]
    async fn files_already_there_are_not_sent_again() {
        let ask = |tag: Option<header::HeaderValue>| {
            let mut headers = axum::http::HeaderMap::new();
            if let Some(tag) = tag { headers.insert(header::IF_NONE_MATCH, tag); }
            static_file(Uri::from_static("/app.js"), headers)
        };
        let first = ask(None).await;
        assert_eq!(first.status(), StatusCode::OK);
        let tag = first.headers()[header::ETAG].clone();
        assert_eq!(ask(Some(tag)).await.status(), StatusCode::NOT_MODIFIED);
        assert_eq!(ask(Some(header::HeaderValue::from_static("\"old\""))).await.status(), StatusCode::OK);
    }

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
