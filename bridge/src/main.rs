//! StarOS bridge: runs on the gaming PC, reads Star Citizen's local telemetry with CIG's official
//! client, and serves the StarOS web app to your iPad over your home network.
//!
//! Unofficial and independent: not affiliated with, endorsed or supported by Cloud Imperium Games.

mod config;
mod demo;
mod game;
mod hub;
mod model;
mod nav;
mod web;

use std::{net::SocketAddr, path::PathBuf, sync::Arc};

use anyhow::Context;
use clap::Parser;

use crate::config::{default_config_path, find_game_folder, new_access_code, read_game_passphrase, Config};

#[derive(Parser, Debug)]
#[command(name = "staros-bridge", version, about = "Relais entre Star Citizen et la web app StarOS")]
struct Args {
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
    /// Settings file (default: staros-bridge.toml next to the executable).
    #[arg(long)]
    config: Option<PathBuf>,
    /// Generate a new access code (the iPad will ask for it again).
    #[arg(long)]
    new_code: bool,
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "staros_bridge=info,sc_telemetry_client=info".into()),
        )
        .with_target(false)
        .init();

    if let Err(error) = run(Args::parse()).await {
        eprintln!("\nErreur : {error:#}");
        // When started by double-click, keep the window open so the message can be read.
        eprintln!("Appuie sur Entrée pour fermer.");
        let _ = std::io::stdin().read_line(&mut String::new());
        std::process::exit(1);
    }
}

async fn run(args: Args) -> anyhow::Result<()> {
    let config_path = args.config.clone().unwrap_or_else(default_config_path);
    let mut config = Config::load_or_create(&config_path)?;
    if args.new_code {
        config.access_code = new_access_code();
        config.save(&config_path)?;
    }
    let port = args.port.unwrap_or(config.port);

    let (publisher, hub) = hub::channel();
    let nav_path = config_path.parent().map(|dir| dir.join(nav::NAV_FILE)).unwrap_or_else(|| nav::NAV_FILE.into());
    let nav = nav::Nav::load(nav_path, nav::Driver::for_mode(args.demo || args.demo_on_foot));
    let source_label = if args.demo || args.demo_on_foot {
        tokio::spawn(demo::run(publisher, args.demo_on_foot, nav.route()));
        "démo (Asgard simulé)".to_owned()
    } else {
        let addr = args.game.clone().unwrap_or_else(|| config.game_address.clone());
        let fixed = args.passphrase.clone().unwrap_or_else(|| config.passphrase.clone());
        let source: game::PassphraseSource = if fixed.trim().is_empty() {
            let folder = config.game_folder.clone();
            match find_game_folder(&folder).as_deref().and_then(read_game_passphrase) {
                Some(_) => println!("Passphrase lue dans les réglages du jeu."),
                None => println!(
                    "Passphrase introuvable dans les réglages du jeu : active Game Telemetry dans le jeu,\n\
                     ou renseigne passphrase (ou game_folder) dans {}.",
                    config_path.display()
                ),
            }
            Arc::new(move || find_game_folder(&folder).as_deref().and_then(read_game_passphrase))
        } else {
            Arc::new(move || Some(fixed.clone()))
        };
        tokio::spawn(game::run(addr.clone(), source, publisher));
        format!("jeu sur {addr}")
    };

    let listener = tokio::net::TcpListener::bind(SocketAddr::from(([0, 0, 0, 0], port)))
        .await
        .with_context(|| format!("le port {port} est déjà utilisé ; change port dans {}", config_path.display()))?;

    print_banner(port, &config.access_code, &source_label, &config_path);
    let actions_file = config_path.with_file_name("staros-actions.txt");
    tokio::spawn(save_action_list(hub.actions.clone(), actions_file));
    let models = config_path.parent().map(|dir| dir.join("models")).unwrap_or_else(|| "models".into());
    let _ = std::fs::create_dir_all(&models);
    println!("  Modèles 3D (.glb) : {}", models.display());
    println!();
    axum::serve(listener, web::router(hub, nav, config.access_code.clone(), models)).await?;
    Ok(())
}

/// The PC's address on the local network (no packet is sent).
fn local_ip() -> Option<std::net::IpAddr> {
    let socket = std::net::UdpSocket::bind("0.0.0.0:0").ok()?;
    socket.connect("192.0.2.1:80").ok()?;
    socket.local_addr().ok().map(|a| a.ip())
}

fn print_banner(port: u16, code: &str, source: &str, config_path: &std::path::Path) {
    let host = local_ip().map_or_else(|| "localhost".to_owned(), |ip| ip.to_string());
    let url = format!("http://{host}:{port}/#k={code}");
    println!();
    println!("  StarOS bridge {} : projet non officiel, non affilié à Cloud Imperium Games.", env!("CARGO_PKG_VERSION"));
    println!("  Source : {source}");
    println!();
    println!("  Sur l'iPad, ouvre : {url}");
    println!("  (ou http://{host}:{port} puis saisis le code {code})");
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
    println!("  Réglages : {}", config_path.display());
    println!("  La télémétrie reste sur ton réseau local. Ferme cette fenêtre pour arrêter le relais.");
    println!();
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
