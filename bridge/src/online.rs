//! The StarOS server (server/ in the repository): the Star Map places players share, friends, and
//! groups that tick the same Hathor site and executive hangar together. Optional: without it, or
//! while it can't be reached, everything goes on here.
//!
//! What leaves this PC, and nothing else: a place the player taps to share (name, kind, world), the
//! name they chose, their friends and group, and in a group what they tick and time in StarOS and the
//! ship they pick by hand for the squadron. Never telemetry: no position, ship flown, game id or account.

use std::{
    collections::{BTreeMap, VecDeque},
    path::PathBuf,
    sync::{Arc, Mutex},
    time::{Duration, SystemTime, UNIX_EPOCH},
};

use reqwest::{header, Method, StatusCode};
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use serde_json::{json, Value};
use tokio::sync::watch;

use crate::{activities, catalog, hathor, hub::TriggerReply};

pub const ONLINE_FILE: &str = "staros-online.json";
/// Used unless the player gives another.
const DEFAULT_SERVER: &str = "https://staros.dev-board.cloud";
const MAP_EVERY: Duration = Duration::from_secs(120);
/// The server says something every 20 s.
const SILENCE: Duration = Duration::from_secs(50);
/// A tap that could not leave for this long is dropped: the group has moved on.
const TAP_LIFE_MS: u64 = 15 * 60_000;

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}

// MARK: - Taps

/// One tap in the Hathor tracker or an activity, for this PC alone or for the group. Same as on the server.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(tag = "op", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Op {
    Step { key: String, done: bool },
    /// As if `ago` ms had already passed; None stops it.
    Timer { key: String, ago: Option<u64> },
    Reset { activity: String },
    HathorStep { step: usize, done: bool },
    HathorFire { ago: u64 },
    HathorReset,
    HathorSettings { site: String, duration_min: u32, respawn_min: u32, warn_min: u32 },
    /// Where the group meets, picked on the map; None calls it off. In a group only.
    Meet { place: Option<Spot> },
}

/// A place of the map by its names: the ids differ from one PC to another.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Spot { pub name: String, pub parent: String, pub system: String }

/// The same, for where a member is or goes.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Standing { pub name: String, pub parent: String, pub system: String, pub going: bool }

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
struct Meeting {
    #[serde(flatten)]
    place: Spot,
    /// Who chose it; empty until the server has it.
    #[serde(default)]
    by: String,
    at: u64,
}

impl Op {
    fn is_hathor(&self) -> bool {
        matches!(self, Op::HathorStep { .. } | Op::HathorFire { .. } | Op::HathorReset | Op::HathorSettings { .. })
    }

    /// `at`: when it was tapped.
    fn apply(&self, at: u64, site: &mut hathor::State, activities: &mut activities::State) -> Result<(), String> {
        match self {
            Op::Meet { .. } => return Err("Tu n'es dans aucun groupe".into()),
            Op::Step { key, done } => activities.step(key, *done),
            Op::Timer { key, ago } => activities.timer(key, ago.map(|ago| at.saturating_sub(ago))),
            Op::Reset { activity } => { activities.reset(activity); Ok(()) }
            Op::HathorStep { step, done } => site.step(*step, *done),
            Op::HathorFire { ago } => { site.fire(at.saturating_sub(*ago)); Ok(()) }
            Op::HathorReset => { site.reset(); Ok(()) }
            Op::HathorSettings { site: name, duration_min, respawn_min, warn_min } => { site.settings(name, *duration_min, *respawn_min, *warn_min); Ok(()) }
        }
    }

    /// The same on what a group shares.
    fn apply_to(&self, at: u64, shared: &mut Shared) -> Result<(), String> {
        let Op::Meet { place } = self else { return self.apply(at, &mut shared.hathor, &mut shared.activities) };
        shared.meet = place.clone().map(|place| Meeting { place, by: String::new(), at });
        Ok(())
    }

    /// As it is sent, `late` ms after the tap.
    fn sent(&self, late: u64) -> Op {
        match self.clone() {
            Op::Timer { key, ago: Some(ago) } => Op::Timer { key, ago: Some(ago + late) },
            Op::HathorFire { ago } => Op::HathorFire { ago: ago + late },
            op => op,
        }
    }
}

