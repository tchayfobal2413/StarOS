//! Settings file (see `default_config_path`), and the game's own telemetry passphrase.

use std::{path::{Path, PathBuf}, sync::Mutex, time::{Duration, Instant}};

use anyhow::Context;
use rand::Rng;
use serde::{Deserialize, Serialize};

pub const CONFIG_FILE: &str = "staros-bridge.toml";

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct Config {
    /// Where the game's telemetry service listens. Keep the game on "Local Only": the bridge runs
    /// on the same PC.
    pub game_address: String,
    /// The Game Telemetry Passphrase. Leave empty to read it from the game's own settings.
    pub passphrase: String,
    /// The StarCitizen folder (the one that holds LIVE, PTU...). Empty = search the usual places.
    pub game_folder: String,
    /// Port of the web app on your network.
    pub port: u16,
    /// Code the web app must give to connect. Generated on first run.
    pub access_code: String,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            game_address: "127.0.0.1:2942".into(),
            passphrase: String::new(),
            game_folder: String::new(),
            port: 8080,
            access_code: String::new(),
        }
    }
}

impl Config {
    /// Loads the file, or creates it with defaults. Generates the access code if missing.
    pub fn load_or_create(path: &Path) -> anyhow::Result<Self> {
        let mut config: Config = if path.exists() {
            let text = std::fs::read_to_string(path).with_context(|| format!("lecture de {}", path.display()))?;
            // Saved again below when it had to be read that way: the access code on file could not be read.
            toml::from_str(&text).or_else(|e| toml::from_str(&plain_backslashes(&text)).map_err(|_| e)).with_context(|| format!("fichier {} invalide", path.display()))?
        } else {
            Config::default()
        };
        let created = !path.exists();
        if config.access_code.trim().is_empty() {
            config.access_code = new_access_code();
        }
        if created || config.access_code != Self::stored_code(path) {
            config.save(path)?;
        }
        Ok(config)
    }

    fn stored_code(path: &Path) -> String {
        std::fs::read_to_string(path)
            .ok()
            .and_then(|t| toml::from_str::<Config>(&t).ok())
            .map(|c| c.access_code)
            .unwrap_or_default()
    }

    pub fn save(&self, path: &Path) -> anyhow::Result<()> {
        let header = "# StarOS bridge settings. Restart the bridge after a change.\n\
                      # passphrase: leave empty to read it from the game's settings.\n\
                      # access_code: delete it to generate a new one (the iPad will ask for it).\n\n";
        let body = toml::to_string_pretty(self)?;
        std::fs::write(path, format!("{header}{body}")).with_context(|| format!("écriture de {}", path.display()))
    }
}

/// The file with its Windows paths readable: typed by hand between double quotes, D:\Games is not valid TOML.
fn plain_backslashes(text: &str) -> String {
    let line = |line: &str| match line.split_once('=') {
        Some((key, value)) if value.contains('\\') && !value.contains('\'') => {
            let value = value.trim().trim_matches('"').replace("\\\\", "\\");
            format!("{key}= '{value}'")
        }
        _ => line.to_owned(),
    };
    text.lines().map(line).collect::<Vec<_>>().join("\n")
}

/// Six digits, easy to type on an iPad.
pub fn new_access_code() -> String {
    format!("{:06}", rand::rng().random_range(0..1_000_000))
}

/// The settings file. Next to the executable if one is already there (portable copy, or older
/// versions). Otherwise, on Windows, in %APPDATA%\StarOS (an installed copy can't write to
/// Program Files), and next to the executable elsewhere.
pub fn default_config_path() -> PathBuf {
    let beside = std::env::current_exe().ok().and_then(|exe| exe.parent().map(|dir| dir.join(CONFIG_FILE)));
    if let Some(path) = beside.as_ref().filter(|p| p.exists()) {
        return path.clone();
    }
    if cfg!(windows) {
        if let Some(appdata) = std::env::var_os("APPDATA") {
            let dir = PathBuf::from(appdata).join("StarOS");
            if std::fs::create_dir_all(&dir).is_ok() {
                return dir.join(CONFIG_FILE);
            }
        }
    }
    beside.unwrap_or_else(|| PathBuf::from(CONFIG_FILE))
}

// MARK: - The game's passphrase

