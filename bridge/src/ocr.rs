//! Reads the rock signatures on the game's screen, for `mining.rs`.
//!
//! While the player sits in a scanning or mining seat (or always, if asked), the bridge captures the
//! monitor the game is on about twice a second, with Windows' own screen capture (the one streaming
//! tools use; it works with the game in full screen), and reads it with the text recognition built
//! into Windows (Windows.Media.Ocr: nothing to install). Only numbers that are exact signatures of a
//! rock type are kept, so most misreads are dropped.
//!
//! Nothing is sent to the game and nothing is read from its memory: only the picture on screen.
//! It never captures while Star Citizen isn't the window in front.

use std::sync::Arc;
#[cfg(windows)]
use std::time::Duration;

use crate::mining::Mining;

/// Numbers in a line of recognized text, with their thousands separators ("12 680", "12,680",
/// "12.680" → 12680) and the usual misreads of digits (O → 0, l → 1).
#[cfg_attr(not(windows), allow(dead_code))]
pub fn numbers(line: &str) -> Vec<u32> {
    let chars: Vec<char> = line.chars().collect();
    let is_digit = |i: usize| chars.get(i).is_some_and(char::is_ascii_digit);
    let digit = |i: usize| -> Option<char> {
        let c = *chars.get(i)?;
        if c.is_ascii_digit() {
            return Some(c);
        }
        // A letter that looks like a digit, between or next to digits.
        let near = (i > 0 && is_digit(i - 1)) || is_digit(i + 1);
        match c {
            'O' | 'o' | 'D' if near => Some('0'),
            'l' | 'I' | '|' if near => Some('1'),
            _ => None,
        }
    };
    let separator = |c: char| matches!(c, ' ' | ',' | '.' | '\'' | '\u{a0}' | '\u{202f}');
    let mut found = Vec::new();
    let mut i = 0;
    while i < chars.len() {
        if digit(i).is_none() {
            i += 1;
            continue;
        }
        let mut text = String::new();
        while let Some(c) = digit(i) {
            text.push(c);
            i += 1;
        }
        // Groups of three digits after a separator belong to the same number.
        if text.len() <= 3 {
            loop {
                let group: Option<String> = (|| {
                    if !separator(*chars.get(i)?) {
                        return None;
                    }
                    let g: String = (i + 1..i + 4).map(digit).collect::<Option<_>>()?;
                    (digit(i + 4).is_none()).then_some(g)
                })();
                match group {
                    Some(g) => {
                        text.push_str(&g);
                        i += 4;
                    }
                    None => break,
                }
            }
        }
        if let Ok(n) = text.parse::<u32>() {
            if (1000..=300_000).contains(&n) {
                found.push(n);
            }
        }
    }
    found
}

/// Starts reading the screen whenever mining says so.
pub fn spawn(mining: Arc<Mining>, demo: bool) {
    if demo {
        tokio::spawn(simulate(mining));
        return;
    }
    #[cfg(windows)]
    std::thread::Builder::new()
        .name("ocr".into())
        .spawn(move || system::run(&mining))
        .expect("thread OCR");
    #[cfg(not(windows))]
    tokio::spawn(async move {
        let mut active = mining.active();
        loop {
            if *active.borrow_and_update() {
                mining.set_reader("unavailable", Some("La lecture de l'écran ne fonctionne que sur le PC Windows du jeu".into()));
            } else {
                mining.set_reader("off", None);
            }
            if active.changed().await.is_err() {
                return;
            }
        }
    });
}

/// Demo: signatures of real rock types, as a ping over an asteroid field would show.
async fn simulate(mining: Arc<Mining>) {
    use rand::Rng;
    let mut active = mining.active();
    loop {
        if !*active.borrow_and_update() {
            mining.set_reader("off", None);
            if active.changed().await.is_err() {
                return;
            }
            continue;
        }
        mining.set_reader("reading", Some("Démo : signatures simulées".into()));
        let table = mining.table();
        let ships: Vec<_> = table.deposits.iter().filter(|d| d.method == "ship").collect();
        if !ships.is_empty() {
            let values: Vec<u32> = {
                let mut rng = rand::rng();
                (0..rng.random_range(2..5))
                    .map(|_| {
                        let d = ships[rng.random_range(0..ships.len())];
                        d.signature * rng.random_range(d.cluster_min.max(1)..=d.cluster_max.max(1))
                    })
                    .collect()
            };
            mining.add_readings(&values);
        }
        tokio::select! {
            _ = tokio::time::sleep(std::time::Duration::from_secs(4)) => {}
            _ = active.changed() => {}
        }
    }
}

#[cfg(windows)]
mod system {
    use super::*;

