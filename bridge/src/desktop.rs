//! The Windows desktop app: an icon in the notification area and a status window, no terminal.
//!
//! The window is a small page (desktop.html) shown in a WebView2 view; it sends commands with
//! `window.ipc.postMessage` and this side refreshes it by calling `render(state)`. Closing the window
//! keeps StarOS running in the notification area; "Quitter" stops it.

use crate::i18n::tr;
use std::{
    path::{Path, PathBuf},
    sync::{atomic::Ordering, Arc},
    time::Duration,
};

use serde::Deserialize;
use tao::{
    dpi::LogicalSize,
    event::{Event, StartCause, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy},
    window::{Icon as WindowIcon, Window, WindowBuilder},
};
use tray_icon::{
    menu::{CheckMenuItem, Menu, MenuEvent, MenuItem, PredefinedMenuItem},
    Icon as TrayIconImage, MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent,
};
use wry::{WebContext, WebView, WebViewBuilder};

use crate::{config::Config, hub::Status, Args, Bridge};

const PAGE: &str = include_str!("desktop.html");
/// The app icon as raw RGBA pixels (made from web/icon.svg, see assets/README.md).
const ICON_32: &[u8] = include_bytes!("../assets/icon-32.rgba");
const ICON_64: &[u8] = include_bytes!("../assets/icon-64.rgba");

/// How often the app looks for a newer version on GitHub (60 requests an hour are allowed).
const UPDATE_EVERY: Duration = Duration::from_secs(5 * 60);

const RUN_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
const RUN_VALUE: &str = "StarOS";

enum UserEvent {
    Tray(TrayIconEvent),
    Menu(MenuEvent),
    /// A message from the page.
    Page(String),
    /// Something to show changed (or the periodic refresh).
    Refresh,
    /// Another copy was started: bring the window up.
    Show,
    /// The update installer is running: stop so it can replace the program.
    Exit,
    /// Time to look for a newer version again.
    CheckUpdate,
}

/// Commands from the page.
#[derive(Deserialize)]
#[serde(tag = "cmd", rename_all = "camelCase")]
enum PageCommand {
    Ready,
    Show,
    NewCode,
    OpenWebApp,
    OpenFolder,
    OpenLog,
    /// Prepares a bug report, shown in the page.
    BugReport,
    /// Opens a new issue on GitHub, filled in; the player sends it.
    OpenIssue { url: String },
    Autostart { on: bool },
    #[serde(rename_all = "camelCase")]
    SaveSettings { port: u16, passphrase: String, game_folder: String },
    CheckUpdate,
    Update,
    Restart,
    Quit,
}