const CHANNELS: [&str; 5] = ["LIVE", "PTU", "EPTU", "TECH-PREVIEW", "HOTFIX"];
const PROFILE: &str = "user/client/0/Profiles/default/attributes.xml";
const SUBPATHS: [&str; 7] = [
    "Program Files/Roberts Space Industries/StarCitizen",
    "Roberts Space Industries/StarCitizen",
    "Games/Roberts Space Industries/StarCitizen",
    "Jeux/Roberts Space Industries/StarCitizen",
    "Games/StarCitizen",
    "Jeux/StarCitizen",
    "StarCitizen",
];

fn is_channel(dir: &Path) -> bool {
    dir.join("Bin64/StarCitizen.exe").exists() || dir.join("Game.log").exists()
}

fn is_root(dir: &Path) -> bool {
    CHANNELS.iter().any(|c| is_channel(&dir.join(c)))
}

/// A StarCitizen folder on this drive, whatever the folder it is in is called: up to three levels down.
fn search(drive: &Path) -> Option<PathBuf> {
    let skipped = |name: &str| name.starts_with(['$', '.']) || ["windows", "users", "programdata", "system volume information"].contains(&name.to_lowercase().as_str());
    let inside = |dir: &Path| -> Vec<PathBuf> {
        let folders = std::fs::read_dir(dir).into_iter().flatten().flatten().filter(|e| e.file_type().is_ok_and(|t| t.is_dir()));
        folders.filter(|e| !skipped(&e.file_name().to_string_lossy())).map(|e| e.path()).collect()
    };
    let mut level = vec![drive.to_path_buf()];
    for _ in 0..3 {
        if let Some(found) = level.iter().map(|dir| dir.join("StarCitizen")).find(|dir| is_root(dir)) { return Some(found); }
        level = level.iter().flat_map(|dir| inside(dir)).collect();
    }
    None
}

/// The StarCitizen folder: the configured one, or the first one found on any drive. A folder in it
/// (…\StarCitizen\LIVE, or its Bin64) is accepted too.
pub fn find_game_folder(configured: &str) -> Option<PathBuf> {
    let configured = configured.trim().trim_matches('"').trim_end_matches(['\\', '/']);
    if !configured.is_empty() {
        if let Some(root) = Path::new(configured).ancestors().find(|dir| is_root(dir)) { return Some(root.to_path_buf()); }
    }
    let drives: Vec<PathBuf> = if cfg!(windows) {
        ('A'..='Z').map(|d| PathBuf::from(format!("{d}:\\"))).collect()
    } else {
        vec![PathBuf::from("/")]
    };
    drives
        .iter()
        .flat_map(|drive| SUBPATHS.iter().map(move |sub| drive.join(sub)))
        .find(|path| is_root(path))
        .or_else(|| if cfg!(windows) { search_all(&drives) } else { None })
}

/// Going through the drives takes a while and this is asked often: what was found is kept, and
/// nothing found is not looked for again within a minute.
fn search_all(drives: &[PathBuf]) -> Option<PathBuf> {
    static LAST: Mutex<Option<(Instant, Option<PathBuf>)>> = Mutex::new(None);
    let mut last = LAST.lock().unwrap();
    match &*last {
        Some((_, Some(root))) if is_root(root) => return Some(root.clone()),
        Some((at, None)) if at.elapsed() < Duration::from_secs(60) => return None,
        _ => {}
    }
    let found = drives.iter().find_map(|drive| search(drive));
    *last = Some((Instant::now(), found.clone()));
    found
}

/// The channels installed (LIVE, PTU…) and their folders, the one that ran last first.
pub fn channel_folders(root: &Path) -> Vec<(String, PathBuf)> {
    let last_run = |dir: &Path| {
        std::fs::metadata(dir.join("Game.log"))
            .and_then(|m| m.modified())
            .unwrap_or(std::time::SystemTime::UNIX_EPOCH)
    };
    let mut found: Vec<_> = CHANNELS
        .iter()
        .map(|c| ((*c).to_owned(), root.join(c)))
        .filter(|(_, dir)| is_channel(dir))
        .collect();
    found.sort_by_key(|(_, dir)| std::cmp::Reverse(last_run(dir)));
    found
}

/// The passphrase of the channel that ran last (each channel has its own), read from the game's
/// saved settings. Read-only: the bridge never changes game files.
pub fn read_game_passphrase(root: &Path) -> Option<String> {
    let (_, channel) = channel_folders(root).into_iter().next()?;
    let xml = std::fs::read_to_string(channel.join(PROFILE)).ok()?;
    passphrase_from_attributes(&xml)
}