    use windows::{
        core::{factory, Interface, HSTRING},
        Globalization::Language,
        Graphics::{
            Capture::{Direct3D11CaptureFrame, Direct3D11CaptureFramePool, GraphicsCaptureItem, GraphicsCaptureSession},
            DirectX::{Direct3D11::IDirect3DDevice, DirectXPixelFormat},
            Imaging::{BitmapAlphaMode, BitmapPixelFormat, SoftwareBitmap},
        },
        Media::Ocr::OcrEngine,
        Storage::Streams::Buffer,
        Win32::{
            Foundation::{HMODULE, HWND},
            Graphics::{
                Direct3D::D3D_DRIVER_TYPE_HARDWARE,
                Direct3D11::{D3D11CreateDevice, ID3D11Device, D3D11_CREATE_DEVICE_BGRA_SUPPORT, D3D11_SDK_VERSION},
                Dxgi::IDXGIDevice,
                Gdi::{MonitorFromWindow, HMONITOR, MONITOR_DEFAULTTOPRIMARY},
            },
            System::WinRT::{
                Direct3D11::CreateDirect3D11DeviceFromDXGIDevice, Graphics::Capture::IGraphicsCaptureItemInterop, RoInitialize,
                RO_INIT_MULTITHREADED,
            },
            UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowTextW},
        },
    };

    const TITLE: &str = "Star Citizen";
    const PERIOD: Duration = Duration::from_millis(500);

    fn error(e: windows::core::Error) -> String {
        e.message().to_string()
    }

    /// The game's window, when it is the one in front.
    fn game_window() -> Option<HWND> {
        let hwnd = unsafe { GetForegroundWindow() };
        if hwnd.is_invalid() {
            return None;
        }
        let mut buffer = [0u16; 256];
        let len = unsafe { GetWindowTextW(hwnd, &mut buffer) };
        let text = String::from_utf16_lossy(&buffer[..len.max(0) as usize]);
        text.trim_start().starts_with(TITLE).then_some(hwnd)
    }

    /// Text recognition in the player's language, else English (digits read the same).
    fn engine() -> Result<OcrEngine, String> {
        OcrEngine::TryCreateFromUserProfileLanguages()
            .or_else(|_| OcrEngine::TryCreateFromLanguage(&Language::CreateLanguage(&HSTRING::from("en-US"))?))
            .map_err(|_| "Aucune langue de reconnaissance de texte installée dans Windows (Paramètres › Heure et langue)".to_owned())
    }

    /// Capture of one monitor, kept while it is read.
    struct Capture {
        monitor: HMONITOR,
        pool: Direct3D11CaptureFramePool,
        session: GraphicsCaptureSession,
    }

    impl Capture {
        fn start(monitor: HMONITOR) -> Result<Self, String> {
            let mut d3d: Option<ID3D11Device> = None;
            unsafe {
                D3D11CreateDevice(
                    None,
                    D3D_DRIVER_TYPE_HARDWARE,
                    HMODULE::default(),
                    D3D11_CREATE_DEVICE_BGRA_SUPPORT,
                    None,
                    D3D11_SDK_VERSION,
                    Some(&mut d3d),
                    None,
                    None,
                )
            }
            .map_err(error)?;
            let dxgi: IDXGIDevice = d3d.ok_or("Direct3D indisponible")?.cast().map_err(error)?;
            let device: IDirect3DDevice = unsafe { CreateDirect3D11DeviceFromDXGIDevice(&dxgi) }.map_err(error)?.cast().map_err(error)?;
            let interop = factory::<GraphicsCaptureItem, IGraphicsCaptureItemInterop>().map_err(error)?;
            let item: GraphicsCaptureItem = unsafe { interop.CreateForMonitor(monitor) }.map_err(error)?;
            let size = item.Size().map_err(error)?;
            let pool = Direct3D11CaptureFramePool::CreateFreeThreaded(&device, DirectXPixelFormat::B8G8R8A8UIntNormalized, 2, size)
                .map_err(error)?;
            let session = pool.CreateCaptureSession(&item).map_err(error)?;
            // No mouse cursor, and no yellow frame around the screen where Windows allows it (11).
            let _ = session.SetIsCursorCaptureEnabled(false);
            let _ = session.SetIsBorderRequired(false);
            session.StartCapture().map_err(error)?;
            Ok(Self { monitor, pool, session })
        }

        /// The newest picture, if one came since the last call.
        fn latest(&self) -> Option<Direct3D11CaptureFrame> {
            let mut last = None;
            while let Ok(frame) = self.pool.TryGetNextFrame() {
                if let Some(old) = last.replace(frame) {
                    let _ = Direct3D11CaptureFrame::Close(&old);
                }
            }
            last
        }
    }

    impl Drop for Capture {
        fn drop(&mut self) {
            let _ = self.session.Close();
            let _ = self.pool.Close();
        }
    }

    /// The middle of the picture when it is bigger than what the recognition accepts.
    fn fit(bitmap: SoftwareBitmap, max: u32) -> Result<SoftwareBitmap, String> {
        let (w, h) = (bitmap.PixelWidth().map_err(error)? as u32, bitmap.PixelHeight().map_err(error)? as u32);
        if w <= max && h <= max {
            return Ok(bitmap);
        }
        let (cw, ch) = (w.min(max), h.min(max));
        let (x0, y0) = ((w - cw) / 2, (h - ch) / 2);
        let size = w * h * 4;
        let buffer = Buffer::Create(size).map_err(error)?;
        bitmap.CopyToBuffer(&buffer).map_err(error)?;
        let bytes = unsafe { std::slice::from_raw_parts(buffer_bytes(&buffer)?, size as usize) };
        let mut out = Vec::with_capacity((cw * ch * 4) as usize);
        for y in y0..y0 + ch {
            let start = ((y * w + x0) * 4) as usize;
            out.extend_from_slice(&bytes[start..start + (cw * 4) as usize]);
        }
        let cropped = Buffer::Create(out.len() as u32).map_err(error)?;
        unsafe { std::ptr::copy_nonoverlapping(out.as_ptr(), buffer_bytes(&cropped)?.cast_mut(), out.len()) };
        cropped.SetLength(out.len() as u32).map_err(error)?;
        SoftwareBitmap::CreateCopyWithAlphaFromBuffer(&cropped, BitmapPixelFormat::Bgra8, cw as i32, ch as i32, BitmapAlphaMode::Premultiplied)
            .map_err(error)
    }

    fn buffer_bytes(buffer: &Buffer) -> Result<*const u8, String> {
        use windows::Win32::System::WinRT::IBufferByteAccess;
        let access: IBufferByteAccess = buffer.cast().map_err(error)?;
        unsafe { access.Buffer() }.map(|p| p as *const u8).map_err(error)
    }

    /// Reads one picture: the signatures on it.
    fn read(engine: &OcrEngine, frame: &Direct3D11CaptureFrame, max: u32) -> Result<Vec<u32>, String> {
        let surface = frame.Surface().map_err(error)?;
        let bitmap = SoftwareBitmap::CreateCopyFromSurfaceAsync(&surface).map_err(error)?.get().map_err(error)?;
        let bitmap = fit(bitmap, max)?;
        let result = engine.RecognizeAsync(&bitmap).map_err(error)?.get().map_err(error)?;
        let mut values = Vec::new();
        for line in result.Lines().map_err(error)? {
            values.extend(numbers(&line.Text().map_err(error)?.to_string_lossy()));
        }
        Ok(values)
    }

    pub fn run(mining: &Arc<Mining>) {
        unsafe {
            let _ = RoInitialize(RO_INIT_MULTITHREADED);
        }
        let engine = match engine() {
            Ok(e) => e,
            Err(message) => {
                tracing::warn!(%message, "OCR indisponible");
                let active = mining.active();
                loop {
                    let on = *active.borrow();
                    mining.set_reader(if on { "unavailable" } else { "off" }, on.then(|| message.clone()));
                    std::thread::sleep(PERIOD);
                }
            }
        };
        let max = OcrEngine::MaxImageDimension().unwrap_or(2600);
        let active = mining.active();
        let mut capture: Option<Capture> = None;
        loop {
            if !*active.borrow() {
                capture = None; // ends the capture (and its frame on Windows 10)
                mining.set_reader("off", None);
                std::thread::sleep(PERIOD);
                continue;
            }
            let Some(hwnd) = game_window() else {
                capture = None;
                mining.set_reader("waiting", Some("Star Citizen n'est pas au premier plan sur le PC".into()));
                std::thread::sleep(PERIOD);
                continue;
            };
            let monitor = unsafe { MonitorFromWindow(hwnd, MONITOR_DEFAULTTOPRIMARY) };
            if capture.as_ref().is_none_or(|c| c.monitor != monitor) {
                capture = None;
                match Capture::start(monitor) {
                    Ok(c) => capture = Some(c),
                    Err(message) => {
                        mining.set_reader("error", Some(format!("Capture d'écran impossible : {message}")));
                        std::thread::sleep(Duration::from_secs(3));
                        continue;
                    }
                }
                std::thread::sleep(Duration::from_millis(200)); // first picture
            }
            let started = std::time::Instant::now();
            if let Some(frame) = capture.as_ref().and_then(Capture::latest) {
                match read(&engine, &frame, max) {
                    Ok(values) => {
                        mining.add_readings(&values);
                        mining.set_reader("reading", None);
                    }
                    Err(message) => mining.set_reader("error", Some(format!("Lecture impossible : {message}"))),
                }
                let _ = frame.Close();
            }
            std::thread::sleep(PERIOD.saturating_sub(started.elapsed()));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::numbers;

    #[test]
    fn reads_numbers() {
        assert_eq!(numbers("17 080"), [17080]);
        assert_eq!(numbers("RS 12,680"), [12680]);
        assert_eq!(numbers("12.680 m"), [12680]);
        assert_eq!(numbers("4270"), [4270]);
        assert_eq!(numbers("3 170 4 285"), [3170, 4285]);
        assert_eq!(numbers("12680 3170"), [12680, 3170]);
        assert_eq!(numbers("1\u{202f}700"), [1700]);
        assert_eq!(numbers("8 54O"), [8540], "O read for a zero");
        assert_eq!(numbers("Ice 4300 km 2.5"), [4300]);
        assert!(numbers("999 HUD 12").is_empty(), "too small to be a signature");
        assert!(numbers("Quantum Overdrive").is_empty());
    }
}