/// What this PC has ticked, for a new group to start from.
fn ops_of(site: &hathor::State, activities: &activities::State, now: u64) -> Vec<Op> {
    let mut ops = vec![Op::HathorSettings { site: site.site.clone(), duration_min: site.duration_min, respawn_min: site.respawn_min, warn_min: site.warn_min }];
    ops.extend(site.fired_at.map(|at| Op::HathorFire { ago: now.saturating_sub(at) }));
    ops.extend(site.steps.iter().enumerate().map(|(step, done)| Op::HathorStep { step, done: *done }));
    ops.extend(activities.done.iter().map(|key| Op::Step { key: key.clone(), done: true }));
    ops.extend(activities.timers.iter().map(|(key, at)| Op::Timer { key: key.clone(), ago: Some(now.saturating_sub(*at)) }));
    ops
}

// MARK: - What the server says

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
struct Shared {
    #[serde(flatten)]
    activities: activities::State,
    hathor: hathor::State,
    #[serde(skip_serializing_if = "Option::is_none")]
    meet: Option<Meeting>,
}
impl Shared {
    /// The server's times on this PC's clock, `ahead` ms behind.
    fn on_this_clock(mut self, ahead: i64) -> Self {
        let here = |at: &mut u64| *at = at.saturating_add_signed(-ahead);
        self.activities.timers.values_mut().for_each(here);
        self.hathor.fired_at.iter_mut().for_each(here);
        self.meet.iter_mut().for_each(|m| here(&mut m.at));
        self
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
struct Group {
    id: i64,
    name: String,
    code: String,
    owner: i64,
    members: Vec<Value>,
    revision: i64,
    #[serde(default)]
    state: Shared,
    last: Option<Value>,
}
#[derive(Serialize, Deserialize, Clone, Debug)]
struct View {
    now: i64,
    me: Value,
    friends: Vec<Value>,
    asks: Vec<Value>,
    sent: Vec<Value>,
    invites: Vec<Value>,
    group: Option<Group>,
}

// MARK: - What the web app asks

#[derive(Deserialize, Debug)]
#[serde(tag = "type", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Edit {
    /// `server` empty: the default one.
    OnlineSettings { id: u64, server: String, off: bool },
    ProfileCreate { id: u64, name: String },
    ProfileRename { id: u64, name: String },
    /// Gives the key, for the player to keep.
    ProfileKey { id: u64 },
    ProfileRestore { id: u64, key: String },
    ProfileDelete { id: u64 },
    FriendAdd { id: u64, code: String },
    FriendAccept { id: u64, player: i64 },
    FriendRemove { id: u64, player: i64 },
    GroupCreate { id: u64, name: String },
    GroupJoin { id: u64, code: String },
    GroupInvite { id: u64, player: i64 },
    GroupRemove { id: u64, player: i64 },
    GroupLeave { id: u64 },
    /// The ship the player picks to show the group, `aboard` as the server takes it; null shows nothing.
    SquadShow { id: u64, aboard: Value },
    /// Where the player says they are, or go: a place picked in StarOS, never the one the game gives; null shows nothing.
    PlaceShow { id: u64, place: Option<Standing> },
    InviteAccept { id: u64, team: i64 },
    InviteDecline { id: u64, team: i64 },
    /// Offers a place the player added to everyone.
    PlaceShare { id: u64, game: String },
}

// MARK: - The link

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
struct Saved {
    server: String,
    off: bool,
    /// The player's key on each server.
    keys: BTreeMap<String, String>,
    team: Option<Team>,
    /// The last answer of the server: friends and group stay known while it can't be reached.
    view: Option<View>,
}
/// The group as last seen, on this PC's clock, and the taps still to send.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
struct Team {
    id: i64,
    state: Shared,
    queue: VecDeque<Queued>,
}
#[derive(Serialize, Deserialize, Clone, Debug)]
struct Queued {
    at: u64,
    op: Op,
}
impl Team {
    /// With the taps the server does not have yet.
    fn shown(&self) -> Shared {
        let mut state = self.state.clone();
        for q in &self.queue {
            let _ = q.op.apply_to(q.at, &mut state);
        }
        state
    }
}

/// The places everyone shares, as last downloaded.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
struct Map {
    server: String,
    tag: String,
    places: Vec<catalog::SharedPlace>,
}

#[derive(Default)]
struct Inner {
    saved: Saved,
    map: Map,
    map_error: Option<String>,
    connected: bool,
    error: Option<String>,
    /// How far the server's clock is ahead of this one.
    ahead: Option<i64>,
}
impl Inner {
    fn server(&self) -> Option<String> {
        let server = if self.saved.server.is_empty() { DEFAULT_SERVER } else { &self.saved.server };
        (!self.saved.off && !server.is_empty()).then(|| server.to_owned())
    }
    fn key(&self) -> Option<(String, String)> {
        let server = self.server()?;
        let key = self.saved.keys.get(&server)?.clone();
        Some((server, key))
    }
}

struct Failure {
    status: Option<StatusCode>,
    text: String,
}
type Answer<T> = Result<T, Failure>;
impl From<reqwest::Error> for Failure {
    fn from(error: reqwest::Error) -> Self {
        tracing::debug!(%error, "serveur StarOS");
        Self { status: None, text: "Serveur StarOS injoignable".into() }
    }
}
fn refused(text: &str) -> Failure {
    Failure { status: Some(StatusCode::BAD_REQUEST), text: text.into() }
}

pub struct Online {
    path: PathBuf,
    map_path: PathBuf,
    client: reqwest::Client,
    inner: Mutex<Inner>,
    hathor: Arc<hathor::Hathor>,
    activities: Arc<activities::Store>,
    catalog: Arc<catalog::Store>,
    /// Goes up when the server or the profile changes: the loops start again.
    epoch: watch::Sender<u64>,
    /// Goes up when there is a tap to send.
    taps: watch::Sender<u64>,
    status: watch::Sender<Arc<str>>,
}

fn read<T: DeserializeOwned + Default>(path: &PathBuf) -> T {
    std::fs::read_to_string(path).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default()
}

/// https only: the key goes with each request. This PC itself is the exception, for trying things.
fn checked(server: &str) -> Result<String, Failure> {
    let server = server.trim().trim_end_matches('/');
    if server.is_empty() { return Ok(String::new()); }
    let text = if server.contains("://") { server.to_owned() } else { format!("https://{server}") };
    let url = reqwest::Url::parse(&text).map_err(|_| refused("Adresse de serveur invalide"))?;
    let here = matches!(url.host_str(), Some("localhost" | "127.0.0.1"));
    if !(here || url.host_str().is_some_and(|h| h.contains('.'))) || !url.username().is_empty() || url.query().is_some() || url.fragment().is_some() {
        return Err(refused("Adresse de serveur invalide"));
    }
    if url.scheme() == "https" || (url.scheme() == "http" && here) { Ok(text) } else { Err(refused("L'adresse doit commencer par https://")) }
}

impl Online {
    pub fn load(path: PathBuf, hathor: Arc<hathor::Hathor>, activities: Arc<activities::Store>, catalog: Arc<catalog::Store>) -> Arc<Self> {
        let map_path = path.with_file_name(path.file_name().and_then(|n| n.to_str()).unwrap_or(ONLINE_FILE).replace("online", "community"));
        let client = reqwest::Client::builder()
            .user_agent(concat!("StarOS-bridge/", env!("CARGO_PKG_VERSION")))
            .connect_timeout(Duration::from_secs(10))
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .unwrap_or_default();
        let mut inner = Inner { saved: read(&path), map: read(&map_path), ..Inner::default() };
        if inner.key().is_none() { (inner.saved.team, inner.saved.view) = (None, None); }
        if let Some(view) = inner.saved.view.as_mut() { view.now = 0; }
        if inner.server().as_ref() != Some(&inner.map.server) { inner.map = Map::default(); }
        let online = Arc::new(Self {
            path, map_path, client, hathor, activities, catalog,
            inner: Mutex::new(inner), epoch: watch::channel(0).0, taps: watch::channel(0).0, status: watch::channel(Arc::from("")).0,
        });
        online.catalog.share(online.inner.lock().unwrap().map.places.clone());
        online.show(&online.inner.lock().unwrap());
        online
    }

