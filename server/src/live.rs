//! The players' side of the API: every answer is the player's whole view, and `GET /v1/events` sends
//! it again each time it changes.

use std::{
    collections::{BTreeSet, HashMap},
    convert::Infallible,
    net::{IpAddr, SocketAddr},
    sync::Mutex,
    time::Duration,
};

use axum::{
    extract::{ConnectInfo, FromRequestParts, Path, State},
    http::{header, request::Parts, StatusCode},
    response::{
        sse::{Event, KeepAlive, Sse},
        IntoResponse, Response,
    },
    routing::{delete, get, post, put},
    Json, Router,
};
use serde::Deserialize;
use tokio::sync::{broadcast, mpsc};
use tokio_stream::wrappers::ReceiverStream;

use crate::{address, message, social::{Aboard, Op, View, Whereabouts}, store::{Refusal, Store}, Shared};

const MAX_STREAMS: usize = 6;

pub struct Live {
    /// Streams open for each player.
    online: Mutex<HashMap<i64, usize>>,
    /// The players whose view changed.
    changes: broadcast::Sender<BTreeSet<i64>>,
}
impl Default for Live {
    fn default() -> Self {
        Self { online: Mutex::default(), changes: broadcast::channel(256).0 }
    }
}

fn view(app: &Shared, store: &Store, id: i64) -> Result<View, Refusal> {
    store.view(id, |p| app.live.online.lock().unwrap().contains_key(&p))
}

/// Does something for a player, tells all those it changes something for, and answers with the new view.
fn act(app: &Shared, id: i64, f: impl FnOnce(&mut Store) -> Result<(), Refusal>) -> Result<Json<View>, Refusal> {
    let mut store = app.store.lock().unwrap();
    let mut told = store.around(id)?;
    f(&mut store)?;
    told.extend(store.around(id)?);
    let _ = app.live.changes.send(told);
    Ok(Json(view(app, &store, id)?))
}

/// The player, from the key in the request.
pub struct Player(i64, IpAddr);
impl FromRequestParts<Shared> for Player {
    type Rejection = Response;
    async fn from_request_parts(parts: &mut Parts, app: &Shared) -> Result<Self, Response> {
        let Ok(ConnectInfo(peer)) = ConnectInfo::<SocketAddr>::from_request_parts(parts, app).await else { return Err(StatusCode::INTERNAL_SERVER_ERROR.into_response()) };
        let ip = address(app, &parts.headers, peer);
        if app.wrong_keys.reached(ip) {
            return Err(message(StatusCode::TOO_MANY_REQUESTS, "Trop d'essais : réessaie dans 15 minutes"));
        }
        let key = parts.headers.get(header::AUTHORIZATION).and_then(|v| v.to_str().ok()).and_then(|v| v.strip_prefix("Bearer "));
        let id = key.map(|k| app.store.lock().unwrap().player(k)).transpose().map_err(|e| Refusal::from(e).into_response())?.flatten();
        if id.is_none() { app.wrong_keys.count(ip); }
        id.map(|id| Self(id, ip)).ok_or_else(|| message(StatusCode::UNAUTHORIZED, "Profil inconnu du serveur"))
    }
}

