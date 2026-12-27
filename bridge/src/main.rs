//! StarOS bridge: runs on the gaming PC, reads Star Citizen's local telemetry with CIG's official
//! client, and serves the StarOS web app to your iPad over your home network.
//!
//! On Windows it is a desktop app: an icon in the notification area and a small status window, no
//! terminal (see `desktop`). `--console` (and other systems) keep the terminal version.
//!
//! Unofficial and independent: not affiliated with, endorsed or supported by Cloud Imperium Games.

// No terminal window for the Windows app (release builds; `--console` attaches to the caller's).
#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]

mod activities;
mod blueprint_images;
mod blueprints;
mod catalog;
mod config;
mod demo;
#[cfg(windows)]
mod desktop;
mod fleet;
mod game;
mod gamekeys;
mod hathor;
mod hub;
mod i18n;
mod layout;
mod mining;
mod model;
mod nav;
mod ocr;
mod online;
mod piper;
mod places;
mod power;
mod report;
mod sessions;
mod life;
mod sherpa;
mod sounds;
mod speech;
#[cfg(windows)]
mod update;
mod voice;
mod web;

use std::{
    net::SocketAddr,
    path::{Path, PathBuf},
    sync::{atomic::AtomicUsize, Arc},
    time::Duration,
};

use anyhow::Context;
use clap::Parser;
use tokio::sync::watch;

use crate::config::{default_config_path, find_game_folder, new_access_code, read_game_passphrase, Config};

#[derive(Parser, Debug, Clone)]
#[command(name = "staros-bridge", version, about = "Relais entre Star Citizen et la web app StarOS")]
pub struct Args {
    /// Run a simulated Anvil Asgard instead of connecting to the game.
    #[arg(long)]
    demo: bool,
    /// Demo with the character on foot, out of the ship (implies --demo).
    #[arg(long)]
    demo_on_foot: bool,
    /// Web app port (default: from the settings file, 8080).
    #[arg(long)]
    port: Option<u16>,
    /// Address of the game's telemetry service (default 127.0.0.1:2942).
    #[arg(long)]
    game: Option<String>,
    /// Game Telemetry Passphrase (default: read from the game's settings).
    #[arg(long)]
    passphrase: Option<String>,
    /// Settings file (default: next to the executable, or %APPDATA%\StarOS on Windows).
    #[arg(long)]
    config: Option<PathBuf>,
    /// Generate a new access code (the iPad will ask for it again).
    #[arg(long)]
    new_code: bool,
    /// Windows: terminal version, without the notification-area icon.
    #[arg(long)]
    console: bool,
    /// Windows: start in the notification area without opening the window (start with Windows).
    #[arg(long)]
    background: bool,
    /// Started by "Restart": wait for the previous copy to free the port.
    #[arg(long, hide = true)]
    restarted: bool,
}

fn main() {
    let args = Args::parse();
    #[cfg(windows)]
    if !args.console {
        desktop::main(args);
        return;
    }
    #[cfg(windows)]
    attach_parent_console();
    console_main(args);
}

/// Release builds have no console of their own: print to the terminal that started us, if any.
#[cfg(windows)]
fn attach_parent_console() {
    use windows_sys::Win32::System::Console::{AttachConsole, ATTACH_PARENT_PROCESS};
    // SAFETY: plain Win32 call without pointers; failing just means nothing is printed.
    unsafe {
        AttachConsole(ATTACH_PARENT_PROCESS);
    }
}

fn console_main(args: Args) {
    tracing_subscriber::fmt()
        .with_env_filter(log_filter())
        .with_target(false)
        .init();

    let runtime = tokio::runtime::Runtime::new().expect("tokio runtime");
    let result = runtime.block_on(async {
        let config_path = args.config.clone().unwrap_or_else(default_config_path);
        let config = Config::load_or_create(&config_path)?;
        let bridge = start(&args, config_path, config, None).await?;
        print_banner(&bridge);
        std::future::pending::<()>().await;
        anyhow::Ok(())
    });
    if let Err(error) = result {
        eprintln!("\nErreur : {error:#}");
        // When started by double-click, keep the window open so the message can be read.
        eprintln!("Appuie sur Entrée pour fermer.");
        let _ = std::io::stdin().read_line(&mut String::new());
        std::process::exit(1);
    }
}

