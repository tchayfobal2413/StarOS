//! Text of a bug report: versions, state of the link to the game, end of the log. The player reads
//! it, edits it and sends it (or not): nothing leaves on its own, and what is private is masked.

use std::path::PathBuf;
use std::sync::Arc;

use tokio::sync::watch;

use crate::config::{channel_folders, find_game_folder, read_game_passphrase, Config};
use crate::hub::Status;

const LINES: usize = 50;
const LINE: usize = 300;

#[derive(Clone)]
pub struct Report {
    pub config_path: PathBuf,
    pub source: String,
    pub status: watch::Receiver<Status>,
    pub access_code: watch::Receiver<Arc<str>>,
}

impl Report {
    /// The keyboard shortcuts the player changed in the game. Reads files too.
    pub fn game_keys(&self) -> crate::gamekeys::GameKeys {
        let config = std::fs::read_to_string(&self.config_path).ok().and_then(|t| toml::from_str::<Config>(&t).ok()).unwrap_or_default();
        crate::gamekeys::read(find_game_folder(&config.game_folder).as_deref())
    }

    /// Reads files: not for an async task.
    pub fn text(&self) -> String {
        let config = std::fs::read_to_string(&self.config_path).ok().and_then(|t| toml::from_str::<Config>(&t).ok()).unwrap_or_default();
        let root = find_game_folder(&config.game_folder);
        let channel = root.as_deref().and_then(|r| channel_folders(r).into_iter().next()).map_or("introuvable".to_owned(), |(name, _)| name);
        let game = match &*self.status.borrow() {
            Status::Disconnected { error } => format!("déconnecté : {}", error.as_deref().unwrap_or("sans détail")),
            other => serde_json::to_value(other).ok().and_then(|v| v["state"].as_str().map(str::to_owned)).unwrap_or_default(),
        };
        let log = std::fs::read(self.config_path.with_file_name("staros-bridge.log")).unwrap_or_default();
        let log = String::from_utf8_lossy(&log);
        let mut last: Vec<String> = log.lines().rev().take(LINES).map(|l| l.chars().take(LINE).collect()).collect();
        last.reverse();
        let log = if last.is_empty() { "(pas de journal)".to_owned() } else { last.join("\n") };
        let text = format!(
            "**Que s'est-il passé ?**\n\n\n**Comment le reproduire ?**\n\n\n---\nStarOS {} · {}\nJeu : {channel} · télémétrie : {game}\nSource : {}\n\n```text\n{log}\n```\n",
            env!("CARGO_PKG_VERSION"), system(), self.source,
        );
        let secrets = [config.passphrase, config.access_code, self.access_code.borrow().to_string(), root.as_deref().and_then(read_game_passphrase).unwrap_or_default()];
        mask(&text, &secrets)
    }
}

#[cfg(windows)]
fn system() -> String {
    use winreg::{enums::HKEY_LOCAL_MACHINE, RegKey};
    let key = RegKey::predef(HKEY_LOCAL_MACHINE).open_subkey(r"SOFTWARE\Microsoft\Windows NT\CurrentVersion");
    let value = |name: &str| key.as_ref().ok().and_then(|k| k.get_value::<String, _>(name).ok()).unwrap_or_else(|| "?".into());
    format!("Windows {} (build {})", value("DisplayVersion"), value("CurrentBuildNumber"))
}
#[cfg(not(windows))]
fn system() -> String {
    std::env::consts::OS.to_owned()
}

/// Hides the passphrase, the access codes, the Windows user's name in paths and the network addresses.
fn mask(text: &str, secrets: &[String]) -> String {
    let mut text = text.to_owned();
    for secret in secrets.iter().map(|s| s.trim()).filter(|s| s.len() >= 4) {
        text = text.replace(secret, "•••");
    }
    for folder in ["\\Users\\", "/Users/", "/home/"] {
        let mut out = String::new();
        let mut rest = text.as_str();
        while let Some(at) = rest.find(folder) {
            let (before, after) = rest.split_at(at + folder.len());
            out.push_str(before);
            // Doubled separators, as the log writes them.
            let name = after.trim_start_matches(['\\', '/']);
            out.push_str(&after[..after.len() - name.len()]);
            let after = name;
            out.push_str("•••");
            // A user's name can hold spaces: up to the next separator, else to the end of the line.
            rest = &after[after.find(['\\', '/', '\n', '"', '\'']).unwrap_or(after.len())..];
        }
        out.push_str(rest);
        text = out;
    }
    let mut out = String::new();
    let is_ip = |c: char| c.is_ascii_digit() || c == '.';
    let mut rest = text.as_str();
    while let Some(at) = rest.find(is_ip) {
        out.push_str(&rest[..at]);
        rest = &rest[at..];
        let end = rest.find(|c| !is_ip(c)).unwrap_or(rest.len());
        let word = rest[..end].trim_end_matches('.');
        let private = word.parse::<std::net::Ipv4Addr>().is_ok_and(|ip| !ip.is_loopback() && !ip.is_unspecified());
        out.push_str(if private { "•.•.•.•" } else { &rest[..end] });
        rest = &rest[end..];
    }
    out + rest
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_is_private_is_masked() {
        let text = r#"pass=s3cret! code 309725 C:\Users\Jean Dupont\AppData\x "C:\\Users\\Jean\\y" /home/jean/z 192.168.1.20:8080 127.0.0.1:2942 v0.2.54 "#;
        let out = mask(text, &["s3cret!".into(), "309725".into(), String::new()]);
        assert_eq!(out, r#"pass=••• code ••• C:\Users\•••\AppData\x "C:\\Users\\•••\\y" /home/•••/z •.•.•.•:8080 127.0.0.1:2942 v0.2.54 "#);
    }

    #[test]
    fn holds_the_end_of_the_log_without_the_code() {
        let dir = std::env::temp_dir().join(format!("staros-report-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let config_path = dir.join("c.toml");
        let config = Config { access_code: "424242".into(), ..Config::default() };
        config.save(&config_path).unwrap();
        let log: String = (0..80).map(|i| format!("ligne {i} code 424242\n")).collect();
        std::fs::write(dir.join("staros-bridge.log"), log).unwrap();
        let report = Report { config_path, source: "démo".into(), status: watch::channel(Status::Connected).1, access_code: watch::channel(Arc::from("424242")).1 };
        let text = report.text();
        assert!(text.contains("ligne 79") && text.contains("ligne 30 ") && !text.contains("ligne 29 "));
        assert!(!text.contains("424242") && text.contains("télémétrie : connected"));
        std::fs::remove_dir_all(dir).ok();
    }
}
