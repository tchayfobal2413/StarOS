//! The part of sherpa-onnx's C interface that StarOS uses (Apache-2.0, https://github.com/k2-fsa/sherpa-onnx),
//! version 2.0.4 exactly: the structures must match the library that `speech` downloads.
//! Generated from c-api.h; everything not set is zero, which the library reads as « default ».
#![allow(dead_code)]

use std::ffi::{c_char, c_void};

type Text = *const c_char;

#[repr(C)]
pub struct FeatureConfig {
    pub sample_rate: i32,
    pub feature_dim: i32,
}

#[repr(C)]
pub struct Transducer {
    pub encoder: Text,
    pub decoder: Text,
    pub joiner: Text,
}

#[repr(C)]
pub struct Paraformer {
    pub model: Text,
}

#[repr(C)]
pub struct NemoEncDecCtc {
    pub model: Text,
}

#[repr(C)]
pub struct Whisper {
    pub encoder: Text,
    pub decoder: Text,
    pub language: Text,
    pub task: Text,
    pub tail_paddings: i32,
    pub enable_token_timestamps: i32,
    pub enable_segment_timestamps: i32,
}

#[repr(C)]
pub struct Tdnn {
    pub model: Text,
}

#[repr(C)]
pub struct SenseVoice {
    pub model: Text,
    pub language: Text,
    pub use_itn: i32,
}

#[repr(C)]
pub struct Moonshine {
    pub preprocessor: Text,
    pub encoder: Text,
    pub uncached_decoder: Text,
    pub cached_decoder: Text,
    pub merged_decoder: Text,
}

#[repr(C)]
pub struct FireRedAsr {
    pub encoder: Text,
    pub decoder: Text,
}

#[repr(C)]
pub struct Dolphin {
    pub model: Text,
}

#[repr(C)]
pub struct ZipformerCtc {
    pub model: Text,
}

#[repr(C)]
pub struct Canary {
    pub encoder: Text,
    pub decoder: Text,
    pub src_lang: Text,
    pub tgt_lang: Text,
    pub use_pnc: i32,
}

#[repr(C)]
pub struct WenetCtc {
    pub model: Text,
}

#[repr(C)]
pub struct OmnilingualAsrCtc {
    pub model: Text,
}

#[repr(C)]
pub struct MedAsrCtc {
    pub model: Text,
}

#[repr(C)]
pub struct FunAsrNano {
    pub encoder_adaptor: Text,
    pub llm: Text,
    pub embedding: Text,
    pub tokenizer: Text,
    pub system_prompt: Text,
    pub user_prompt: Text,
    pub max_new_tokens: i32,
    pub temperature: f32,
    pub top_p: f32,
    pub seed: i32,
    pub language: Text,
    pub itn: i32,
    pub hotwords: Text,
}

#[repr(C)]
pub struct FireRedAsrCtc {
    pub model: Text,
}

#[repr(C)]
pub struct Qwen3Asr {
    pub conv_frontend: Text,
    pub encoder: Text,
    pub decoder: Text,
    pub tokenizer: Text,
    pub max_total_len: i32,
    pub max_new_tokens: i32,
    pub temperature: f32,
    pub top_p: f32,
    pub seed: i32,
    pub hotwords: Text,
}

#[repr(C)]
pub struct CohereTranscribe {
    pub encoder: Text,
    pub decoder: Text,
    pub language: Text,
    pub use_punct: i32,
    pub use_itn: i32,
}

#[repr(C)]
pub struct W2vBertCtc {
    pub model: Text,
}

#[repr(C)]
pub struct Kaldi {
    pub model_dir: Text,
}

#[repr(C)]
pub struct Model {
    pub transducer: Transducer,
    pub paraformer: Paraformer,
    pub nemo_ctc: NemoEncDecCtc,
    pub whisper: Whisper,
    pub tdnn: Tdnn,
    pub tokens: Text,
    pub num_threads: i32,
    pub debug: i32,
    pub provider: Text,
    pub model_type: Text,
    pub modeling_unit: Text,
    pub bpe_vocab: Text,
    pub telespeech_ctc: Text,
    pub sense_voice: SenseVoice,
    pub moonshine: Moonshine,
    pub fire_red_asr: FireRedAsr,
    pub dolphin: Dolphin,
    pub zipformer_ctc: ZipformerCtc,
    pub canary: Canary,
    pub wenet_ctc: WenetCtc,
    pub omnilingual: OmnilingualAsrCtc,
    pub medasr: MedAsrCtc,
    pub funasr_nano: FunAsrNano,
    pub fire_red_asr_ctc: FireRedAsrCtc,
    pub qwen3_asr: Qwen3Asr,
    pub cohere_transcribe: CohereTranscribe,
    pub w2v_bert_ctc: W2vBertCtc,
    pub kaldi: Kaldi,
}