pub fn log_filter() -> tracing_subscriber::EnvFilter {
    tracing_subscriber::EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| "staros_bridge=info,sc_telemetry_client=info".into())
}

/// A running bridge: what the console banner and the desktop window show.
pub struct Bridge {
    pub port: u16,
    pub access_code: watch::Sender<Arc<str>>,
    pub status: watch::Receiver<hub::Status>,
    pub clients: Arc<AtomicUsize>,
    pub config_path: PathBuf,
    pub source: String,
    /// Where the passphrase comes from, or why it is missing.
    pub passphrase_note: Option<String>,
    /// A newer version found by the desktop app's update check, shown on the iPad.
    pub update: watch::Sender<Option<Arc<str>>>,
}

impl Bridge {
    pub fn report(&self) -> report::Report {
        report::Report { config_path: self.config_path.clone(), source: self.source.clone(), status: self.status.clone(), access_code: self.access_code.subscribe() }
    }

    /// The web app's address on the local network, with the access code.
    pub fn url(&self) -> String {
        let host = local_ip().map_or_else(|| "localhost".to_owned(), |ip| ip.to_string());
        format!("http://{host}:{}/#k={}", self.port, &**self.access_code.borrow())
    }

    pub fn models_dir(&self) -> PathBuf {
        self.config_path.parent().map(|dir| dir.join("models")).unwrap_or_else(|| "models".into())
    }
}

/// Error when the web app's port is taken (maybe by another copy of the bridge).
#[derive(Debug)]
pub struct PortInUse(pub u16);

impl std::fmt::Display for PortInUse {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "le port {} est déjà utilisé par un autre programme ; change-le dans les réglages", self.0)
    }
}

impl std::error::Error for PortInUse {}

