//! The better voice: a speech engine and a voice that run on the PC (sherpa-onnx), in place of
//! Windows' old ones. About 650 MB, downloaded only when the player asks for it, from the releases of
//! sherpa-onnx on GitHub; each file is checked against the fingerprint below. Nothing said ever
//! leaves the PC.
//!
//! - Recognition: Parakeet TDT 0.6b v3 (NVIDIA, CC BY 4.0). It writes free French; `sounds` then finds
//!   the phrase meant.
//! - Silence between phrases: Silero VAD (MIT).
//! - Voice: Supertonic 3 (Supertone Inc.), ten voices. Two more on demand, Jessica and Pierre (piper.rs).
#![cfg_attr(not(windows), allow(dead_code))] // the microphone is Windows only

use std::{
    collections::HashMap,
    ffi::{CStr, CString},
    path::{Path, PathBuf},
    sync::{mpsc, Arc},
    time::{Duration, Instant},
};

use sha2::{Digest, Sha256};

use crate::{
    piper::{self, Piper},
    sherpa::{empty, GenerationConfig, Handle, Library, RecognizerConfig, TtsConfig, VadConfig},
    voice::{Listening, Voice},
};

/// What the engine works with.
pub const RATE: u32 = 16_000;
pub const VOICES: u8 = 10;
/// The voices after those ten, said by Piper: their number there is their place here.
pub const MORE_VOICES: [&str; 2] = ["Jessica", "Pierre"];

// MARK: - The files

struct Package {
    /// Its folder once unpacked.
    folder: &'static str,
    url: &'static str,
    size: u64,
    sha256: &'static str,
    /// The files kept; none for a file that isn't an archive.
    files: &'static [&'static str],
}

#[cfg(windows)]
const ENGINE: Package = Package {
    folder: "moteur",
    url: "https://github.com/k2-fsa/sherpa-onnx/releases/download/v2.0.4/sherpa-onnx-v2.0.4-win-x64-shared-MT-Release.tar.bz2",
    size: 33_731_595,
    sha256: "111d4a471e049b65137bef589837f4fdcab4d4732cc4e4a7f2412f16063d41bc",
    files: &["onnxruntime.dll", "sherpa-onnx-c-api.dll"],
};
#[cfg(not(windows))]
const ENGINE: Package = Package {
    folder: "moteur",
    url: "https://github.com/k2-fsa/sherpa-onnx/releases/download/v2.0.4/sherpa-onnx-v2.0.4-linux-x64-shared.tar.bz2",
    size: 45_551_496,
    sha256: "941e4d2617bd6cc7a57c0b5db13d1066cecaf1972c500e885bbfd754d441f4d0",
    files: &["libonnxruntime.so", "libsherpa-onnx-c-api.so"],
};
const PACKAGES: [Package; 4] = [
    ENGINE,
    Package {
        folder: "silence",
        url: "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx",
        size: 643_854,
        sha256: "9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6",
        files: &[],
    },
    Package {
        folder: "voix",
        url: "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2",
        size: 128_774_318,
        sha256: "82fa96f91c4ef8abaae3a14a3f4153facf88bed821d1f7331cec2700f432c427",
        files: &[
            "duration_predictor.int8.onnx", "text_encoder.int8.onnx", "vector_estimator.int8.onnx", "vocoder.int8.onnx",
            "tts.json", "unicode_indexer.bin", "voice.bin", "LICENSE",
        ],
    },
    Package {
        folder: "ecoute",
        url: "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8.tar.bz2",
        // Published again on 2026-12-25, with the encoder's weights in a file of their own.
        size: 488_140_948,
        sha256: "45894326b0394a80b928be7f80dad937e94275acd0ebbd8de356c95f4d539f9d",
        files: &["encoder.int8.onnx", "encoder.int8.weights", "decoder.int8.onnx", "joiner.int8.onnx", "tokens.txt", "README.md"],
    },
];

#[cfg(windows)]
const PIPER: Package = Package {
    folder: piper::PROGRAM,
    url: "https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_windows_amd64.zip",
    size: 22_477_236,
    sha256: "f3c58906402b24f3a96d92145f58acba6d86c9b5db896d207f78dc80811efcea",
    files: &[],
};
#[cfg(not(windows))]
const PIPER: Package = Package {
    folder: piper::PROGRAM,
    url: "https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_linux_x86_64.tar.gz",
    size: 26_460_462,
    sha256: "a50cb45f355b7af1f6d758c1b360717877ba0a398cc8cbe6d2a7a3a26e225992",
    files: &[],
};
/// Jessica and Pierre.
const MORE: [Package; 2] = [
    PIPER,
    Package {
        folder: piper::MODEL,
        url: "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-fr_FR-upmc-medium.tar.bz2",
        size: 80_422_639,
        sha256: "e9830a331a16f6cc5ef3116a287065e015d3495c3f56b974889a266da7f89a7f",
        files: &[piper::MODEL_FILE, "fr_FR-upmc-medium.onnx.json", "MODEL_CARD"],
    },
];