pub fn main(args: Args) {
    let config_path = args.config.clone().unwrap_or_else(crate::config::default_config_path);
    let log_path = crate::config_dir(&config_path).join("staros-bridge.log");
    init_log(&log_path);

    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let proxy = event_loop.create_proxy();

    let runtime = tokio::runtime::Runtime::new().expect("tokio runtime");
    let show_proxy = proxy.clone();
    let on_show: crate::web::OnShow = Arc::new(move || {
        let _ = show_proxy.send_event(UserEvent::Show);
    });
    let started = runtime.block_on(async {
        let config = Config::load_or_create(&config_path)?;
        crate::start(&args, config_path.clone(), config, Some(on_show)).await
    });
    let (bridge, error) = match started {
        Ok(bridge) => (Some(bridge), None),
        Err(error) => {
            // Already running? Then show that copy and stop here.
            if let Some(crate::PortInUse(port)) = error.downcast_ref::<crate::PortInUse>() {
                if runtime.block_on(crate::show_running_copy(*port)) {
                    return;
                }
            }
            tracing::error!("démarrage impossible : {error:#}");
            (None, Some(format!("{error:#}")))
        }
    };
    if let Some(bridge) = &bridge {
        runtime.spawn(watch_changes(bridge.status.clone(), bridge.access_code.subscribe(), proxy.clone()));
    }

    let window = WindowBuilder::new()
        .with_title("StarOS")
        .with_inner_size(LogicalSize::new(480.0, 760.0))
        .with_min_inner_size(LogicalSize::new(400.0, 520.0))
        .with_window_icon(WindowIcon::from_rgba(ICON_64.to_vec(), 64, 64).ok())
        // In the background at Windows start-up, unless something needs the player's eyes.
        .with_visible(!args.background || error.is_some())
        .build(&event_loop)
        .expect("fenêtre");

    // WebView2 keeps its data next to the executable by default: read-only in Program Files
    // ("Accès refusé"). Keep it with the settings instead.
    let mut web_context = WebContext::new(Some(crate::config_dir(&config_path).join("WebView2")));
    let page_proxy = proxy.clone();
    let webview = WebViewBuilder::new_with_web_context(&mut web_context)
        .with_html(crate::i18n::page(PAGE))
        .with_background_color((7, 9, 13, 255))
        .with_devtools(cfg!(debug_assertions))
        .with_ipc_handler(move |request| {
            let _ = page_proxy.send_event(UserEvent::Page(request.into_body()));
        })
        .build(&window)
        .expect("WebView2 (Microsoft Edge WebView2 Runtime) est nécessaire");

    let tray_proxy = proxy.clone();
    TrayIconEvent::set_event_handler(Some(move |event| {
        let _ = tray_proxy.send_event(UserEvent::Tray(event));
    }));
    let menu_proxy = proxy.clone();
    MenuEvent::set_event_handler(Some(Arc::new(move |event: MenuEvent| {
        let _ = menu_proxy.send_event(UserEvent::Menu(event));
    })));

    let mut app = App {
        bridge,
        error,
        log_path,
        window,
        webview,
        _web_context: web_context,
        tray: None,
        restart_needed: false,
        args,
        update: Default::default(),
        proxy: proxy.clone(),
    };
    // Look for a newer version at start, then every 5 minutes; installing waits for the player's click.
    app.check_update();
    let update_proxy = proxy.clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(UPDATE_EVERY);
        if update_proxy.send_event(UserEvent::CheckUpdate).is_err() {
            break;
        }
    });
    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;
        match event {
            // The tray icon must be created once the event loop runs.
            Event::NewEvents(StartCause::Init) => app.tray = Some(Tray::new()),
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => app.window.set_visible(false),
            Event::UserEvent(UserEvent::Show) => app.show(),
            Event::UserEvent(UserEvent::Refresh) => app.refresh(),
            Event::UserEvent(UserEvent::Exit) => *control_flow = ControlFlow::Exit,
            Event::UserEvent(UserEvent::CheckUpdate) => app.check_update(),
            Event::UserEvent(UserEvent::Tray(TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            })) => app.show(),
            Event::UserEvent(UserEvent::Tray(_)) => {}
            Event::UserEvent(UserEvent::Menu(event)) => {
                if let Some(action) = app.tray.as_ref().and_then(|t| t.action(&event)) {
                    app.run(action, control_flow);
                }
            }
            Event::UserEvent(UserEvent::Page(body)) => match serde_json::from_str::<PageCommand>(&body) {
                Ok(command) => app.run(command, control_flow),
                Err(error) => tracing::debug!(%error, "message de la fenêtre ignoré"),
            },
            _ => {}
        }
    });
}

/// Logs go to a file next to the settings (there is no terminal); the newest run only.
fn init_log(path: &Path) {
    let Ok(file) = std::fs::File::create(path) else { return };
    tracing_subscriber::fmt()
        .with_env_filter(crate::log_filter())
        .with_target(false)
        .with_ansi(false)
        .with_writer(std::sync::Mutex::new(file))
        .init();
    std::panic::set_hook(Box::new(|info| tracing::error!("erreur fatale : {info}")));
}

/// Refreshes the window when the game link or the code changes, and every 2 s (web app count).
async fn watch_changes(
    mut status: tokio::sync::watch::Receiver<Status>,
    mut code: tokio::sync::watch::Receiver<Arc<str>>,
    proxy: EventLoopProxy<UserEvent>,
) {
    loop {
        tokio::select! {
            changed = status.changed() => if changed.is_err() { return },
            changed = code.changed() => if changed.is_err() { return },
            _ = tokio::time::sleep(Duration::from_secs(2)) => {}
        }
        if proxy.send_event(UserEvent::Refresh).is_err() {
            return;
        }
    }
}

