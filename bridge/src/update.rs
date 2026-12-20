//! Updates for the Windows app: asks GitHub for the latest StarOS release (published by the PROD
//! build), downloads its installer and runs it silently. The installer stops this copy, keeps the
//! options chosen at the first install and starts StarOS again.
//!
//! Nothing about the game or the player is sent: only a request for the latest release (with the
//! GitHub token from the settings, if any: needed while the repository is private).

use std::{
    io::Write,
    path::PathBuf,
    sync::{Arc, Mutex},
    time::Duration,
};

use anyhow::Context;
use serde::Deserialize;

/// Where the PROD build publishes its releases.
const REPO: &str = "tchayfobal2413/StarOS";

#[derive(Clone, Debug, Default)]
pub enum State {
    #[default]
    Idle,
    Checking,
    UpToDate,
    Available { version: String, asset: String },
    Downloading { version: String },
    /// The installer is running: this copy is about to stop.
    Installing,
    Error(String),
}

impl State {
    /// For the window: a key, a sentence and the version on offer.
    pub fn describe(&self) -> serde_json::Value {
        let (key, text, version) = match self {
            State::Idle => ("idle", String::new(), None),
            State::Checking => ("checking", "Recherche d'une mise à jour…".to_owned(), None),
            State::UpToDate => ("upToDate", "StarOS est à jour.".to_owned(), None),
            State::Available { version, .. } => ("available", format!("Version {version} disponible."), Some(version)),
            State::Downloading { version } => ("busy", format!("Téléchargement de la version {version}…"), Some(version)),
            State::Installing => ("busy", "Installation… StarOS va redémarrer.".to_owned(), None),
            State::Error(error) => ("error", error.clone(), None),
        };
        serde_json::json!({ "state": key, "text": text, "version": version })
    }
}

pub type Shared = Arc<Mutex<State>>;

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    assets: Vec<Asset>,
}

#[derive(Deserialize)]
struct Asset {
    name: String,
    /// API address of the file (works for private repositories, with the token).
    url: String,
}

fn agent() -> ureq::Agent {
    use ureq::tls::{RootCerts, TlsConfig, TlsProvider};
    // Windows' own TLS and certificate store.
    let tls = TlsConfig::builder().provider(TlsProvider::NativeTls).root_certs(RootCerts::PlatformVerifier).build();
    ureq::Agent::config_builder()
        .tls_config(tls)
        .timeout_global(Some(Duration::from_secs(120)))
        .build()
        .into()
}

fn get(agent: &ureq::Agent, url: &str, token: &str, accept: &str) -> Result<ureq::http::Response<ureq::Body>, ureq::Error> {
    let mut request = agent
        .get(url)
        .header("User-Agent", "StarOS-updater")
        .header("Accept", accept)
        .header("X-GitHub-Api-Version", "2022-11-28");
    if !token.trim().is_empty() {
        request = request.header("Authorization", format!("Bearer {}", token.trim()));
    }
    request.call()
}

/// Asks GitHub for the latest release and compares it with this version.
pub fn check(token: &str) -> State {
    let url = format!("https://api.github.com/repos/{REPO}/releases/latest");
    let release: Release = match get(&agent(), &url, token, "application/vnd.github+json") {
        Ok(mut response) => match response.body_mut().read_json() {
            Ok(release) => release,
            Err(error) => return State::Error(format!("Réponse de GitHub illisible : {error}")),
        },
        Err(ureq::Error::StatusCode(404)) if token.trim().is_empty() => {
            return State::Error(
                "Aucune version trouvée : le dépôt StarOS est privé, ajoute un jeton GitHub dans les réglages.".into(),
            )
        }
        Err(ureq::Error::StatusCode(404)) => {
            return State::Error("Aucune version publiée (ou le jeton GitHub n'a pas accès au dépôt StarOS).".into())
        }
        Err(ureq::Error::StatusCode(401)) => return State::Error("Jeton GitHub refusé : vérifie-le dans les réglages.".into()),
        Err(error) => return State::Error(format!("GitHub injoignable : {error}")),
    };
    let version = release.tag_name.trim_start_matches('v').to_owned();
    let Some(asset) = release.assets.iter().find(|a| a.name.starts_with("StarOS-Setup") && a.name.ends_with(".exe")) else {
        return State::Error(format!("La version {version} n'a pas d'installeur."));
    };
    if is_newer(&version, env!("CARGO_PKG_VERSION")) {
        State::Available { version, asset: asset.url.clone() }
    } else {
        State::UpToDate
    }
}

/// Downloads the installer to the temporary folder.
pub fn download(asset: &str, version: &str, token: &str) -> anyhow::Result<PathBuf> {
    let mut response = get(&agent(), asset, token, "application/octet-stream").context("téléchargement de l'installeur")?;
    let path = std::env::temp_dir().join(format!("StarOS-Setup-{version}.exe"));
    let mut file = std::fs::File::create(&path).with_context(|| format!("écriture de {}", path.display()))?;
    std::io::copy(&mut response.body_mut().as_reader(), &mut file).context("téléchargement de l'installeur")?;
    file.flush()?;
    Ok(path)
}

/// Starts the installer silently. Windows asks for the administrator's permission (Program Files,
/// firewall); refusing it is an error and StarOS keeps running.
pub fn run_installer(path: &std::path::Path) -> anyhow::Result<()> {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};
    let wide = |s: &std::ffi::OsStr| s.encode_wide().chain(Some(0)).collect::<Vec<u16>>();
    let file = wide(path.as_os_str());
    let verb = wide("open".as_ref());
    let params = wide("/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-".as_ref());
    // SAFETY: every pointer is a NUL-terminated UTF-16 string that outlives the call.
    let result = unsafe {
        ShellExecuteW(std::ptr::null_mut(), verb.as_ptr(), file.as_ptr(), params.as_ptr(), std::ptr::null(), SW_SHOWNORMAL)
    };
    // Values up to 32 are errors (permission refused, file missing...).
    anyhow::ensure!(result as isize > 32, "installation annulée ou refusée par Windows");
    Ok(())
}

/// "0.2.41" > "0.2.9": compares the numbers one by one.
pub fn is_newer(candidate: &str, current: &str) -> bool {
    let parts = |v: &str| v.split(['.', '-', '+']).map(|p| p.parse::<u64>().unwrap_or(0)).collect::<Vec<_>>();
    let (mut a, mut b) = (parts(candidate), parts(current));
    let len = a.len().max(b.len());
    a.resize(len, 0);
    b.resize(len, 0);
    a > b
}