    /// The `{"type":"online","data":{…}}` message.
    pub fn subscribe(&self) -> watch::Receiver<Arc<str>> {
        self.status.subscribe()
    }

    /// Everything the web app shows of it, the group's ticks included.
    fn show(&self, inner: &Inner) {
        let shared = inner.saved.team.as_ref().map(Team::shown);
        self.hathor.share(shared.as_ref().map(|s| s.hathor.clone()));
        let meet = shared.as_ref().and_then(|s| s.meet.clone());
        self.activities.share(shared.map(|s| s.activities));
        let mut data = serde_json::to_value(&inner.saved.view).unwrap_or_default();
        if !data.is_object() { data = json!({}); }
        // Sent to the web app by the trackers themselves.
        if let Some(group) = data.pointer_mut("/group").and_then(Value::as_object_mut) { group.remove("state"); group.insert("meet".into(), json!(meet)); }
        // The times come from the server's clock.
        for person in data.pointer_mut("/group/members").and_then(Value::as_array_mut).into_iter().flatten() {
            if let Some(at) = person.pointer_mut("/place/at") { *at = json!(at.as_i64().unwrap_or(0) - inner.ahead.unwrap_or(0)); }
        }
        if !inner.connected {
            for list in ["/friends", "/group/members"] {
                for person in data.pointer_mut(list).and_then(Value::as_array_mut).into_iter().flatten() { person["online"] = json!(false); }
            }
        }
        data["server"] = json!(inner.saved.server);
        data["default"] = json!(DEFAULT_SERVER);
        data["off"] = json!(inner.saved.off);
        data["usable"] = json!(inner.server().is_some());
        data["profile"] = json!(inner.key().is_some());
        data["connected"] = json!(inner.connected);
        data["error"] = json!(inner.error);
        data["waiting"] = json!(inner.saved.team.as_ref().map_or(0, |t| t.queue.len()));
        data["map"] = json!({ "count": inner.map.places.len(), "ready": !inner.map.tag.is_empty(), "error": inner.map_error });
        let message: Arc<str> = Arc::from(json!({ "type": "online", "data": data }).to_string());
        self.status.send_if_modified(|old| { let new = *old != message; *old = message; new });
    }