struct App {
    bridge: Option<Bridge>,
    /// Why the bridge didn't start.
    error: Option<String>,
    log_path: PathBuf,
    window: Window,
    webview: WebView,
    /// Must outlive the web view.
    _web_context: WebContext,
    tray: Option<Tray>,
    /// Settings saved: they apply after a restart.
    restart_needed: bool,
    args: Args,
    update: crate::update::Shared,
    proxy: EventLoopProxy<UserEvent>,
}

impl App {
    fn show(&self) {
        self.window.set_visible(true);
        self.window.set_minimized(false);
        self.window.set_focus();
        self.refresh();
    }

    fn config_path(&self) -> PathBuf {
        self.bridge
            .as_ref()
            .map(|b| b.config_path.clone())
            .or_else(|| self.args.config.clone())
            .unwrap_or_else(crate::config::default_config_path)
    }

    fn set_update(&self, state: crate::update::State) {
        if let Ok(mut update) = self.update.lock() {
            *update = state;
        }
    }

    /// Asks GitHub for the latest version, in the background.
    fn check_update(&self) {
        use crate::update::State;
        if matches!(*self.update.lock().unwrap(), State::Checking | State::Downloading { .. } | State::Installing) {
            return;
        }
        self.set_update(State::Checking);
        let (update, proxy) = (self.update.clone(), self.proxy.clone());
        let offered = self.bridge.as_ref().map(|bridge| bridge.update.clone());
        std::thread::spawn(move || {
            let state = crate::update::check();
            if let State::Error(error) = &state {
                tracing::warn!("mise à jour : {error}");
            }
            // The iPad shows the newer version too; an error leaves what it shows as it is.
            if let Some(offered) = offered {
                match &state {
                    State::Available { version, .. } => {
                        offered.send_replace(Some(version.as_str().into()));
                    }
                    State::UpToDate => {
                        offered.send_replace(None);
                    }
                    _ => {}
                }
            }
            *update.lock().unwrap() = state;
            let _ = proxy.send_event(UserEvent::Refresh);
        });
    }

    /// Downloads the new installer and runs it; StarOS stops once it has started.
    fn install_update(&self) {
        use crate::update::State;
        let State::Available { version, asset } = self.update.lock().unwrap().clone() else { return };
        self.set_update(State::Downloading { version: version.clone() });
        let (update, proxy) = (self.update.clone(), self.proxy.clone());
        std::thread::spawn(move || {
            let result = crate::update::download(&asset, &version).and_then(|path| {
                tracing::info!(version, "installation de la mise à jour");
                crate::update::run_installer(&path)
            });
            match result {
                Ok(()) => {
                    *update.lock().unwrap() = State::Installing;
                    let _ = proxy.send_event(UserEvent::Refresh);
                    std::thread::sleep(Duration::from_secs(1));
                    let _ = proxy.send_event(UserEvent::Exit);
                }
                Err(error) => {
                    tracing::warn!("mise à jour : {error:#}");
                    *update.lock().unwrap() = State::Error(format!("Mise à jour impossible : {error:#}"));
                    let _ = proxy.send_event(UserEvent::Refresh);
                }
            }
        });
    }