/// What there is to download, in bytes.
pub fn size() -> u64 {
    total(&PACKAGES)
}

/// The same for Jessica and Pierre.
pub fn more_size() -> u64 {
    total(&MORE)
}

fn total(packages: &[Package]) -> u64 {
    packages.iter().map(|p| p.size).sum()
}

/// Where the files go: beside the settings, or in ProgramData when that path has accents (the
/// engine opens some of its files by a name without accents only).
pub fn folder(settings: &Path) -> PathBuf {
    let beside = settings.parent().unwrap_or(Path::new(".")).join("voix-2.0.4");
    match std::env::var_os("ProgramData") {
        Some(shared) if cfg!(windows) && !beside.to_string_lossy().is_ascii() => PathBuf::from(shared).join("StarOS").join("voix-2.0.4"),
        _ => beside,
    }
}

pub fn installed(dir: &Path) -> bool {
    dir.join("complet").is_file()
}

/// Whether Jessica and Pierre are there. Each folder takes its name once complete.
pub fn more_installed(dir: &Path) -> bool {
    MORE.iter().all(|p| dir.join(p.folder).is_dir())
}

/// Downloads, checks and unpacks everything into `dir`; `progress` gets the bytes received.
pub async fn install(dir: &Path, progress: impl Fn(u64)) -> anyhow::Result<()> {
    fetch_all(dir, &PACKAGES, progress).await?;
    tokio::fs::write(dir.join("complet"), "sherpa-onnx 2.0.4\n").await?;
    Ok(())
}

/// The same for Jessica and Pierre.
pub async fn install_more(dir: &Path, progress: impl Fn(u64)) -> anyhow::Result<()> {
    fetch_all(dir, &MORE, progress).await
}

async fn fetch_all(dir: &Path, packages: &'static [Package], progress: impl Fn(u64)) -> anyhow::Result<()> {
    use anyhow::Context;
    let client = reqwest::Client::builder().connect_timeout(Duration::from_secs(15)).read_timeout(Duration::from_secs(60)).build()?;
    tokio::fs::create_dir_all(dir).await.with_context(|| format!("Impossible de créer {}", dir.display()))?;
    let mut before = 0;
    for p in packages {
        let target = dir.join(p.folder);
        // Kept from an earlier try that stopped after it.
        if !target.is_dir() {
            let part = dir.join(format!("{}.part", p.folder));
            fetch(&client, p, &part, |n| progress(before + n)).await?;
            let (unpacked, to) = (dir.join(format!("{}.tmp", p.folder)), target.clone());
            let (files, folder) = (p.files, p.folder);
            tokio::task::spawn_blocking(move || {
                let _ = std::fs::remove_dir_all(&unpacked);
                std::fs::create_dir_all(&unpacked)?;
                if folder == piper::PROGRAM {
                    unpack_program(&part, &unpacked)?;
                    std::fs::remove_file(&part)?;
                } else if files.is_empty() {
                    std::fs::rename(&part, unpacked.join("silero_vad.onnx"))?;
                } else {
                    unpack(&part, files, &unpacked)?;
                    std::fs::remove_file(&part)?;
                }
                if folder == piper::MODEL {
                    piper::adapt(&unpacked.join(piper::MODEL_FILE))?;
                }
                std::fs::rename(&unpacked, &to)
            })
            .await?
            .context("Installation de la voix")?;
        }
        before += p.size;
        progress(before);
    }
    Ok(())
}

async fn fetch(client: &reqwest::Client, p: &Package, part: &Path, progress: impl Fn(u64)) -> anyhow::Result<()> {
    use tokio::io::AsyncWriteExt;
    let mut answer = client.get(p.url).send().await?.error_for_status()?;
    // Said before the download rather than after hundreds of megabytes.
    anyhow::ensure!(answer.content_length().is_none_or(|n| n == p.size), "Un fichier a changé chez son éditeur : StarOS doit être mis à jour");
    let mut file = tokio::fs::File::create(part).await?;
    let (mut hash, mut received) = (Sha256::new(), 0);
    while let Some(chunk) = answer.chunk().await? {
        received += chunk.len() as u64;
        anyhow::ensure!(received <= p.size, "Fichier plus gros que prévu");
        hash.update(&chunk);
        file.write_all(&chunk).await?;
        progress(received);
    }
    file.flush().await?;
    let found: String = hash.finalize().iter().map(|b| format!("{b:02x}")).collect();
    if found != p.sha256 {
        let _ = tokio::fs::remove_file(part).await;
        anyhow::bail!("Fichier abîmé pendant le téléchargement : réessaie");
    }
    Ok(())
}