#[repr(C)]
pub struct LMConfig {
    pub model: Text,
    pub scale: f32,
}

#[repr(C)]
pub struct HomophoneReplacerConfig {
    pub dict_dir: Text,
    pub lexicon: Text,
    pub rule_fsts: Text,
}

#[repr(C)]
pub struct CtcFstDecoderConfig {
    pub graph: Text,
    pub max_active: i32,
}

#[repr(C)]
pub struct RecognizerConfig {
    pub feat_config: FeatureConfig,
    pub model_config: Model,
    pub lm_config: LMConfig,
    pub decoding_method: Text,
    pub max_active_paths: i32,
    pub hotwords_file: Text,
    pub hotwords_score: f32,
    pub rule_fsts: Text,
    pub rule_fars: Text,
    pub blank_penalty: f32,
    pub hr: HomophoneReplacerConfig,
    pub ctc_fst_decoder_config: CtcFstDecoderConfig,
}

#[repr(C)]
pub struct TtsVits {
    pub model: Text,
    pub lexicon: Text,
    pub tokens: Text,
    pub data_dir: Text,
    pub noise_scale: f32,
    pub noise_scale_w: f32,
    pub length_scale: f32,
    pub dict_dir: Text,
}

#[repr(C)]
pub struct TtsMatcha {
    pub acoustic_model: Text,
    pub vocoder: Text,
    pub lexicon: Text,
    pub tokens: Text,
    pub data_dir: Text,
    pub noise_scale: f32,
    pub length_scale: f32,
    pub dict_dir: Text,
}

#[repr(C)]
pub struct TtsKokoro {
    pub model: Text,
    pub voices: Text,
    pub tokens: Text,
    pub data_dir: Text,
    pub length_scale: f32,
    pub dict_dir: Text,
    pub lexicon: Text,
    pub lang: Text,
}

#[repr(C)]
pub struct TtsKitten {
    pub model: Text,
    pub voices: Text,
    pub tokens: Text,
    pub data_dir: Text,
    pub length_scale: f32,
    pub lexicon: Text,
}

#[repr(C)]
pub struct TtsZipvoice {
    pub tokens: Text,
    pub encoder: Text,
    pub decoder: Text,
    pub vocoder: Text,
    pub data_dir: Text,
    pub lexicon: Text,
    pub feat_scale: f32,
    pub t_shift: f32,
    pub target_rms: f32,
    pub guidance_scale: f32,
}

#[repr(C)]
pub struct TtsPocket {
    pub lm_flow: Text,
    pub lm_main: Text,
    pub encoder: Text,
    pub decoder: Text,
    pub text_conditioner: Text,
    pub vocab_json: Text,
    pub token_scores_json: Text,
    pub voice_embedding_cache_capacity: i32,
}

#[repr(C)]
pub struct TtsSupertonic {
    pub duration_predictor: Text,
    pub text_encoder: Text,
    pub vector_estimator: Text,
    pub vocoder: Text,
    pub tts_json: Text,
    pub unicode_indexer: Text,
    pub voice_style: Text,
}

#[repr(C)]
pub struct TtsModel {
    pub vits: TtsVits,
    pub num_threads: i32,
    pub debug: i32,
    pub provider: Text,
    pub matcha: TtsMatcha,
    pub kokoro: TtsKokoro,
    pub kitten: TtsKitten,
    pub zipvoice: TtsZipvoice,
    pub pocket: TtsPocket,
    pub supertonic: TtsSupertonic,
}

#[repr(C)]
pub struct TtsConfig {
    pub model: TtsModel,
    pub rule_fsts: Text,
    pub max_num_sentences: i32,
    pub rule_fars: Text,
    pub silence_scale: f32,
}

#[repr(C)]
pub struct SileroVad {
    pub model: Text,
    pub threshold: f32,
    pub min_silence_duration: f32,
    pub min_speech_duration: f32,
    pub window_size: i32,
    pub max_speech_duration: f32,
}

#[repr(C)]
pub struct TenVad {
    pub model: Text,
    pub threshold: f32,
    pub min_silence_duration: f32,
    pub min_speech_duration: f32,
    pub window_size: i32,
    pub max_speech_duration: f32,
}

#[repr(C)]
pub struct VadConfig {
    pub silero_vad: SileroVad,
    pub sample_rate: i32,
    pub num_threads: i32,
    pub provider: Text,
    pub debug: i32,
    pub ten_vad: TenVad,
}