    fn save(&self, inner: &Inner) {
        let text = serde_json::to_string_pretty(&inner.saved).unwrap_or_default();
        if let Err(error) = std::fs::write(&self.path, text) {
            tracing::warn!(%error, "impossible d'enregistrer {}", self.path.display());
        }
    }

    // MARK: Taps

    /// For the group when there is one, otherwise for this PC.
    pub fn tap(&self, op: Op) -> TriggerReply {
        let mut inner = self.inner.lock().unwrap();
        let Some(team) = inner.saved.team.as_mut() else {
            drop(inner);
            let (now, mut site, mut activities) = (now_ms(), hathor::State::default(), activities::State::default());
            return if op.is_hathor() { self.hathor.change(|s| op.apply(now, s, &mut activities)) } else { self.activities.change(|s| op.apply(now, &mut site, s)) };
        };
        let (at, mut shown) = (now_ms(), team.shown());
        if let Err(text) = op.apply_to(at, &mut shown) {
            return TriggerReply::new("notAllowed", text);
        }
        team.queue.push_back(Queued { at, op });
        self.save(&inner);
        self.show(&inner);
        self.taps.send_modify(|n| *n += 1);
        TriggerReply::new("ok", "")
    }

    /// Sends the taps in order, again as long as the server can't be reached.
    async fn send_taps(self: Arc<Self>) {
        let mut taps = self.taps.subscribe();
        loop {
            taps.borrow_and_update();
            let next = {
                let mut inner = self.inner.lock().unwrap();
                let key = inner.key();
                let next = inner.saved.team.as_mut().and_then(|team| {
                    let before = team.queue.len();
                    team.queue.retain(|q| now_ms().saturating_sub(q.at) < TAP_LIFE_MS);
                    Some((team.id, team.queue.front()?.clone(), before != team.queue.len()))
                });
                if next.as_ref().is_some_and(|n| n.2) { self.save(&inner); self.show(&inner); }
                key.zip(next)
            };
            let Some(((server, key), (team, tap, _))) = next else {
                if taps.changed().await.is_err() { return; }
                continue;
            };
            let late = now_ms().saturating_sub(tap.at);
            let mut answer = self.ask::<View>(&server, Some(&key), Method::POST, "/v1/group/taps", Some(json!({ "team": team, "op": tap.op.sent(late) }))).await;
            // A server older than the meeting places does not know the tap.
            if let (Op::Meet { .. }, Err(f)) = (&tap.op, &mut answer) {
                if f.status == Some(StatusCode::UNPROCESSABLE_ENTITY) {
                    f.text = if f.text.starts_with("Le serveur StarOS répond") { "Rendez-vous refusé : le serveur StarOS doit être mis à jour".into() } else { format!("Rendez-vous refusé : {}", f.text) };
                }
            }
            let again = matches!(&answer, Err(f) if f.status.is_none_or(|s| s.is_server_error() || s == StatusCode::TOO_MANY_REQUESTS));
            if again {
                tokio::time::sleep(Duration::from_secs(2)).await;
                continue;
            }
            {
                let mut inner = self.inner.lock().unwrap();
                if let Some(team) = inner.saved.team.as_mut().filter(|t| t.id == team) { team.queue.pop_front(); }
                if let Err(f) = &answer { inner.error = Some(f.text.clone()); }
                if answer.is_err() { self.save(&inner); self.show(&inner); }
            }
            if let Ok(view) = answer { self.seen(&server, view); }
        }
    }