    /// Sends the current state to the page and the tray tooltip.
    fn refresh(&self) {
        let config = Config::load_or_create(&self.config_path()).unwrap_or_default();
        let (game, detail) = match (&self.bridge, &self.error) {
            (Some(bridge), _) => describe(&bridge.status.borrow()),
            (None, Some(error)) => ("error", error.clone()),
            (None, None) => ("error", "Relais arrêté".to_owned()),
        };
        let state = serde_json::json!({
            "version": env!("CARGO_PKG_VERSION"),
            "game": game,
            "detail": detail,
            "source": self.bridge.as_ref().map(|b| b.source.clone()),
            "passphraseNote": self.bridge.as_ref().and_then(|b| b.passphrase_note.clone()),
            "url": self.bridge.as_ref().map(Bridge::url),
            "code": self.bridge.as_ref().map(|b| b.access_code.borrow().to_string()),
            "qr": self.bridge.as_ref().and_then(|b| crate::qr_svg(&b.url())),
            "clients": self.bridge.as_ref().map_or(0, |b| b.clients.load(Ordering::Relaxed)),
            "autostart": autostart_enabled(),
            "restartNeeded": self.restart_needed,
            "update": self.update.lock().map(|u| u.describe()).unwrap_or_default(),
            "configPath": self.config_path().display().to_string(),
            "settings": {
                "port": config.port,
                "passphrase": config.passphrase,
                "gameFolder": config.game_folder,
            },
        });
        let _ = self.webview.evaluate_script(&format!("window.render && render({state})"));
        if let Some(tray) = &self.tray {
            let clients = self.bridge.as_ref().map_or(0, |b| b.clients.load(Ordering::Relaxed));
            let ipads = match clients {
                0 => String::new(),
                1 => " · 1 iPad".to_owned(),
                n => format!(" · {n} iPad"),
            };
            let _ = tray.icon.set_tooltip(Some(format!("StarOS · {}{ipads}", tr(short(game)))));
            tray.autostart.set_checked(autostart_enabled());
        }
    }

    fn run(&mut self, command: PageCommand, control_flow: &mut ControlFlow) {
        let result: anyhow::Result<()> = (|| {
            match command {
                PageCommand::Ready => {}
                PageCommand::Show => self.show(),
                PageCommand::NewCode => {
                    if let Some(bridge) = &self.bridge {
                        crate::renew_access_code(bridge)?;
                    }
                }
                PageCommand::OpenWebApp => {
                    if let Some(bridge) = &self.bridge {
                        let url = format!("http://localhost:{}/#k={}", bridge.port, &**bridge.access_code.borrow());
                        open(&url);
                    }
                }
                PageCommand::OpenFolder => open(&crate::config_dir(&self.config_path()).display().to_string()),
                PageCommand::OpenLog => open(&self.log_path.display().to_string()),
                PageCommand::BugReport => {
                    let text = self.bridge.as_ref().map(|b| b.report().text())
                        .unwrap_or_else(|| format!("**Que s'est-il passé ?**\n\n\n---\nStarOS {} : {}\n", env!("CARGO_PKG_VERSION"), self.error.as_deref().unwrap_or("relais arrêté")));
                    let text = serde_json::to_string(&text)?;
                    let _ = self.webview.evaluate_script(&format!("window.showReport && showReport({text})"));
                }
                PageCommand::OpenIssue { url } => {
                    anyhow::ensure!(url.starts_with("https://github.com/tchayfobal2413/StarOS/issues/new?") && !url.contains(['"', ' ']), "adresse refusée");
                    open(&url);
                }
                PageCommand::Autostart { on } => set_autostart(on)?,
                PageCommand::CheckUpdate => self.check_update(),
                PageCommand::Update => self.install_update(),
                PageCommand::SaveSettings { port, passphrase, game_folder } => {
                    anyhow::ensure!(port >= 1024, "choisis un port entre 1024 et 65535");
                    let path = self.config_path();
                    let mut config = Config::load_or_create(&path)?;
                    config.port = port;
                    config.passphrase = passphrase.trim().to_owned();
                    config.game_folder = game_folder.trim().to_owned();
                    config.save(&path)?;
                    self.restart_needed = true;
                }
                PageCommand::Restart => {
                    let exe = std::env::current_exe()?;
                    let mut command = std::process::Command::new(exe);
                    command.arg("--restarted");
                    if let Some(config) = &self.args.config {
                        command.arg("--config").arg(config);
                    }
                    if self.args.demo || self.args.demo_on_foot {
                        command.arg(if self.args.demo_on_foot { "--demo-on-foot" } else { "--demo" });
                    }
                    command.spawn()?;
                    *control_flow = ControlFlow::Exit;
                }
                PageCommand::Quit => *control_flow = ControlFlow::Exit,
            }
            Ok(())
        })();
        if let Err(error) = result {
            let message = serde_json::to_string(&format!("{error:#}")).unwrap_or_default();
            let _ = self.webview.evaluate_script(&format!("window.toast && toast({message})"));
        }
        self.refresh();
    }
}