/// Binds the web port, starts the source (game or demo) and the web server.
pub async fn start(args: &Args, config_path: PathBuf, mut config: Config, on_show: Option<web::OnShow>) -> anyhow::Result<Bridge> {
    if args.new_code {
        config.access_code = new_access_code();
        config.save(&config_path)?;
    }
    let port = args.port.unwrap_or(config.port);

    // The port first: if another copy runs, nothing else is started.
    let attempts = if args.restarted { 30 } else { 1 };
    let mut listener = None;
    for attempt in 0..attempts {
        match tokio::net::TcpListener::bind(SocketAddr::from(([0, 0, 0, 0], port))).await {
            Ok(l) => {
                listener = Some(l);
                break;
            }
            Err(error) if error.kind() == std::io::ErrorKind::AddrInUse => {
                if attempt + 1 == attempts {
                    return Err(PortInUse(port).into());
                }
                tokio::time::sleep(Duration::from_millis(200)).await;
            }
            Err(error) => return Err(error).with_context(|| format!("ouverture du port {port}")),
        }
    }
    let listener = listener.expect("bound or returned");

    let (publisher, hub) = hub::channel();
    let nav_path = config_path.parent().map(|dir| dir.join(nav::NAV_FILE)).unwrap_or_else(|| nav::NAV_FILE.into());
    let nav = nav::Nav::load(nav_path, nav::Driver::for_mode(args.demo || args.demo_on_foot));
    let catalog_path = config_path.parent().map(|dir| dir.join(catalog::CATALOG_FILE)).unwrap_or_else(|| catalog::CATALOG_FILE.into());
    let catalog = catalog::Store::load(catalog_path);
    tokio::spawn(nav.clone().afk_loop());
    let hathor_path = config_path.parent().map(|dir| dir.join(hathor::HATHOR_FILE)).unwrap_or_else(|| hathor::HATHOR_FILE.into());
    let hathor = hathor::Hathor::load(hathor_path);
    let layout_path = config_path.parent().map(|dir| dir.join(layout::LAYOUT_FILE)).unwrap_or_else(|| layout::LAYOUT_FILE.into());
    let layouts = layout::Layouts::load(layout_path);
    // The demo's ships and blueprints never mix with the player's.
    let own_file = |name: &str| config_path.with_file_name(if args.demo || args.demo_on_foot { format!("demo-{name}") } else { name.to_owned() });
    let fleet = fleet::Store::load(own_file(fleet::FLEET_FILE));
    let blueprints = blueprints::Store::load(own_file(blueprints::BLUEPRINTS_FILE));
    if args.demo || args.demo_on_foot {
        blueprints.demo();
    } else {
        tokio::spawn(blueprints.clone().run(config.game_folder.clone()));
    }
    tokio::spawn(blueprints.clone().run_images());
    let activities = activities::Store::load(own_file(activities::ACTIVITIES_FILE));
    let online = online::Online::load(own_file(online::ONLINE_FILE), hathor.clone(), activities.clone(), catalog.clone());
    online.run();
    let sessions = sessions::Store::load(own_file(sessions::SESSIONS_DIR));
    if args.demo || args.demo_on_foot {
        sessions.demo();
    } else {
        let (sessions, mut state) = (sessions.clone(), hathor.subscribe());
        tokio::spawn(async move {
            let fired = |text: &str| serde_json::from_str::<serde_json::Value>(text).ok().and_then(|v| v["data"]["firedAt"].as_u64());
            let mut was = fired(&state.borrow_and_update());
            while state.changed().await.is_ok() {
                let now = fired(&state.borrow_and_update());
                // Just now: joining a group that has already fired is not a shot.
                if was.is_none() && now.is_some_and(|at| hathor::now_ms().saturating_sub(at) < 120_000) {
                    sessions.hathor_fired();
                }
                was = now;
            }
        });
    }
    let power_path = config_path.parent().map(|dir| dir.join(power::POWER_FILE)).unwrap_or_else(|| power::POWER_FILE.into());
    let power = power::Power::load(power_path, nav.clone(), Some(hub.clone()));
    let voice = voice::Voice::start(own_file(voice::VOICE_FILE), args.demo || args.demo_on_foot, hub.clone(), nav.clone(), power.clone(), catalog.clone());
    {
        // Ship flown and powered on: the power distribution follows its layout, from its base level.
        let (power, nav, fleet, sessions) = (power.clone(), nav.clone(), fleet.clone(), sessions.clone());
        let demo = args.demo || args.demo_on_foot;
        let mut snapshots = hub.snapshot.clone();
        tokio::spawn(async move {
            let mut was = None;
            let mut traveled = false;
            while snapshots.changed().await.is_ok() {
                let (now, ship, mode, traveling) = {
                    let snapshot = snapshots.borrow_and_update();
                    let text = snapshot.as_deref();
                    fleet.see(text);
                    if !demo {
                        sessions.see(text);
                    }
                    (text.and_then(power::powerplants), text.and_then(power::piloted_ship), text.and_then(power::master_mode),
                     text.is_some_and(|t| t.contains("\"state\":\"traveling\"")))
                };
                // The ship the player flies: each one has its own power layout.
                power.set_ship(ship);
                // SCM and NAV each keep their own distribution in the game.
                if let Some(mode) = mode {
                    power.set_mode(mode);
                }
                if now == Some(true) && was != Some(true) {
                    power.powered_on();
                }
                was = now;
                if traveled && !traveling {
                    nav.route_over();
                }
                traveled = traveling;
            }
        });
    }
    {
        let catalog = catalog.clone();
        tokio::spawn(async move { catalog.refresh().await });
    }
    let mining_path = config_path.parent().map(|dir| dir.join(mining::MINING_FILE)).unwrap_or_else(|| mining::MINING_FILE.into());
    let mining = mining::Mining::load(mining_path);
    {
        let mining = mining.clone();
        tokio::spawn(async move { mining.refresh(false).await });
    }
    {
        // The seat's mode (mining, scanning…) turns the screen reading on and off in auto mode.
        let mining = mining.clone();
        let mut snapshots = hub.snapshot.clone();
        tokio::spawn(async move {
            while snapshots.changed().await.is_ok() {
                let mode = snapshots.borrow_and_update().as_deref().and_then(mining::operator_mode);
                mining.set_operator(mode);
            }
        });
    }
    ocr::spawn(mining.clone(), args.demo || args.demo_on_foot);
    let status = hub.status.clone();
    let mut passphrase_note = None;
    let source = if args.demo || args.demo_on_foot {
        tokio::spawn(demo::run(publisher, args.demo_on_foot, nav.route()));
        "démo (Asgard simulé)".to_owned()
    } else {
        let addr = args.game.clone().unwrap_or_else(|| config.game_address.clone());
        let fixed = args.passphrase.clone().unwrap_or_else(|| config.passphrase.clone());
        let source: game::PassphraseSource = if fixed.trim().is_empty() {
            let folder = config.game_folder.clone();
            passphrase_note = Some(match find_game_folder(&folder).as_deref().and_then(read_game_passphrase) {
                Some(_) => "Passphrase lue dans les réglages du jeu.".to_owned(),
                None => "Passphrase introuvable dans les réglages du jeu : active Game Telemetry dans le jeu, \
                         ou renseigne la passphrase (ou le dossier du jeu) dans les réglages."
                    .to_owned(),
            });
            Arc::new(move || find_game_folder(&folder).as_deref().and_then(read_game_passphrase))
        } else {
            passphrase_note = Some("Passphrase fixée dans les réglages.".to_owned());
            Arc::new(move || Some(fixed.clone()))
        };
        tokio::spawn(game::run(addr.clone(), source, publisher));
        format!("jeu sur {addr}")
    };

    let actions_file = config_path.with_file_name("staros-actions.txt");
    tokio::spawn(save_action_list(hub.actions.clone(), actions_file));

    let (access_code, code_rx) = watch::channel(Arc::<str>::from(config.access_code.as_str()));
    let clients = Arc::new(AtomicUsize::new(0));
    let (update, update_rx) = watch::channel(None);
    let bridge = Bridge { port, access_code, status, clients: clients.clone(), config_path, source, passphrase_note, update };
    let models = bridge.models_dir();
    let _ = std::fs::create_dir_all(&models);
    let app = web::router(hub, nav, catalog, mining, hathor, layouts, power, fleet, blueprints, sessions, activities, online, voice, bridge.report(), code_rx, update_rx, models, clients, on_show);
    tokio::spawn(async move {
        if let Err(error) = axum::serve(listener, app.into_make_service_with_connect_info::<SocketAddr>()).await {
            tracing::error!(%error, "serveur web arrêté");
        }
    });
    tracing::info!(port, source = %bridge.source, "relais démarré");
    Ok(bridge)
}