    // MARK: Requests

    async fn ask<T: DeserializeOwned>(&self, server: &str, key: Option<&str>, method: Method, path: &str, body: Option<Value>) -> Answer<T> {
        let mut request = self.client.request(method, format!("{server}{path}")).timeout(Duration::from_secs(15));
        if let Some(key) = key { request = request.bearer_auth(key); }
        if let Some(body) = body { request = request.json(&body); }
        let response = request.send().await?;
        let status = response.status();
        let bytes = response.bytes().await?;
        if !status.is_success() {
            let text = serde_json::from_slice::<Value>(&bytes).ok().and_then(|v| Some(v["message"].as_str()?.to_owned()));
            return Err(Failure { status: Some(status), text: text.unwrap_or_else(|| format!("Le serveur StarOS répond {}", status.as_u16())) });
        }
        serde_json::from_slice(if bytes.is_empty() { b"null" } else { &bytes }).map_err(|_| Failure { status: Some(status), text: "Réponse du serveur StarOS illisible".into() })
    }

    /// The server's view of the player: friends, group and its ticks.
    fn seen(&self, server: &str, view: View) {
        let mut inner = self.inner.lock().unwrap();
        // The profile changed meanwhile, or a newer view came first.
        if inner.key().is_none_or(|(s, _)| s != server) || inner.saved.view.as_ref().is_some_and(|v| v.now > view.now) { return; }
        // Kept while about right: the times shown don't jump with each answer.
        let ahead = view.now - now_ms() as i64;
        let ahead = inner.ahead.filter(|old| (old - ahead).abs() < 1500).unwrap_or(ahead);
        inner.ahead = Some(ahead);
        inner.saved.team = view.group.as_ref().map(|group| {
            let queue = inner.saved.team.take().filter(|t| t.id == group.id).map(|t| t.queue).unwrap_or_default();
            Team { id: group.id, state: group.state.clone().on_this_clock(ahead), queue }
        });
        inner.saved.view = Some(view);
        inner.error = None;
        self.save(&inner);
        self.show(&inner);
    }

    fn restart(&self) {
        self.epoch.send_modify(|n| *n += 1);
        self.taps.send_modify(|n| *n += 1);
    }

    fn forget_profile(&self, server: &str) {
        let mut inner = self.inner.lock().unwrap();
        inner.saved.keys.remove(server);
        (inner.saved.team, inner.saved.view, inner.connected, inner.ahead, inner.error) = (None, None, false, None, None);
        self.save(&inner);
        self.show(&inner);
        drop(inner);
        self.restart();
    }

    fn keep_profile(&self, server: String, key: String, view: View) {
        let mut inner = self.inner.lock().unwrap();
        inner.saved.keys.insert(server.clone(), key);
        inner.saved.view = None;
        drop(inner);
        self.seen(&server, view);
        self.restart();
    }

    pub async fn edit(self: Arc<Self>, edit: Edit) -> (u64, TriggerReply) {
        let (id, answer) = self.answer(edit).await;
        (id, match answer {
            Ok(text) => TriggerReply::new("ok", text),
            Err(f) => TriggerReply::new(if f.status.is_some() { "notAllowed" } else { "error" }, f.text),
        })
    }