/// Takes these files out of a .tar.bz2, by their bare name.
fn unpack(archive: &Path, files: &[&str], to: &Path) -> std::io::Result<()> {
    let mut left: Vec<&str> = files.to_vec();
    let file = std::io::BufReader::new(std::fs::File::open(archive)?);
    for entry in tar::Archive::new(bzip2::read::BzDecoder::new(file)).entries()? {
        let mut entry = entry?;
        let path = entry.path()?.into_owned();
        // Test files may bear the same names in a subfolder.
        let Some(name) = path.file_name().and_then(|n| n.to_str()).filter(|_| !path.components().any(|c| c.as_os_str() == "test_wavs")) else { continue };
        if let Some(i) = left.iter().position(|f| *f == name).filter(|_| entry.header().entry_type().is_file()) {
            std::io::copy(&mut entry, &mut std::fs::File::create(to.join(left.remove(i)))?)?;
        }
    }
    if left.is_empty() { Ok(()) } else { Err(std::io::Error::other(format!("absent de l'archive : {}", left.join(", ")))) }
}

/// Takes everything out of Piper's archive.
fn unpack_program(archive: &Path, to: &Path) -> std::io::Result<()> {
    let file = std::io::BufReader::new(std::fs::File::open(archive)?);
    #[cfg(windows)]
    return zip::ZipArchive::new(file).and_then(|mut z| z.extract(to)).map_err(std::io::Error::other);
    #[cfg(not(windows))]
    tar::Archive::new(flate2::read::GzDecoder::new(file)).unpack(to)
}

// MARK: - The engine

/// Texts lent to the engine while it loads.
#[derive(Default)]
struct Texts(Vec<CString>);

impl Texts {
    fn text(&mut self, text: &str) -> *const std::ffi::c_char {
        self.0.push(CString::new(text).unwrap_or_default());
        self.0.last().expect("just pushed").as_ptr() // the bytes stay in place when the list grows
    }

    fn file(&mut self, dir: &Path, name: &str) -> *const std::ffi::c_char {
        self.text(&dir.join(name).to_string_lossy())
    }
}

/// The recognizer, ready to listen. One thread at a time.
pub struct Engine {
    library: Library,
    recognizer: Handle,
    vad: Handle,
    /// Loaded at the first thing to say.
    tts: Handle,
    /// Running while Jessica or Pierre is chosen.
    piper: Option<Piper>,
    dir: PathBuf,
    /// What was already said, ready to play again.
    said: HashMap<(String, u8), Arc<[u8]>>,
    waiting: Vec<f32>,
    /// The last seconds heard, and where they begin since the start.
    past: Vec<f32>,
    past_at: usize,
}

/// « Bonjour. », 16 kHz, said by one of the voices.
const HELLO: &[u8] = include_bytes!("bonjour.pcm");
/// The silence detector takes the sound by slices of this many samples.
const SLICE: usize = 512;
/// The sound kept before a phrase.
const BEFORE: usize = RATE as usize * 4 / 10;
/// A command is short: a longer speech is a conversation, not worth writing down.
const LONGEST: usize = 9 * RATE as usize;

impl Engine {
    pub fn load(dir: &Path) -> Result<Self, String> {
        let library = open_library(&dir.join(ENGINE.folder)).map_err(|e| format!("Moteur vocal : {e}"))?;
        let mut t = Texts::default();
        // SAFETY: the structures match the library's version (see sherpa.rs); the texts and the
        // structures outlive the calls, which copy them.
        unsafe {
            let from = dir.join("ecoute");
            let mut c: RecognizerConfig = empty();
            c.feat_config.sample_rate = RATE as i32;
            c.feat_config.feature_dim = 80;
            c.model_config.transducer.encoder = t.file(&from, "encoder.int8.onnx");
            c.model_config.transducer.decoder = t.file(&from, "decoder.int8.onnx");
            c.model_config.transducer.joiner = t.file(&from, "joiner.int8.onnx");
            c.model_config.tokens = t.file(&from, "tokens.txt");
            c.model_config.model_type = t.text("nemo_transducer");
            c.model_config.provider = t.text("cpu");
            c.model_config.num_threads = 2;
            c.decoding_method = t.text("greedy_search");
            let recognizer = (library.recognizer)(&c);
            if recognizer.is_null() {
                return Err("Moteur vocal : la reconnaissance ne se charge pas".into());
            }
            let mut c: VadConfig = empty();
            c.silero_vad.model = t.file(&dir.join("silence"), "silero_vad.onnx");
            c.silero_vad.threshold = 0.5;
            c.silero_vad.min_silence_duration = 0.5;
            c.silero_vad.min_speech_duration = 0.2;
            c.silero_vad.window_size = SLICE as i32;
            c.silero_vad.max_speech_duration = 30.0;
            c.sample_rate = RATE as i32;
            c.num_threads = 1;
            c.provider = t.text("cpu");
            let vad = (library.vad)(&c, 60.0);
            if vad.is_null() {
                (library.recognizer_free)(recognizer);
                return Err("Moteur vocal : l'écoute ne se charge pas".into());
            }
            Ok(Self { library, recognizer, vad, tts: std::ptr::null(), piper: None, dir: dir.to_owned(), said: HashMap::new(), waiting: Vec::new(), past: Vec::new(), past_at: 0 })
        }
    }

