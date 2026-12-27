//! Jessica and Pierre: two more voices for the better voice (speech.rs), said by Piper, a program of its
//! own that runs hidden beside StarOS. sherpa-onnx 2 no longer turns a text into phonemes, which these
//! voices need; Piper does (with espeak-ng), so it can say any place name or shortcut.
//!
//! Piper 2023.11.14-2 (MIT; it comes with espeak-ng, GPL-3.0), voices « upmc » (CC BY-SA 4.0). It takes
//! a line of JSON per text, writes a WAV file, then answers with its path. It ends when StarOS does: its
//! input closes.
#![cfg_attr(not(windows), allow(dead_code))]

use std::{
    io::{BufRead, BufReader, Write},
    path::{Path, PathBuf},
    process::{Child, ChildStdin, Command, Stdio},
    sync::mpsc,
    time::Duration,
};

/// Folder of the program, and of the voices, among those of the better voice.
pub const PROGRAM: &str = "piper";
pub const MODEL: &str = "voix-upmc";
pub const MODEL_FILE: &str = "fr_FR-upmc-medium.onnx";
/// The first text waits for the program to load; the next ones take about a tenth of a second.
const PATIENCE: Duration = Duration::from_secs(12);

pub struct Piper {
    child: Child,
    input: ChildStdin,
    answers: mpsc::Receiver<String>,
    out: PathBuf,
}

impl Piper {
    /// Starts it without waiting for it to load.
    pub fn start(dir: &Path) -> Result<Self, String> {
        let program = dir.join(PROGRAM).join("piper").join(if cfg!(windows) { "piper.exe" } else { "piper" });
        let mut command = Command::new(program);
        command
            .arg("--model").arg(dir.join(MODEL).join(MODEL_FILE))
            .args(["--json-input", "--length_scale", "0.95"])
            .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null());
        #[cfg(windows)]
        std::os::windows::process::CommandExt::creation_flags(&mut command, 0x0800_0000); // CREATE_NO_WINDOW
        let mut child = command.spawn().map_err(|e| format!("Piper : {e}"))?;
        let (input, output) = (child.stdin.take().expect("piped"), child.stdout.take().expect("piped"));
        let (to, answers) = mpsc::channel();
        std::thread::spawn(move || {
            for line in BufReader::new(output).split(b'\n').map_while(Result::ok) {
                if to.send(String::from_utf8_lossy(&line).into_owned()).is_err() {
                    break;
                }
            }
        });
        Ok(Self { child, input, answers, out: dir.join("reponse.wav") })
    }

    /// Says a text: the samples, and how many a second.
    pub fn say(&mut self, text: &str, speaker: u8) -> Result<(Vec<f32>, u32), String> {
        let _ = std::fs::remove_file(&self.out);
        let mut line = serde_json::json!({ "text": text, "speaker_id": speaker, "output_file": self.out.to_string_lossy() }).to_string();
        line.push('\n');
        self.input.write_all(line.as_bytes()).and_then(|()| self.input.flush()).map_err(|e| format!("Piper : {e}"))?;
        self.answers.recv_timeout(PATIENCE).map_err(|_| "Piper ne répond pas".to_owned())?; // i18n: off
        let wav = std::fs::read(&self.out).map_err(|e| format!("Piper : {e}"))?;
        let _ = std::fs::remove_file(&self.out);
        read(&wav).ok_or_else(|| "Piper n'a rien dit".to_owned())
    }
}

impl Drop for Piper {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

/// The samples of the WAV file Piper writes: 16 bits, mono, a header of 44 bytes.
fn read(wav: &[u8]) -> Option<(Vec<f32>, u32)> {
    let rate = u32::from_le_bytes(wav.get(24..28)?.try_into().ok()?);
    let sound: Vec<f32> = wav.get(44..)?.chunks_exact(2).map(|b| f32::from(i16::from_le_bytes([b[0], b[1]])) / 32768.0).collect();
    (wav.starts_with(b"RIFF") && !sound.is_empty()).then_some((sound, rate))
}

/// The voices are published in ONNX format 9, which Piper's engine refuses (it stops at 8). Nothing in
/// them needs the 9: only the number at the start of the file says so.
pub fn adapt(model: &Path) -> std::io::Result<()> {
    use std::io::{Read, Seek, SeekFrom};
    let mut file = std::fs::OpenOptions::new().read(true).write(true).open(model)?;
    let mut head = [0; 2];
    file.read_exact(&mut head)?;
    if head != [8, 9] {
        return Err(std::io::Error::other("modèle inattendu")); // i18n: off
    }
    file.seek(SeekFrom::Start(1))?;
    file.write_all(&[8])
}