/// Finds `<Attr name="GameTelemetryPassphrase" value="..."/>` in the game's attributes.xml.
pub fn passphrase_from_attributes(xml: &str) -> Option<String> {
    let start = xml.find("name=\"GameTelemetryPassphrase\"")?;
    let tag_start = xml[..start].rfind('<')?;
    let tag_end = start + xml[start..].find('>')?;
    let tag = &xml[tag_start..tag_end];
    let value_at = tag.find("value=\"")? + "value=\"".len();
    let value = &tag[value_at..value_at + tag[value_at..].find('"')?];
    let value = value
        .replace("&quot;", "\"")
        .replace("&apos;", "'")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&amp;", "&");
    (!value.trim().is_empty()).then_some(value)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_passphrase_attribute() {
        let xml = r#"<Attributes Version="1">
 <Attr name="FOV" value="90"/>
 <Attr value="ab&amp;cd" name="GameTelemetryPassphrase"/>
</Attributes>"#;
        assert_eq!(passphrase_from_attributes(xml).as_deref(), Some("ab&cd"));
        assert_eq!(passphrase_from_attributes(r#"<Attr name="GameTelemetryPassphrase" value=""/>"#), None);
        assert_eq!(passphrase_from_attributes("<Attributes/>"), None);
    }

    #[test]
    fn finds_the_last_run_channel() {
        let root = std::env::temp_dir().join(format!("staros-test-{}", std::process::id()));
        for (channel, pass) in [("LIVE", "live-pass"), ("PTU", "ptu-pass")] {
            let dir = root.join(channel);
            std::fs::create_dir_all(dir.join("user/client/0/Profiles/default")).unwrap();
            std::fs::write(dir.join(PROFILE), format!(r#"<Attr name="GameTelemetryPassphrase" value="{pass}"/>"#)).unwrap();
            std::fs::write(dir.join("Game.log"), "log").unwrap();
            std::thread::sleep(std::time::Duration::from_millis(20));
        }
        assert!(is_root(&root));
        assert_eq!(find_game_folder(root.to_str().unwrap()), Some(root.clone()));
        let live = root.join("LIVE");
        assert_eq!(find_game_folder(live.to_str().unwrap()), Some(root.clone()), "channel folder accepted");
        assert_eq!(find_game_folder(&format!("\"{}/\"", live.display())), Some(root.clone()), "quotes and slash");
        assert_eq!(find_game_folder(live.join("Bin64").to_str().unwrap()), Some(root.clone()), "and one inside it");
        assert_eq!(read_game_passphrase(&root).as_deref(), Some("ptu-pass"), "PTU ran last");
        std::fs::remove_dir_all(root).ok();
    }

    #[test]
    fn finds_the_game_whatever_its_folder_is_called() {
        let drive = std::env::temp_dir().join(format!("staros-drive-{}", std::process::id()));
        let game = drive.join("Games/Robert Space Industries/StarCitizen");
        assert_eq!(search(&drive), None);
        std::fs::create_dir_all(game.join("LIVE")).unwrap();
        assert_eq!(search(&drive), None, "no game in it");
        std::fs::write(game.join("LIVE/Game.log"), "log").unwrap();
        assert_eq!(search(&drive), Some(game));
        std::fs::remove_dir_all(drive).ok();
    }

    #[test]
    fn reads_a_windows_path_typed_by_hand() {
        let path = std::env::temp_dir().join(format!("staros-typed-{}.toml", std::process::id()));
        std::fs::write(&path, "passphrase = \"a-b-c\"\ngame_folder = \"D:\\Games\\Robert Space Industries\\StarCitizen\\LIVE\"\nport = 8081\naccess_code = \"123456\"\n").unwrap();
        for _ in 0..2 {
            let config = Config::load_or_create(&path).unwrap();
            assert_eq!((config.game_folder.as_str(), config.port, config.access_code.as_str(), config.passphrase.as_str()), ("D:\\Games\\Robert Space Industries\\StarCitizen\\LIVE", 8081, "123456", "a-b-c"));
        }
        assert!(toml::from_str::<Config>(&std::fs::read_to_string(&path).unwrap()).is_ok(), "saved the right way");
        std::fs::remove_file(path).ok();
    }

    #[test]
    fn creates_the_config_with_an_access_code() {
        let path = std::env::temp_dir().join(format!("staros-config-{}.toml", std::process::id()));
        std::fs::remove_file(&path).ok();
        let first = Config::load_or_create(&path).unwrap();
        assert_eq!(first.access_code.len(), 6);
        assert_eq!(first.port, 8080);
        let again = Config::load_or_create(&path).unwrap();
        assert_eq!(again.access_code, first.access_code, "kept between runs");
        std::fs::remove_file(path).ok();
    }
}