    /// Takes the sound of the microphone (16 kHz) and gives back the phrases ended, if any.
    pub fn listen(&mut self, sound: &[f32]) -> Vec<Vec<f32>> {
        self.waiting.extend_from_slice(sound);
        let whole = self.waiting.len() / SLICE * SLICE;
        let mut out = Vec::new();
        // SAFETY: the handles are alive; a segment is copied before it is freed.
        unsafe {
            for slice in self.waiting[..whole].chunks_exact(SLICE) {
                self.past.extend_from_slice(slice);
                (self.library.vad_accept)(self.vad, slice.as_ptr(), SLICE as i32);
                while (self.library.vad_empty)(self.vad) == 0 {
                    let segment = (self.library.vad_front)(self.vad);
                    if !segment.is_null() {
                        let mut phrase = std::slice::from_raw_parts((*segment).samples, (*segment).n.max(0) as usize).to_vec();
                        // The detector wakes up a little late: « OK » would lose its beginning.
                        let start = ((*segment).start.max(0) as usize).saturating_sub(self.past_at).min(self.past.len());
                        phrase.splice(0..0, self.past[start.saturating_sub(BEFORE)..start].iter().copied());
                        out.push(phrase);
                        (self.library.segment_free)(segment);
                    }
                    (self.library.vad_pop)(self.vad);
                }
            }
        }
        self.waiting.drain(..whole);
        let old = self.past.len().saturating_sub(2 * LONGEST);
        self.past.drain(..old);
        self.past_at += old;
        out
    }

    /// Writes down what is said in a phrase. In a bad sound, « OK » makes the engine take the rest for
    /// English: `again` reads it after a French word, which keeps it in French. Measured with noise on
    /// 150 phrases: 77 right with a short silence before, 104 with a long one, 122 with both readings.
    pub fn write(&self, phrase: &[f32], again: bool) -> String {
        if phrase.len() > LONGEST {
            return String::new();
        }
        let peak = phrase.iter().fold(0.001f32, |m, s| m.max(s.abs()));
        let mut sound: Vec<f32> = if again { HELLO.chunks_exact(2).map(|b| f32::from(i16::from_le_bytes([b[0], b[1]])) / 32768.0).collect() } else { Vec::new() };
        sound.resize(sound.len() + RATE as usize * if again { 3 } else { 2 } / 2, 0.0);
        // Where the phrase begins, in seconds: what is written before is not the player's.
        let start = sound.len() as f64 / f64::from(RATE);
        sound.extend(phrase.iter().map(|s| s / peak * 0.5)); // as loud for a weak microphone
        sound.resize(sound.len() + RATE as usize / 4, 0.0);
        // SAFETY: the handles are alive; the result is copied before it is freed.
        unsafe {
            let stream = (self.library.stream)(self.recognizer);
            if stream.is_null() {
                return String::new();
            }
            (self.library.stream_accept)(stream, RATE as i32, sound.as_ptr(), sound.len() as i32);
            (self.library.decode)(self.recognizer, stream);
            let result = (self.library.result)(stream);
            let text = if result.is_null() {
                String::new()
            } else {
                let json: serde_json::Value = serde_json::from_slice(CStr::from_ptr(result).to_bytes()).unwrap_or_default();
                (self.library.result_free)(result);
                let list = |key: &str| json[key].as_array().cloned().unwrap_or_default();
                let words = list("tokens").into_iter().zip(list("timestamps"));
                words.filter(|(_, at)| at.as_f64().is_some_and(|at| at > start - 0.8)).filter_map(|(word, _)| word.as_str().map(str::to_owned)).collect::<String>().trim_start_matches(|c: char| !c.is_alphanumeric()).trim_end().to_owned()
            };
            (self.library.stream_free)(stream);
            text
        }
    }