/// The game link for the page: a key and a sentence.
fn describe(status: &Status) -> (&'static str, String) {
    match status {
        Status::Connecting => ("connecting", "Recherche du jeu… Lance Star Citizen avec Game Telemetry activé.".into()),
        Status::Connected => ("connected", "Star Citizen est connecté.".into()),
        Status::Disconnected { error } => (
            "disconnected",
            match error {
                Some(error) => format!("Jeu non détecté ({error}). Nouvel essai automatique."),
                None => "Jeu non détecté. Nouvel essai automatique.".into(),
            },
        ),
        Status::WrongPassphrase => ("wrongPassphrase", "Le jeu refuse la passphrase : vérifie-la dans les réglages.".into()),
        Status::Demo => ("demo", "Mode démo : Asgard simulé.".into()),
    }
}

fn short(game: &str) -> &'static str {
    match game {
        "connected" => "jeu connecté",
        "connecting" | "disconnected" => "en attente du jeu",
        "wrongPassphrase" => "passphrase refusée",
        "demo" => "démo",
        _ => "erreur",
    }
}

/// Opens a file, folder or address with its usual Windows program.
fn open(target: &str) {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let program = if target.starts_with("http") { "explorer" } else { "explorer.exe" };
    if let Err(error) = std::process::Command::new(program).arg(target).creation_flags(CREATE_NO_WINDOW).spawn() {
        tracing::warn!(%error, target, "ouverture impossible");
    }
}

// MARK: - Start with Windows (per user, no admin rights)

fn autostart_enabled() -> bool {
    let key = winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER);
    key.open_subkey(RUN_KEY).and_then(|run| run.get_value::<String, _>(RUN_VALUE)).is_ok()
}

fn set_autostart(on: bool) -> anyhow::Result<()> {
    let key = winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER);
    let (run, _) = key.create_subkey(RUN_KEY)?;
    if on {
        let exe = std::env::current_exe()?;
        run.set_value(RUN_VALUE, &format!("\"{}\" --background", exe.display()))?;
    } else {
        match run.delete_value(RUN_VALUE) {
            Err(error) if error.kind() != std::io::ErrorKind::NotFound => return Err(error.into()),
            _ => {}
        }
    }
    Ok(())
}

// MARK: - Notification area icon

struct Tray {
    icon: TrayIcon,
    open: MenuItem,
    web_app: MenuItem,
    autostart: CheckMenuItem,
    quit: MenuItem,
}

impl Tray {
    fn new() -> Self {
        let open = MenuItem::new(tr("Ouvrir StarOS"), true, None);
        let web_app = MenuItem::new(tr("Ouvrir la web app sur ce PC"), true, None);
        let autostart = CheckMenuItem::new(tr("Démarrer avec Windows"), true, autostart_enabled(), None);
        let quit = MenuItem::new(tr("Quitter StarOS"), true, None);
        let menu = Menu::new();
        let _ = menu.append_items(&[
            &open,
            &web_app,
            &PredefinedMenuItem::separator(),
            &autostart,
            &PredefinedMenuItem::separator(),
            &quit,
        ]);
        let icon = TrayIconBuilder::new()
            .with_menu(Box::new(menu))
            .with_menu_on_left_click(false)
            .with_tooltip("StarOS")
            .with_icon(TrayIconImage::from_rgba(ICON_32.to_vec(), 32, 32).expect("icône"))
            .build()
            .expect("icône de la zone de notification");
        Self { icon, open, web_app, autostart, quit }
    }

    /// The page command a menu click stands for.
    fn action(&self, event: &MenuEvent) -> Option<PageCommand> {
        let id = &event.id;
        if id == self.open.id() {
            Some(PageCommand::Show)
        } else if id == self.web_app.id() {
            Some(PageCommand::OpenWebApp)
        } else if id == self.autostart.id() {
            Some(PageCommand::Autostart { on: self.autostart.is_checked() })
        } else if id == self.quit.id() {
            Some(PageCommand::Quit)
        } else {
            None
        }
    }
}
