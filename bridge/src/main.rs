//! StarOS bridge: runs on the gaming PC, reads Star Citizen's local telemetry with CIG's official
//! client, and serves the StarOS web app to your iPad over your home network.
//!
//! Unofficial and independent: not affiliated with, endorsed or supported by Cloud Imperium Games.

mod catalog;
mod config;
mod demo;
mod game;
mod hub;
mod mining;
mod model;
mod nav;
mod ocr;
mod power;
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
    let nav = nav::Nav::load(nav_path, nav::Driver::for_mode(args.demo));
    let catalog_path = config_path.parent().map(|dir| dir.join(catalog::CATALOG_FILE)).unwrap_or_else(|| catalog::CATALOG_FILE.into());
    let catalog = catalog::Store::load(catalog_path);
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
    ocr::spawn(mining.clone(), args.demo);
    let power_path = config_path.parent().map(|dir| dir.join(power::POWER_FILE)).unwrap_or_else(|| power::POWER_FILE.into());
    let power = power::Power::load(power_path, nav.clone());
    {
        // Ship powered on: the power distribution starts again from its base level.
        let power = power.clone();
        let mut snapshots = hub.snapshot.clone();
        tokio::spawn(async move {
            let mut was = None;
            while snapshots.changed().await.is_ok() {
                let now = snapshots.borrow_and_update().as_deref().and_then(power::powerplants);
                if now == Some(true) && was != Some(true) {
                    power.powered_on();
                }
                was = now;
            }
        });
    }
    let source_label = if args.demo {
        tokio::spawn(demo::run(publisher, nav.route()));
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
    let models = config_path.parent().map(|dir| dir.join("models")).unwrap_or_else(|| "models".into());
    let _ = std::fs::create_dir_all(&models);
    println!("  Modèles 3D (.glb) : {}", models.display());
    println!();
    axum::serve(listener, web::router(hub, nav, catalog, mining, power, config.access_code.clone(), models)).await?;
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