#[cfg_attr(not(windows), allow(dead_code))]
/// Asks the copy already running on `port` to show its window. True if it did.
pub async fn show_running_copy(port: u16) -> bool {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    let attempt = async {
        let mut stream = tokio::net::TcpStream::connect(("127.0.0.1", port)).await.ok()?;
        let request = "POST /local/show HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
        stream.write_all(request.as_bytes()).await.ok()?;
        let mut reply = [0u8; 16];
        let n = stream.read(&mut reply).await.ok()?;
        Some(reply[..n].starts_with(b"HTTP/1.1 204"))
    };
    tokio::time::timeout(Duration::from_secs(2), attempt).await.ok().flatten().unwrap_or(false)
}

/// The PC's address on the local network (no packet is sent).
fn local_ip() -> Option<std::net::IpAddr> {
    let socket = std::net::UdpSocket::bind("0.0.0.0:0").ok()?;
    socket.connect("192.0.2.1:80").ok()?;
    socket.local_addr().ok().map(|a| a.ip())
}

fn print_banner(bridge: &Bridge) {
    let url = bridge.url();
    let code = bridge.access_code.borrow().clone();
    println!();
    println!("  StarOS bridge {} : projet non officiel, non affilié à Cloud Imperium Games.", env!("CARGO_PKG_VERSION"));
    println!("  Source : {}", bridge.source);
    if let Some(note) = &bridge.passphrase_note {
        println!("  {note}");
    }
    println!();
    println!("  Sur l'iPad, ouvre : {url}");
    println!("  (ou l'adresse sans #k=… puis saisis le code {code})");
    println!();
    if let Ok(qr) = qrcode::QrCode::new(url.as_bytes()) {
        let image = qr
            .render::<qrcode::render::unicode::Dense1x2>()
            .dark_color(qrcode::render::unicode::Dense1x2::Light)
            .light_color(qrcode::render::unicode::Dense1x2::Dark)
            .quiet_zone(true)
            .build();
        println!("{image}");
    }
    println!("  Scanne ce QR code avec l'appareil photo de l'iPad, puis « Ajouter à l'écran d'accueil ».");
    println!("  Réglages : {}", bridge.config_path.display());
    println!("  Modèles 3D (.glb) : {}", bridge.models_dir().display());
    println!("  La télémétrie reste sur ton réseau local. Ferme cette fenêtre pour arrêter le relais.");
    println!();
}