    async fn answer(&self, edit: Edit) -> (u64, Answer<String>) {
        let (server, key) = {
            let inner = self.inner.lock().unwrap();
            (inner.server(), inner.key().map(|(_, key)| key))
        };
        const NO_SERVER: &str = "Aucun serveur StarOS";
        const NO_PROFILE: &str = "Crée d'abord ton profil";
        // Those answered with the player's new view.
        let act = async |method: Method, path: String, body: Option<Value>| -> Answer<String> {
            let server = server.as_deref().ok_or_else(|| refused(NO_SERVER))?;
            let key = key.as_deref().ok_or_else(|| refused(NO_PROFILE))?;
            self.seen(server, self.ask(server, Some(key), method, &path, body).await?);
            Ok(String::new())
        };
        match edit {
            Edit::OnlineSettings { id, server, off } => (id, checked(&server).map(|server| {
                let mut inner = self.inner.lock().unwrap();
                let before = inner.server();
                inner.saved.server = if server == DEFAULT_SERVER { String::new() } else { server };
                inner.saved.off = off;
                if inner.server() != before {
                    (inner.saved.team, inner.saved.view, inner.connected, inner.ahead, inner.error, inner.map_error) = (None, None, false, None, None, None);
                    inner.map = Map::default();
                    self.catalog.share(Vec::new());
                }
                self.save(&inner);
                self.show(&inner);
                drop(inner);
                self.restart();
                String::new()
            })),
            Edit::ProfileCreate { id, name } => (id, async {
                let server = server.as_deref().ok_or_else(|| refused(NO_SERVER))?;
                if key.is_some() { return Err(refused("Tu as déjà un profil")); }
                #[derive(Deserialize)]
                struct Made { key: String, view: View }
                let made: Made = self.ask(server, None, Method::POST, "/v1/players", Some(json!({ "name": name }))).await?;
                self.keep_profile(server.to_owned(), made.key, made.view);
                Ok(String::new())
            }.await),
            Edit::ProfileRestore { id, key: typed } => (id, async {
                let server = server.as_deref().ok_or_else(|| refused(NO_SERVER))?;
                if key.is_some() { return Err(refused("Supprime d'abord le profil de ce PC")); }
                let typed: String = typed.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '-').take(80).collect();
                let view: View = self.ask(server, Some(&typed), Method::GET, "/v1/me", None).await
                    .map_err(|f| if f.status == Some(StatusCode::UNAUTHORIZED) { refused("Aucun profil n'a ce code de secours") } else { f })?;
                self.keep_profile(server.to_owned(), typed, view);
                Ok(String::new())
            }.await),
            Edit::ProfileKey { id } => (id, key.ok_or_else(|| refused(NO_PROFILE))),
            Edit::ProfileDelete { id } => (id, async {
                let (Some(server), Some(key)) = (server.as_deref(), key.as_deref()) else { return Err(refused(NO_PROFILE)) };
                match self.ask::<Value>(server, Some(key), Method::DELETE, "/v1/me", None).await {
                    Err(f) if f.status != Some(StatusCode::UNAUTHORIZED) => Err(f), // else already gone there
                    _ => { self.forget_profile(server); Ok(String::new()) }
                }
            }.await),
            Edit::ProfileRename { id, name } => (id, act(Method::PUT, "/v1/me".into(), Some(json!({ "name": name }))).await),
            Edit::FriendAdd { id, code } => (id, act(Method::POST, "/v1/friends".into(), Some(json!({ "code": code }))).await),
            Edit::FriendAccept { id, player } => (id, act(Method::PUT, format!("/v1/friends/{player}"), None).await),
            Edit::FriendRemove { id, player } => (id, act(Method::DELETE, format!("/v1/friends/{player}"), None).await),
            Edit::GroupCreate { id, name } => {
                let ops = ops_of(&self.hathor.own(), &self.activities.own(), now_ms());
                (id, act(Method::POST, "/v1/group".into(), Some(json!({ "name": name, "ops": ops }))).await)
            }
            Edit::GroupJoin { id, code } => (id, act(Method::POST, "/v1/group/join".into(), Some(json!({ "code": code }))).await),
            Edit::GroupInvite { id, player } => (id, act(Method::PUT, format!("/v1/group/invites/{player}"), None).await),
            Edit::GroupRemove { id, player } => (id, act(Method::DELETE, format!("/v1/group/members/{player}"), None).await),
            Edit::GroupLeave { id } => (id, act(Method::DELETE, "/v1/group".into(), None).await),
            Edit::SquadShow { id, aboard } => (id, act(Method::PUT, "/v1/me/aboard".into(), Some(json!({ "aboard": aboard }))).await),
            Edit::PlaceShow { id, place } => (id, act(Method::PUT, "/v1/me/place".into(), Some(json!({ "place": place }))).await.map_err(|f| match f.status {
                Some(StatusCode::NOT_FOUND) => Failure { text: "Le serveur StarOS doit être mis à jour pour montrer où tu es".into(), ..f },
                _ => f,
            })),
            Edit::InviteAccept { id, team } => (id, act(Method::PUT, format!("/v1/invites/{team}"), None).await),
            Edit::InviteDecline { id, team } => (id, act(Method::DELETE, format!("/v1/invites/{team}"), None).await),
            Edit::PlaceShare { id, game } => (id, async {
                let server = server.as_deref().ok_or_else(|| refused(NO_SERVER))?;
                // Without the game's id, and without saying who shares it.
                let place = self.catalog.to_share(&game).ok_or_else(|| refused("Lieu absent de ta carte"))?;
                self.ask::<Value>(server, None, Method::POST, "/v1/places", Some(json!(place))).await?;
                self.catalog.was_shared(&game);
                Ok(String::new())
            }.await),
        }
    }

