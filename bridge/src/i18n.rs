//! Language of the PC window and the notification area menu. The code is written in French; the other
//! languages use the same dictionaries as the web app (web/i18n/<lang>.json: French text -> translation),
//! chosen from the Windows display language (STAROS_LANG overrides it, for tests).

#![cfg_attr(not(windows), allow(dead_code))] // used by the PC window

use std::collections::HashMap;
use std::sync::OnceLock;

use crate::web::Assets;

/// Must match LANGS in web/i18n.js.
const LANGS: [&str; 5] = ["fr", "en", "de", "es", "zh"];

struct Language {
    code: &'static str,
    /// The dictionary as sent to the page, and parsed for the menu.
    json: Option<String>,
    exact: HashMap<String, String>,
}

fn language() -> &'static Language {
    static LANGUAGE: OnceLock<Language> = OnceLock::new();
    LANGUAGE.get_or_init(|| {
        let wanted = std::env::var("STAROS_LANG").ok().or_else(sys_locale::get_locale).unwrap_or_default();
        let code = pick(&wanted);
        let json = (code != "fr")
            .then(|| Assets::get(&format!("i18n/{code}.json")))
            .flatten()
            .and_then(|file| String::from_utf8(file.data.into_owned()).ok());
        let exact = json.as_deref().and_then(|j| serde_json::from_str(j).ok()).unwrap_or_default();
        Language { code, json, exact }
    })
}

/// "de-DE" -> "de"; a language without a dictionary falls back on English.
fn pick(locale: &str) -> &'static str {
    let short = locale.get(..2).unwrap_or("").to_ascii_lowercase();
    LANGS.into_iter().find(|l| *l == short).unwrap_or("en")
}

/// Translates a French text of the menu; a text missing from the dictionary stays in French.
pub fn tr(text: &str) -> String {
    language().exact.get(text).cloned().unwrap_or_else(|| text.to_owned())
}

/// The page with its language: the dictionary goes in before the page's script, which translates
/// the page as it is drawn (see desktop.html).
pub fn page(html: &str) -> String {
    let l = language();
    let Some(json) = &l.json else { return html.to_owned() };
    // "</" would close the script element early.
    let data = format!("<script>window.STAROS_I18N={{lang:\"{}\",dict:{}}};</script>\n<script>", l.code, json.replace("</", "<\\/"));
    html.replacen("<html lang=\"fr\">", &format!("<html lang=\"{}\">", l.code), 1).replacen("<script>", &data, 1)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn picks_the_language() {
        assert_eq!(pick("de-DE"), "de");
        assert_eq!(pick("zh-Hans-CN"), "zh");
        assert_eq!(pick("fr"), "fr");
        assert_eq!(pick("pt-BR"), "en");
        assert_eq!(pick(""), "en");
    }

    #[test]
    fn every_language_has_its_dictionary() {
        for code in LANGS.into_iter().filter(|c| *c != "fr") {
            let file = Assets::get(&format!("i18n/{code}.json")).expect(code);
            let dict: HashMap<String, String> = serde_json::from_slice(&file.data).expect(code);
            assert_eq!(dict.get("Quitter StarOS").map(String::is_empty), Some(false), "{code}");
        }
    }
}