    /// Has the voice chosen ready: Piper runs only for its own voices.
    pub fn prepare(&mut self, voice: u8) {
        if voice < VOICES {
            self.piper = None;
        } else if self.piper.is_none() && more_installed(&self.dir) {
            match Piper::start(&self.dir) {
                Ok(piper) => self.piper = Some(piper),
                Err(error) => tracing::warn!(%error, "voix améliorée"),
            }
        }
    }

    /// Says a text with one of the voices: a WAV file, in memory.
    pub fn say(&mut self, text: &str, voice: u8) -> Result<Arc<[u8]>, String> {
        let key = (text.to_owned(), voice);
        if let Some(wav) = self.said.get(&key) {
            return Ok(wav.clone());
        }
        if voice >= VOICES {
            self.prepare(voice);
            match self.piper.as_mut().ok_or("Piper absent".to_owned()).and_then(|p| p.say(text, voice - VOICES)) {
                Ok((sound, rate)) => return Ok(self.keep(key, wav(&sound, rate).into())),
                Err(error) => {
                    // Started again next time; another woman's or man's voice says it meanwhile.
                    tracing::warn!(%error, "voix améliorée");
                    self.piper = None;
                    return self.say(text, if voice == VOICES { 0 } else { VOICES / 2 });
                }
            }
        }
        // SAFETY: as in `load`; the sound is copied before it is freed.
        let wav = unsafe {
            if self.tts.is_null() {
                let (mut t, from) = (Texts::default(), self.dir.join("voix"));
                let mut c: TtsConfig = empty();
                let m = &mut c.model.supertonic;
                m.duration_predictor = t.file(&from, "duration_predictor.int8.onnx");
                m.text_encoder = t.file(&from, "text_encoder.int8.onnx");
                m.vector_estimator = t.file(&from, "vector_estimator.int8.onnx");
                m.vocoder = t.file(&from, "vocoder.int8.onnx");
                m.tts_json = t.file(&from, "tts.json");
                m.unicode_indexer = t.file(&from, "unicode_indexer.bin");
                m.voice_style = t.file(&from, "voice.bin");
                c.model.provider = t.text("cpu");
                c.model.num_threads = 2;
                c.max_num_sentences = 1;
                self.tts = (self.library.tts)(&c);
                if self.tts.is_null() {
                    return Err("la voix ne se charge pas".into());
                }
            }
            let mut t = Texts::default();
            let mut g: GenerationConfig = empty();
            g.speed = 1.1;
            g.silence_scale = 0.2;
            g.sid = i32::from(voice.min(VOICES - 1));
            g.num_steps = 8;
            g.extra = t.text(r#"{"lang":"fr"}"#);
            let audio = (self.library.tts_generate)(self.tts, t.text(text), &g, std::ptr::null(), std::ptr::null_mut());
            if audio.is_null() {
                return Err("la voix n'a rien dit".into());
            }
            let sound = std::slice::from_raw_parts((*audio).samples, (*audio).n.max(0) as usize);
            let wav: Arc<[u8]> = wav(sound, (*audio).sample_rate as u32).into();
            (self.library.audio_free)(audio);
            wav
        };
        Ok(self.keep(key, wav))
    }

    fn keep(&mut self, key: (String, u8), wav: Arc<[u8]>) -> Arc<[u8]> {
        if self.said.len() >= 100 {
            self.said.clear();
        }
        self.said.insert(key, wav.clone());
        wav
    }
}

impl Drop for Engine {
    fn drop(&mut self) {
        // SAFETY: each handle is freed once, before the library goes.
        unsafe {
            (self.library.vad_free)(self.vad);
            (self.library.recognizer_free)(self.recognizer);
            if !self.tts.is_null() {
                (self.library.tts_free)(self.tts);
            }
        }
    }
}

fn open_library(dir: &Path) -> Result<Library, libloading::Error> {
    // SAFETY: files of the pinned release, checked when downloaded.
    unsafe {
        #[cfg(windows)]
        let library = {
            use libloading::os::windows::{Library as Dll, LOAD_WITH_ALTERED_SEARCH_PATH};
            // Ours first, by its full path: Windows has an older onnxruntime.dll of its own.
            std::mem::forget(Dll::load_with_flags(dir.join("onnxruntime.dll"), LOAD_WITH_ALTERED_SEARCH_PATH)?);
            Dll::load_with_flags(dir.join("sherpa-onnx-c-api.dll"), LOAD_WITH_ALTERED_SEARCH_PATH)?.into()
        };
        #[cfg(not(windows))]
        let library = libloading::Library::new(dir.join("libsherpa-onnx-c-api.so"))?;
        Library::new(library)
    }
}

/// 16-bit mono WAV, at a steady loudness.
fn wav(sound: &[f32], rate: u32) -> Vec<u8> {
    let peak = sound.iter().fold(0.05f32, |m, s| m.max(s.abs()));
    let bytes = sound.len() as u32 * 2;
    let mut out = Vec::with_capacity(44 + bytes as usize);
    out.extend_from_slice(b"RIFF");
    out.extend_from_slice(&(36 + bytes).to_le_bytes());
    out.extend_from_slice(b"WAVEfmt ");
    out.extend_from_slice(&16u32.to_le_bytes());
    out.extend_from_slice(&1u16.to_le_bytes());
    out.extend_from_slice(&1u16.to_le_bytes());
    out.extend_from_slice(&rate.to_le_bytes());
    out.extend_from_slice(&(rate * 2).to_le_bytes());
    out.extend_from_slice(&2u16.to_le_bytes());
    out.extend_from_slice(&16u16.to_le_bytes());
    out.extend_from_slice(b"data");
    out.extend_from_slice(&bytes.to_le_bytes());
    for s in sound {
        out.extend_from_slice(&((s / peak * 0.7 * 32767.0) as i16).to_le_bytes());
    }
    out
}

/// Brings the microphone's sound to 16 kHz, without the high notes that would fold back into speech.
pub struct Resampler {
    /// Input samples per output sample.
    step: f64,
    /// Where the next output sample is, in `kept`.
    at: f64,
    kept: Vec<f32>,
    reach: usize,
}

impl Resampler {
    pub fn new(rate: u32) -> Self {
        let step = f64::from(rate) / f64::from(RATE);
        let reach = (10.0 * step.max(1.0)).ceil() as usize;
        Self { step, at: reach as f64, kept: vec![0.0; reach], reach }
    }