#[repr(C)]
pub struct GenerationConfig {
    pub silence_scale: f32,
    pub speed: f32,
    pub sid: i32,
    pub reference_audio: *const f32,
    pub reference_audio_len: i32,
    pub reference_sample_rate: i32,
    pub reference_text: Text,
    pub num_steps: i32,
    pub extra: Text,
    pub phoneme_codepoints: *const i32,
    pub phoneme_codepoints_lens: *const i32,
    pub phoneme_codepoints_num_sentences: i32,
    pub tokens: *const Text,
    pub tokens_lens: *const i32,
    pub tokens_num_sentences: i32,
}

#[repr(C)]
pub struct GeneratedAudio {
    pub samples: *const f32,
    pub n: i32,
    pub sample_rate: i32,
}

#[repr(C)]
pub struct SpeechSegment {
    pub start: i64,
    pub samples: *const f32,
    pub n: i32,
}

/// A structure with nothing set. Only for the ones above: numbers and pointers, for which zero is valid.
pub fn empty<T>() -> T {
    // SAFETY: see above.
    unsafe { std::mem::zeroed() }
}

pub type Handle = *const c_void;

macro_rules! library {
    ($($field:ident = $symbol:literal: fn($($arg:ty),*) $(-> $out:ty)?;)*) => {
        /// The library, loaded, with the functions used.
        pub struct Library {
            $(pub $field: unsafe extern "C" fn($($arg),*) $(-> $out)?,)*
            _library: libloading::Library,
        }

        impl Library {
            /// # Safety
            /// `library` must be sherpa-onnx 2.0.4: the signatures below are taken at their word.
            pub unsafe fn new(library: libloading::Library) -> Result<Self, libloading::Error> {
                Ok(Self { $($field: *library.get($symbol)?,)* _library: library })
            }
        }
    };
}

library! {
    recognizer = b"SherpaOnnxCreateOfflineRecognizer\0": fn(*const RecognizerConfig) -> Handle;
    recognizer_free = b"SherpaOnnxDestroyOfflineRecognizer\0": fn(Handle);
    stream = b"SherpaOnnxCreateOfflineStream\0": fn(Handle) -> Handle;
    stream_free = b"SherpaOnnxDestroyOfflineStream\0": fn(Handle);
    stream_accept = b"SherpaOnnxAcceptWaveformOffline\0": fn(Handle, i32, *const f32, i32);
    decode = b"SherpaOnnxDecodeOfflineStream\0": fn(Handle, Handle);
    result = b"SherpaOnnxGetOfflineStreamResultAsJson\0": fn(Handle) -> *const c_char;
    result_free = b"SherpaOnnxDestroyOfflineStreamResultJson\0": fn(*const c_char);
    vad = b"SherpaOnnxCreateVoiceActivityDetector\0": fn(*const VadConfig, f32) -> Handle;
    vad_free = b"SherpaOnnxDestroyVoiceActivityDetector\0": fn(Handle);
    vad_accept = b"SherpaOnnxVoiceActivityDetectorAcceptWaveform\0": fn(Handle, *const f32, i32);
    vad_empty = b"SherpaOnnxVoiceActivityDetectorEmpty\0": fn(Handle) -> i32;
    vad_front = b"SherpaOnnxVoiceActivityDetectorFront\0": fn(Handle) -> *const SpeechSegment;
    vad_pop = b"SherpaOnnxVoiceActivityDetectorPop\0": fn(Handle);
    vad_reset = b"SherpaOnnxVoiceActivityDetectorReset\0": fn(Handle);
    segment_free = b"SherpaOnnxDestroySpeechSegment\0": fn(*const SpeechSegment);
    tts = b"SherpaOnnxCreateOfflineTts\0": fn(*const TtsConfig) -> Handle;
    tts_free = b"SherpaOnnxDestroyOfflineTts\0": fn(Handle);
    tts_generate = b"SherpaOnnxOfflineTtsGenerateWithConfig\0": fn(Handle, *const c_char, *const GenerationConfig, *const c_void, *mut c_void) -> *const GeneratedAudio;
    audio_free = b"SherpaOnnxDestroyOfflineTtsGeneratedAudio\0": fn(*const GeneratedAudio);
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The sizes the C compiler gives for c-api.h 2.0.4 (the same on Windows and Linux, 64 bits).
    #[test]
    fn sizes() {
        use std::mem::size_of;
        for (name, ours, theirs) in [
            ("RecognizerConfig", size_of::<RecognizerConfig>(), 640),
            ("TtsConfig", size_of::<TtsConfig>(), 456),
            ("VadConfig", size_of::<VadConfig>(), 88),
            ("GenerationConfig", size_of::<GenerationConfig>(), 104),
            ("GeneratedAudio", size_of::<GeneratedAudio>(), 16),
            ("SpeechSegment", size_of::<SpeechSegment>(), 24),
        ] {
            assert_eq!(ours, theirs, "{name}");
        }
    }
}