#[cfg_attr(not(windows), allow(dead_code))]
/// The QR code of `text` as an SVG image, for the desktop window.
pub fn qr_svg(text: &str) -> Option<String> {
    let qr = qrcode::QrCode::new(text.as_bytes()).ok()?;
    let svg = qr
        .render::<qrcode::render::svg::Color>()
        .dark_color(qrcode::render::svg::Color("#07090d"))
        .light_color(qrcode::render::svg::Color("#ffffff"))
        .quiet_zone(true)
        .min_dimensions(200, 200)
        .build();
    // Without the XML prolog: the page inserts it into HTML.
    svg.find("<svg").map(|start| svg[start..].to_owned())
}

/// Writes the actions the game offers to a text file next to the settings, each time the list
/// changes: CIG doesn't document their names, and this is how to find new ones to wire up.
async fn save_action_list(mut actions: tokio::sync::watch::Receiver<Arc<Vec<hub::ActionInfo>>>, path: PathBuf) {
    while actions.changed().await.is_ok() {
        let mut list = actions.borrow_and_update().as_ref().clone();
        if list.is_empty() {
            continue;
        }
        list.sort_by(|a, b| (&a.category, &a.name).cmp(&(&b.category, &b.name)));
        let lines: Vec<String> = list
            .iter()
            .map(|a| format!("{}\t{}{}", a.category, a.name, if a.holdable { "\t(maintien)" } else { "" }))
            .collect();
        match std::fs::write(&path, lines.join("\n") + "\n") {
            Ok(()) => tracing::info!(count = list.len(), file = %path.display(), "liste des actions du jeu enregistrée"),
            Err(error) => tracing::warn!(%error, "impossible d'écrire la liste des actions"),
        }
    }
}

#[cfg_attr(not(windows), allow(dead_code))]
/// Saves a new access code and applies it at once (web apps already connected stay connected).
pub fn renew_access_code(bridge: &Bridge) -> anyhow::Result<()> {
    let mut config = Config::load_or_create(&bridge.config_path)?;
    config.access_code = new_access_code();
    config.save(&bridge.config_path)?;
    bridge.access_code.send_replace(config.access_code.as_str().into());
    Ok(())
}

#[allow(dead_code)] // used by the Windows app
pub fn config_dir(path: &Path) -> PathBuf {
    path.parent().map(Path::to_path_buf).unwrap_or_default()
}

#[cfg(test)]
mod tests {
    #[test]
    fn qr_code_is_an_svg() {
        let svg = super::qr_svg("http://192.168.1.2:8080/#k=123456").unwrap();
        assert!(svg.starts_with("<svg"));
    }
}