    // MARK: Loops

    pub fn run(self: &Arc<Self>) {
        tokio::spawn(self.clone().follow_map());
        tokio::spawn(self.clone().follow_player());
        tokio::spawn(self.clone().send_taps());
    }

    /// The shared places, at start then every two minutes.
    async fn follow_map(self: Arc<Self>) {
        let mut epoch = self.epoch.subscribe();
        loop {
            epoch.borrow_and_update();
            let server = self.inner.lock().unwrap().server();
            if let Some(server) = server {
                let result = self.fetch_map(&server).await;
                let mut inner = self.inner.lock().unwrap();
                if inner.server().as_ref() == Some(&server) {
                    inner.map_error = result.err().map(|f| f.text);
                    self.show(&inner);
                }
            }
            tokio::select! {
                changed = epoch.changed() => if changed.is_err() { return },
                () = tokio::time::sleep(MAP_EVERY) => {}
            }
        }
    }

    async fn fetch_map(&self, server: &str) -> Answer<()> {
        let tag = { let inner = self.inner.lock().unwrap(); if inner.map.server == server { inner.map.tag.clone() } else { String::new() } };
        let mut request = self.client.get(format!("{server}/v1/places")).timeout(Duration::from_secs(30));
        if !tag.is_empty() { request = request.header(header::IF_NONE_MATCH, tag); }
        let response = request.send().await?;
        if response.status() == StatusCode::NOT_MODIFIED { return Ok(()); }
        if !response.status().is_success() {
            return Err(Failure { status: Some(response.status()), text: format!("Le serveur StarOS répond {}", response.status().as_u16()) });
        }
        #[derive(Deserialize)]
        struct Got { places: Vec<catalog::SharedPlace> }
        let tag = response.headers().get(header::ETAG).and_then(|v| v.to_str().ok()).unwrap_or_default().to_owned();
        let places = response.json::<Got>().await.map_err(|_| refused("Réponse du serveur StarOS illisible"))?.places;
        let mut inner = self.inner.lock().unwrap();
        if inner.server().as_deref() != Some(server) { return Ok(()); }
        inner.map = Map { server: server.into(), tag, places };
        if let Err(error) = std::fs::write(&self.map_path, serde_json::to_string(&inner.map).unwrap_or_default()) {
            tracing::warn!(%error, "impossible d'enregistrer {}", self.map_path.display());
        }
        self.catalog.share(inner.map.places.clone());
        Ok(())
    }

    /// Listens to what changes for the player, as long as they have a profile.
    async fn follow_player(self: Arc<Self>) {
        let mut epoch = self.epoch.subscribe();
        let mut pause = 1;
        loop {
            epoch.borrow_and_update();
            let who = self.inner.lock().unwrap().key();
            let Some((server, key)) = who else {
                if epoch.changed().await.is_err() { return; }
                continue;
            };
            let since = std::time::Instant::now();
            let failure = tokio::select! {
                changed = epoch.changed() => if changed.is_err() { return } else { pause = 1; continue },
                failure = self.listen(&server, &key) => failure,
            };
            if since.elapsed() > SILENCE { pause = 1; }
            {
                let mut inner = self.inner.lock().unwrap();
                inner.connected = false;
                // A view can go back in time only if the server's clock did.
                if let Some(view) = inner.saved.view.as_mut() { view.now = 0; }
                inner.error = Some(failure.text);
                self.show(&inner);
            }
            // Unknown there: asking every second won't help.
            if failure.status == Some(StatusCode::UNAUTHORIZED) { pause = 60; }
            tokio::select! {
                changed = epoch.changed() => { if changed.is_err() { return } pause = 1; }
                () = tokio::time::sleep(Duration::from_secs(pause)) => pause = (pause * 2).min(30),
            }
        }
    }