#[derive(Deserialize)]
struct Name { name: String }
#[derive(Deserialize)]
struct Code { code: String }
#[derive(Deserialize)]
struct Found { name: String, #[serde(default)] ops: Vec<Op> }
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Boards { aboard: Option<Aboard> }
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Stands { place: Option<Whereabouts> }
#[derive(Deserialize)]
struct Tap { team: i64, op: Op }

type Seen = Result<Json<View>, Refusal>;

async fn register(State(app): State<Shared>, ConnectInfo(peer): ConnectInfo<SocketAddr>, headers: axum::http::HeaderMap, Json(body): Json<Name>) -> Result<Response, Refusal> {
    let ip = address(&app, &headers, peer);
    if app.registrations.reached(ip) { return Ok(message(StatusCode::TOO_MANY_REQUESTS, "Trop de profils créés : réessaie dans une heure")); }
    let mut store = app.store.lock().unwrap();
    let (key, id) = store.register(&body.name)?;
    app.registrations.count(ip);
    Ok((StatusCode::CREATED, Json(serde_json::json!({ "key": key, "view": view(&app, &store, id)? }))).into_response())
}

async fn me(State(app): State<Shared>, Player(id, _): Player) -> Seen { let store = app.store.lock().unwrap(); Ok(Json(view(&app, &store, id)?)) }
async fn rename(State(app): State<Shared>, Player(id, _): Player, Json(b): Json<Name>) -> Seen { act(&app, id, |s| s.rename(id, &b.name)) }
async fn board(State(app): State<Shared>, Player(id, ip): Player, Json(b): Json<Boards>) -> Seen {
    if app.taps.reached(ip) { return Err(Refusal::Busy); }
    app.taps.count(ip);
    act(&app, id, |s| s.board(id, b.aboard))
}
async fn stand(State(app): State<Shared>, Player(id, ip): Player, Json(b): Json<Stands>) -> Seen {
    if app.taps.reached(ip) { return Err(Refusal::Busy); }
    app.taps.count(ip);
    act(&app, id, |s| s.stand(id, b.place))
}
async fn forget(State(app): State<Shared>, Player(id, _): Player) -> Result<StatusCode, Refusal> {
    let mut store = app.store.lock().unwrap();
    let told = store.around(id)?;
    store.forget(id)?;
    let _ = app.live.changes.send(told);
    Ok(StatusCode::NO_CONTENT)
}

/// Codes are short: trying them all must not work.
fn guess(app: &Shared, ip: IpAddr) -> Result<(), Refusal> {
    if app.codes.reached(ip) { return Err(Refusal::Not("Trop de codes essayés : réessaie dans une heure")); }
    app.codes.count(ip);
    Ok(())
}
async fn ask(State(app): State<Shared>, Player(id, ip): Player, Json(b): Json<Code>) -> Seen { guess(&app, ip)?; act(&app, id, |s| s.ask(id, &b.code)) }
async fn accept(State(app): State<Shared>, Player(id, _): Player, Path(other): Path<i64>) -> Seen { act(&app, id, |s| s.accept(id, other)) }
async fn unfriend(State(app): State<Shared>, Player(id, _): Player, Path(other): Path<i64>) -> Seen { act(&app, id, |s| s.unfriend(id, other)) }
async fn found(State(app): State<Shared>, Player(id, _): Player, Json(b): Json<Found>) -> Seen { act(&app, id, |s| s.found(id, &b.name, &b.ops)) }
async fn leave(State(app): State<Shared>, Player(id, _): Player) -> Seen { act(&app, id, |s| s.leave(id)) }
async fn join(State(app): State<Shared>, Player(id, ip): Player, Json(b): Json<Code>) -> Seen { guess(&app, ip)?; act(&app, id, |s| s.join_code(id, &b.code)) }
async fn invite(State(app): State<Shared>, Player(id, _): Player, Path(friend): Path<i64>) -> Seen { act(&app, id, |s| s.invite(id, friend)) }
async fn accept_invite(State(app): State<Shared>, Player(id, _): Player, Path(team): Path<i64>) -> Seen { act(&app, id, |s| s.join_invite(id, team)) }
async fn decline(State(app): State<Shared>, Player(id, _): Player, Path(team): Path<i64>) -> Seen { act(&app, id, |s| s.decline(id, team)) }
async fn remove(State(app): State<Shared>, Player(id, _): Player, Path(member): Path<i64>) -> Seen { act(&app, id, |s| s.remove(id, member)) }
async fn tap(State(app): State<Shared>, Player(id, ip): Player, Json(b): Json<Tap>) -> Seen {
    if app.taps.reached(ip) { return Err(Refusal::Busy); }
    app.taps.count(ip);
    act(&app, id, |s| s.tap(id, b.team, &b.op))
}

// MARK: - The stream

/// The player is online as long as this lives.
struct Presence(Shared, i64);
impl Presence {
    fn new(app: &Shared, id: i64) -> Option<Self> {
        let mut online = app.live.online.lock().unwrap();
        let streams = online.entry(id).or_default();
        if *streams >= MAX_STREAMS { return None; }
        *streams += 1;
        let first = *streams == 1;
        drop(online);
        let presence = Self(app.clone(), id);
        if first { presence.tell(); }
        Some(presence)
    }
    fn tell(&self) {
        if let Ok(told) = self.0.store.lock().unwrap().around(self.1) { let _ = self.0.live.changes.send(told); }
    }
}
impl Drop for Presence {
    fn drop(&mut self) {
        let gone = {
            let mut online = self.0.live.online.lock().unwrap();
            let left = online.get(&self.1).map_or(0, |n| n - 1);
            if left == 0 { online.remove(&self.1); } else { online.insert(self.1, left); }
            left == 0
        };
        if gone { self.tell(); }
    }
}

async fn events(State(app): State<Shared>, Player(id, _): Player) -> Response {
    let mut changes = app.live.changes.subscribe();
    let Some(presence) = Presence::new(&app, id) else { return message(StatusCode::TOO_MANY_REQUESTS, "Trop de connexions pour ce profil") };
    let (tx, rx) = mpsc::channel::<Result<Event, Infallible>>(8);
    tokio::spawn(async move {
        let app = presence.0.clone();
        loop {
            let seen = { let store = app.store.lock().unwrap(); view(&app, &store, id) };
            // The profile is gone: so is the stream.
            let Ok(Ok(event)) = seen.map(|v| Event::default().json_data(v)) else { break };
            if tx.send(Ok(event)).await.is_err() { break }
            loop {
                tokio::select! {
                    () = tx.closed() => return,
                    change = changes.recv() => match change {
                        Ok(told) if !told.contains(&id) => {}
                        Err(broadcast::error::RecvError::Closed) => return,
                        _ => break, // for this player, or too many at once to tell
                    }
                }
            }
        }
    });
    let stream = Sse::new(ReceiverStream::new(rx)).keep_alive(KeepAlive::new().interval(Duration::from_secs(20)));
    ([("x-accel-buffering", "no"), ("cache-control", "no-store")], stream).into_response()
}

pub fn routes() -> Router<Shared> {
    Router::new()
        .route("/v1/players", post(register))
        .route("/v1/me", get(me).put(rename).delete(forget))
        .route("/v1/me/aboard", put(board))
        .route("/v1/me/place", put(stand))
        .route("/v1/friends", post(ask))
        .route("/v1/friends/{id}", put(accept).delete(unfriend))
        .route("/v1/group", post(found).delete(leave))
        .route("/v1/group/join", post(join))
        .route("/v1/group/taps", post(tap))
        .route("/v1/group/invites/{friend}", put(invite))
        .route("/v1/group/members/{id}", delete(remove))
        .route("/v1/invites/{team}", put(accept_invite).delete(decline))
        .route("/v1/events", get(events))
}
