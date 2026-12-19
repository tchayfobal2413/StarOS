//! What the sources (the game, or the demo) publish, and what the web clients send back.

use std::sync::Arc;

use serde::Serialize;
use tokio::sync::{mpsc, oneshot, watch};

use crate::model::Snapshot;

/// State of the link to the game, as the web app shows it.
#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(tag = "state", rename_all = "camelCase")]
pub enum Status {
    Connecting,
    Connected,
    /// Not connected; `error` says why the last attempt failed.
    Disconnected { error: Option<String> },
    /// The game refused the passphrase.
    WrongPassphrase,
    Demo,
}

/// An action the game accepts right now.
#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct ActionInfo {
    pub name: String,
    pub category: String,
    pub holdable: bool,
}

/// Result of a trigger, sent back to the web app.
#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct TriggerReply {
    /// ok, unknownAction, mapInactive, rateLimited, failed, holdNotAllowed, filtered, unspecified,
    /// notConnected, notAllowed or error.
    pub outcome: &'static str,
    pub message: String,
}

impl TriggerReply {
    pub fn new(outcome: &'static str, message: impl Into<String>) -> Self {
        Self { outcome, message: message.into() }
    }
}

/// A player's tap in the web app, to send to the game.
pub struct Command {
    pub action: String,
    pub hold_ms: Option<u32>,
    pub reply: oneshot::Sender<TriggerReply>,
}

/// The ends a source writes to.
pub struct Publisher {
    pub snapshot: watch::Sender<Option<Arc<str>>>,
    pub status: watch::Sender<Status>,
    pub actions: watch::Sender<Arc<Vec<ActionInfo>>>,
    pub commands: mpsc::Receiver<Command>,
}

impl Publisher {
    /// Serializes once for every client.
    pub fn publish(&self, snapshot: Option<&Snapshot>) {
        let json = snapshot.map(|s| {
            let message = serde_json::json!({ "type": "snapshot", "data": s });
            Arc::<str>::from(message.to_string())
        });
        self.snapshot.send_replace(json);
    }
}

/// The ends the web server reads from. Clone it for each client.
#[derive(Clone)]
pub struct Hub {
    /// The newest snapshot, already serialized as a WebSocket message.
    pub snapshot: watch::Receiver<Option<Arc<str>>>,
    pub status: watch::Receiver<Status>,
    pub actions: watch::Receiver<Arc<Vec<ActionInfo>>>,
    pub commands: mpsc::Sender<Command>,
}

pub fn channel() -> (Publisher, Hub) {
    let (snapshot_tx, snapshot_rx) = watch::channel(None);
    let (status_tx, status_rx) = watch::channel(Status::Connecting);
    let (actions_tx, actions_rx) = watch::channel(Arc::new(Vec::new()));
    let (commands_tx, commands_rx) = mpsc::channel(32);
    (
        Publisher { snapshot: snapshot_tx, status: status_tx, actions: actions_tx, commands: commands_rx },
        Hub { snapshot: snapshot_rx, status: status_rx, actions: actions_rx, commands: commands_tx },
    )
}