    pub fn run(&mut self, sound: &[f32]) -> Vec<f32> {
        if self.step == 1.0 {
            return sound.to_vec();
        }
        use std::f64::consts::PI;
        self.kept.extend_from_slice(sound);
        let (cut, reach) = (0.92 / self.step.max(1.0), self.reach as f64);
        let mut out = Vec::with_capacity((sound.len() as f64 / self.step) as usize + 1);
        while self.at + reach < self.kept.len() as f64 {
            let middle = self.at.floor() as usize;
            let mut sum = 0.0;
            for i in middle + 1 - self.reach..=middle + self.reach {
                let d = i as f64 - self.at;
                let wave = if d.abs() < 1e-9 { cut } else { (PI * cut * d).sin() / (PI * d) };
                let window = 0.5 + 0.5 * (PI * d / (reach + 1.0)).cos();
                sum += f64::from(self.kept[i]) * wave * window;
            }
            out.push(sum as f32);
            self.at += self.step;
        }
        let done = (self.at.floor() as usize).saturating_sub(self.reach).min(self.kept.len());
        self.kept.drain(..done);
        self.at -= done as f64;
        out
    }
}

// MARK: - Listening

/// An open microphone: its sound comes in `sound`, closed when dropped.
struct Microphone {
    #[cfg(windows)]
    _stream: cpal::Stream,
    sound: mpsc::Receiver<Vec<f32>>,
}

#[cfg(windows)]
fn microphone() -> Result<Microphone, String> {
    use cpal::{
        traits::{DeviceTrait, HostTrait, StreamTrait},
        FromSample, SampleFormat, SizedSample,
    };
    fn open<T: SizedSample>(device: &cpal::Device, config: cpal::StreamConfig, to: mpsc::Sender<Vec<f32>>) -> Result<cpal::Stream, cpal::Error>
    where
        f32: FromSample<T>,
    {
        let channels = usize::from(config.channels.max(1));
        let mut resampler = Resampler::new(config.sample_rate);
        device.build_input_stream(
            config,
            move |data: &[T], _: &cpal::InputCallbackInfo| {
                let mono: Vec<f32> = data.chunks_exact(channels).map(|f| f.iter().map(|s| f32::from_sample_(*s)).sum::<f32>() / channels as f32).collect();
                let _ = to.send(resampler.run(&mono)); // nobody listens any more: about to close
            },
            |error| tracing::warn!(%error, "micro"),
            None,
        )
    }
    let failed = |error: cpal::Error| {
        format!("Micro inaccessible : choisis un micro par défaut dans Windows et autorise les applications de bureau à l'utiliser (Confidentialité › Microphone). {error}")
    };
    let device = cpal::default_host()
        .default_input_device()
        .ok_or("Aucun micro : branche-en un et choisis-le par défaut dans Windows")?;
    let supported = device.default_input_config().map_err(failed)?;
    let config = supported.config();
    let (to, sound) = mpsc::channel();
    let stream = match supported.sample_format() {
        SampleFormat::F32 => open::<f32>(&device, config, to),
        SampleFormat::I16 => open::<i16>(&device, config, to),
        SampleFormat::I32 => open::<i32>(&device, config, to),
        SampleFormat::U16 => open::<u16>(&device, config, to),
        other => return Err(format!("Micro au format inconnu ({other})")),
    }
    .map_err(failed)?;
    stream.play().map_err(failed)?;
    Ok(Microphone { _stream: stream, sound })
}

#[cfg(not(windows))]
fn microphone() -> Result<Microphone, String> {
    Err("StarOS doit tourner sur le PC Windows du jeu.".into())
}

/// Plays a WAV file without waiting; a newer one cuts the one before. `playing` keeps it alive.
fn play(playing: &mut Option<Arc<[u8]>>, wav: Arc<[u8]>) {
    #[cfg(windows)]
    // SAFETY: the sound in memory must outlive its playing: the one before is stopped by this call,
    // and only then let go.
    unsafe {
        use windows_sys::Win32::Media::Audio::{PlaySoundW, SND_ASYNC, SND_MEMORY, SND_NODEFAULT};
        PlaySoundW(std::ptr::null(), std::ptr::null_mut(), 0);
        PlaySoundW(wav.as_ptr().cast(), std::ptr::null_mut(), SND_MEMORY | SND_ASYNC | SND_NODEFAULT);
    }
    *playing = Some(wav);
}

const RETRY: Duration = Duration::from_secs(10);
/// The sound of a microphone comes many times a second: nothing for this long, it is gone.
const SILENT: Duration = Duration::from_secs(5);
/// A phrase may be recognized a little after the key is let go.
const AFTER_KEY: Duration = Duration::from_millis(1500);
/// « OK »… then the command after a pause.
const AFTER_WORD: Duration = Duration::from_secs(4);

/// The thread of the better voice: does nothing until it is installed and switched on.
pub fn run(voice: &Arc<Voice>, runtime: &tokio::runtime::Handle) {
    let mut engine: Option<Engine> = None;
    let mut mic: Option<Microphone> = None;
    let mut playing = None;
    let mut speaker = None;
    let (mut retry_at, mut last_sound) = (Instant::now(), Instant::now());
    let (mut key_seen, mut called): (Option<Instant>, Option<Instant>) = (None, None);
    loop {
        let wanted: Listening = voice.listening();
        if !voice.better() || wanted.vocab.is_none() {
            if engine.take().is_some() {
                mic = None;
                speaker = None;
                voice.set_engine("off", None);
            }
            std::thread::sleep(Duration::from_millis(100));
            continue;
        }
        if engine.is_none() {
            voice.set_engine("starting", None);
            match Engine::load(&voice.better_dir()) {
                Ok(loaded) => engine = Some(loaded),
                Err(message) => {
                    tracing::warn!(%message, "voix améliorée");
                    voice.give_up_better(message);
                    continue;
                }
            }
            retry_at = Instant::now();
        }
        let e = engine.as_mut().expect("just loaded");
        let chosen = voice.speaker();
        if speaker.replace(chosen) != Some(chosen) {
            e.prepare(chosen); // loads while nothing is asked yet
        }
        for text in voice.take_said() {
            match e.say(&text, chosen) {
                Ok(wav) => play(&mut playing, wav),
                Err(error) => tracing::warn!(%error, "voix améliorée"),
            }
        }
        if mic.is_none() {
            if Instant::now() < retry_at {
                std::thread::sleep(Duration::from_millis(100));
                continue;
            }
            match microphone() {
                Ok(open) => {
                    mic = Some(open);
                    last_sound = Instant::now();
                    voice.set_engine("listening", None);
                }
                Err(message) => {
                    tracing::warn!(%message, "commande vocale");
                    voice.set_engine("error", Some(message));
                    retry_at = Instant::now() + RETRY; // a microphone plugged in later
                    continue;
                }
            }
        }
        if !wanted.keys.is_empty() && voice.held(&wanted.keys) {
            key_seen = Some(Instant::now());
        }
        let source = &mic.as_ref().expect("open").sound;
        let mut sound = match source.recv_timeout(Duration::from_millis(50)) {
            Ok(sound) => sound,
            Err(_) => {
                if last_sound.elapsed() > SILENT {
                    mic = None; // unplugged, or another one chosen: opened again
                }
                continue;
            }
        };
        last_sound = Instant::now();
        sound.extend(source.try_iter().flatten());
        for phrase in e.listen(&sound) {
            let lasted = Duration::from_secs_f32(phrase.len() as f32 / RATE as f32);
            if !wanted.keys.is_empty() && key_seen.is_none_or(|at| at.elapsed() > lasted + AFTER_KEY) {
                continue; // not said to StarOS
            }
            let mut texts = vec![e.write(&phrase, false)];
            let follows = called.take().is_some_and(|at| at.elapsed() < lasted + AFTER_WORD);
            if voice.is_call(&texts[0]) {
                called = Some(Instant::now());
                continue;
            }
            if voice.doubtful(&texts[0], follows) {
                texts.push(e.write(&phrase, true));
            }
            let voice = voice.clone();
            runtime.spawn(async move { voice.hear_freely(&texts, follows).await });
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_speech_when_resampling() {
        // A note of the voice stays, one too high for 16 kHz goes.
        for (note, kept) in [(400.0, true), (3000.0, true), (11_000.0, false)] {
            for rate in [44_100u32, 48_000] {
                let sound: Vec<f32> = (0..rate).map(|i| (std::f32::consts::TAU * note * i as f32 / rate as f32).sin()).collect();
                let mut r = Resampler::new(rate);
                let out: Vec<f32> = sound.chunks(480).flat_map(|c| r.run(c)).collect();
                assert!((out.len() as i32 - 16_000).abs() < 30, "{}", out.len());
                let level = (out[500..].iter().map(|s| s * s).sum::<f32>() / (out.len() - 500) as f32).sqrt();
                assert!(if kept { (level - 0.707).abs() < 0.05 } else { level < 0.05 }, "{note} Hz : {level}");
            }
        }
    }

    /// Jessica and Pierre, installed from GitHub, say texts they were never prepared for.
    #[tokio::test]
    #[ignore = "downloads 100 MB"]
    async fn jessica_and_pierre() {
        let dir = PathBuf::from(std::env::var("STAROS_SPEECH").unwrap());
        if !more_installed(&dir) {
            install_more(&dir, |_| {}).await.unwrap();
        }
        assert!(more_installed(&dir));
        let mut piper = Piper::start(&dir).unwrap();
        for (text, speaker) in [("Demande envoyée à la tour", 0), ("Énergie aux armes. Route vers Pyro, puis Ruin Station.", 1), ("Je sors le train", 0)] {
            let start = Instant::now();
            let (sound, rate) = piper.say(text, speaker).unwrap();
            let lasts = sound.len() as f32 / rate as f32;
            println!("{text} ({}) : {lasts:.1} s, dit en {:.2?}", MORE_VOICES[usize::from(speaker)], start.elapsed());
            assert!((0.5..8.0).contains(&lasts) && sound.iter().any(|s| s.abs() > 0.1));
            if let Ok(to) = std::env::var("STAROS_WAV") {
                std::fs::write(Path::new(&to).join(format!("{speaker}-{}.wav", text.len())), wav(&sound, rate)).unwrap();
            }
        }
    }

    /// The whole chain on this computer: installs from GitHub (or a folder already filled), says
    /// phrases with each voice, hears them again through a 48 kHz microphone.
    #[tokio::test]
    #[ignore = "downloads 650 MB"]
    async fn says_and_hears() {
        let dir = PathBuf::from(std::env::var("STAROS_SPEECH").unwrap());
        if !installed(&dir) {
            install(&dir, |_| {}).await.unwrap();
        }
        let start = Instant::now();
        let mut engine = Engine::load(&dir).unwrap();
        println!("chargé en {:.1?}", start.elapsed());
        for (i, text) in ["OK, sors le train", "OK, coupe les moteurs", "OK, lance la navigation vers Lorville", "OK, ouvre les portes", "OK, allume les boucliers", "OK, cap sur Hurston", "OK, énergie aux armes", "OK, mode combat"].into_iter().enumerate() {
            let start = Instant::now();
            let wav = engine.say(text, i as u8 * 3 % VOICES).unwrap();
            let spoken = start.elapsed();
            let rate = u32::from_le_bytes(wav[24..28].try_into().unwrap());
            let mut sound: Vec<f32> = wav[44..].chunks_exact(2).map(|b| f32::from(i16::from_le_bytes([b[0], b[1]])) / 32768.0).collect();
            sound.splice(0..0, vec![0.0; rate as usize]);
            sound.extend(vec![0.0; rate as usize]);
            let mut resampler = Resampler::new(rate);
            let phrases: Vec<Vec<f32>> = sound.chunks(480).flat_map(|c| engine.listen(&resampler.run(c))).collect();
            let start = Instant::now();
            let heard: Vec<String> = phrases.iter().flat_map(|p| [engine.write(p, false), engine.write(p, true)]).collect();
            println!("{text} -> {heard:?} (dit en {spoken:.1?}, compris en {:.1?})", start.elapsed());
            assert!(heard.iter().all(|h| h.to_lowercase().starts_with("ok")), "le début est coupé");
        }
    }
}