    async fn listen(&self, server: &str, key: &str) -> Failure {
        let result: Answer<()> = async {
            let request = self.client.get(format!("{server}/v1/events")).bearer_auth(key).send();
            let mut response = tokio::time::timeout(SILENCE, request).await.map_err(|_| Failure { status: None, text: "Serveur StarOS injoignable".into() })??;
            if !response.status().is_success() {
                let status = response.status();
                let text = if status == StatusCode::UNAUTHORIZED { "Ce profil n'existe plus sur le serveur".into() } else { format!("Le serveur StarOS répond {}", status.as_u16()) };
                return Err(Failure { status: Some(status), text });
            }
            let mut events = Events::default();
            while let Ok(chunk) = tokio::time::timeout(SILENCE, response.chunk()).await {
                let Some(chunk) = chunk? else { break };
                for data in events.feed(&chunk) {
                    if let Ok(view) = serde_json::from_str::<View>(&data) {
                        self.inner.lock().unwrap().connected = true;
                        self.seen(server, view);
                    }
                }
            }
            Ok(())
        }.await;
        result.err().unwrap_or_else(|| Failure { status: None, text: "Connexion au serveur StarOS perdue".into() })
    }
}

/// Server-sent events, from the pieces they come in.
#[derive(Default)]
struct Events {
    line: Vec<u8>,
    data: String,
}
impl Events {
    fn feed(&mut self, chunk: &[u8]) -> Vec<String> {
        let mut out = Vec::new();
        for &byte in chunk {
            if byte != b'\n' {
                if self.line.len() < 1 << 20 { self.line.push(byte); }
                continue;
            }
            let line = String::from_utf8_lossy(&std::mem::take(&mut self.line)).trim_end_matches('\r').to_owned();
            if line.is_empty() {
                if !self.data.is_empty() { out.push(std::mem::take(&mut self.data)); }
            } else if let Some(data) = line.strip_prefix("data:") {
                self.data.push_str(data.strip_prefix(' ').unwrap_or(data));
            }
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn events_come_in_pieces() {
        let mut events = Events::default();
        assert!(events.feed(b": hello\n\ndata: {\"a\"").is_empty());
        assert_eq!(events.feed(":\"é\"}\n\ndata:2\n\n".as_bytes()), ["{\"a\":\"é\"}", "2"]);
    }

    #[test]
    fn only_safe_servers() {
        assert_eq!(checked(" staros.example.org/ ").ok().unwrap(), "https://staros.example.org");
        assert_eq!(checked("http://127.0.0.1:8090").ok().unwrap(), "http://127.0.0.1:8090");
        for bad in ["http://staros.example.org", "https://a:b@c.org", "ftp://a.org", "https://"] { assert!(checked(bad).is_err(), "{bad}"); }
    }

    #[test]
    fn taps_wait_on_top_of_the_group() {
        let mut team = Team { id: 1, state: Shared::default().on_this_clock(5), queue: VecDeque::new() };
        team.queue.push_back(Queued { at: 10_000, op: Op::HathorFire { ago: 0 } });
        team.queue.push_back(Queued { at: 11_000, op: Op::Timer { key: "exec/vault".into(), ago: Some(1000) } });
        let shown = team.shown();
        assert_eq!((shown.hathor.fired_at, shown.activities.timers["exec/vault"]), (Some(10_000), 10_000));
        assert_eq!(team.queue[1].op.sent(500), Op::Timer { key: "exec/vault".into(), ago: Some(1500) });
        // The server's clock is 2 s ahead.
        assert_eq!(shown.on_this_clock(2000).hathor.fired_at, Some(8000));
    }

    #[test]
    fn a_group_starts_from_what_is_ticked() {
        let mut site = hathor::State::default();
        site.site = "Ruptura".into();
        site.fire(4000);
        site.steps[2] = false;
        let mut activities = activities::State::default();
        activities.step("exec/board-1", true).unwrap();
        let (mut a, mut b) = (hathor::State::default(), activities::State::default());
        for op in ops_of(&site, &activities, 9000) { op.apply(9000, &mut a, &mut b).unwrap(); }
        assert_eq!((a, b), (site, activities));
    }
}
