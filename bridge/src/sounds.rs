//! Finds which known phrase was said from what the speech engine wrote. The engine writes free
//! French: « OK, mais le casque » for « mets le casque », « leur ville » for Lorville. So phrases
//! are compared by how they sound, not letter by letter.

/// How a text sounds in French, one byte per sound (roughly: enough to compare two texts).
pub fn sound(text: &str) -> Vec<u8> {
    let mut out = Vec::new();
    for word in super::voice::spoken(text).split([' ', '\'']) {
        word_sound(word, &mut out);
    }
    out.dedup();
    out
}

fn plain(c: char) -> char {
    match c {
        'à' | 'â' | 'ä' | 'á' | 'ā' | 'ã' => 'a',
        'é' | 'è' | 'ê' | 'ë' => 'e',
        'î' | 'ï' | 'í' | 'ī' => 'i',
        'ô' | 'ö' | 'ó' | 'ō' => 'o',
        'û' | 'ù' | 'ü' | 'ú' | 'ū' => 'u',
        'ç' => 's',
        'ñ' => 'n',
        c => c,
    }
}

fn word_sound(word: &str, out: &mut Vec<u8>) {
    let accented = word.chars().last().is_some_and(|c| matches!(c, 'é' | 'è' | 'ê'));
    let w: String = word.replace('œ', "e").chars().map(plain).filter(char::is_ascii_lowercase).collect();
    // Silent endings: « portes », « train sorti(e) », « boucliers », « mets ».
    let mut end = w.len();
    while end > 2 && matches!(w.as_bytes()[end - 1], b's' | b't' | b'd' | b'x' | b'z' | b'p') {
        end -= 1;
    }
    if end > 2 && !accented && w.as_bytes()[end - 1] == b'e' {
        end -= 1;
    }
    let w = &w[..end];
    let b = w.as_bytes();
    let vowel = |i: usize| b.get(i).is_some_and(|c| matches!(c, b'a' | b'e' | b'i' | b'o' | b'u' | b'y'));
    let mut i = 0;
    while i < b.len() {
        let rest = &w[i..];
        let has = |s: &str| rest.starts_with(s);
        // A vowel and n or m make one nasal sound, unless a vowel or a second n follows.
        let nasal = |len: usize| !vowel(i + len) && !matches!(b.get(i + len), Some(b'n' | b'm'));
        let (len, s): (usize, &[u8]) = if has("eau") {
            (3, b"o")
        } else if has("tion") {
            (4, b"siO")
        } else if (has("ain") || has("ein") || has("aim")) && nasal(3) {
            (3, b"I")
        } else if has("ill") && i > 0 {
            (3, b"i")
        } else if has("oin") && nasal(3) {
            (3, b"wI")
        } else if has("au") {
            (2, b"o")
        } else if has("ou") || has("oo") {
            (2, b"U")
        } else if has("oi") {
            (2, b"wa")
        } else if has("ai") || has("ei") || has("ay") || has("ey") || has("er") && i + 2 == b.len() && b.len() > 3 {
            (2, b"e")
        } else if has("eu") {
            (2, b"e")
        } else if (has("an") || has("am") || has("en") || has("em")) && nasal(2) {
            (2, b"A")
        } else if (has("in") || has("im") || has("un") || has("yn")) && nasal(2) {
            (2, b"I")
        } else if (has("on") || has("om")) && nasal(2) {
            (2, b"O")
        } else if has("ph") {
            (2, b"f")
        } else if has("ch") || has("sh") {
            (2, b"S")
        } else if has("qu") || has("ck") {
            (2, b"k")
        } else if has("gn") {
            (2, b"ni")
        } else if has("gu") && vowel(i + 2) {
            (2, b"g")
        } else if has("th") {
            (2, b"t")
        } else {
            let soft = matches!(b.get(i + 1), Some(b'e' | b'i' | b'y'));
            let s: &[u8] = match b[i] {
                b'c' if soft => b"s",
                b'c' | b'q' => b"k",
                b'g' if soft => b"j",
                b'h' => b"",
                b'y' => b"i",
                b'w' => b"v",
                b'z' => b"s",
                b'x' => b"ks",
                _ => &b[i..=i],
            };
            (1, s)
        };
        out.extend_from_slice(s);
        i += len;
    }
}

/// What it costs to take a sound for another, in tenths: little for those that are easily confused.
fn swap(a: u8, b: u8) -> u32 {
    if a == b {
        return 0;
    }
    const CLOSE: [&[u8]; 12] = [b"pb", b"td", b"kg", b"fv", b"sSj", b"mn", b"eI", b"AOa", b"oOU", b"uUi", b"rl", b"eui"];
    if CLOSE.iter().any(|set| set.contains(&a) && set.contains(&b)) {
        5
    } else {
        10
    }
}

const MISS: u32 = 8;
/// What a place gains at most from being among the first ones.
const FAMOUS: f32 = 0.06;

/// How far from the best cut after a verb another one may be.
const VERB_END: f32 = 0.14;

/// The cost of turning `known` into each beginning of `heard`: `row[j]` for its first j sounds.
fn costs(known: &[u8], heard: &[u8]) -> Vec<u32> {
    let mut row: Vec<u32> = (0..=heard.len() as u32).map(|j| j * MISS).collect();
    for &k in known {
        let mut corner = row[0];
        row[0] += MISS;
        for j in 1..row.len() {
            let best = (corner + swap(k, heard[j - 1])).min(row[j] + MISS).min(row[j - 1] + MISS);
            corner = std::mem::replace(&mut row[j], best);
        }
    }
    row
}

fn likeness(cost: u32, a: usize, b: usize) -> f32 {
    1.0 - cost as f32 / (10 * a.max(b).max(1)) as f32
}

/// How alike two phrases sound, 0 to 1.
fn alike(known: &[u8], heard: &[u8]) -> f32 {
    likeness(costs(known, heard)[heard.len()], known.len(), heard.len())
}

/// Whether a text sounds like the word to say first. « OK » is written okay, oké, au quai…
fn is(word: &[u8], text: &str) -> bool {
    let said = sound(text);
    said == word || (word == b"ok" && matches!(said.as_slice(), b"oke" | b"oka")) || (word.len() > 3 && alike(word, &said) >= 0.75)
}

/// The phrases the player may say, by their sounds.
pub struct Index<T> {
    word: Option<Vec<u8>>,
    commands: Vec<(Vec<u8>, T)>,
    verbs: Vec<Vec<u8>>,
    places: Vec<(Vec<u8>, T)>,
}

#[derive(Debug)]
pub enum Said<T> {
    /// Not said to StarOS: the word to say first isn't there.
    NotForUs,
    /// The closest phrase, how sure (0 to 1), and how far ahead of the next one.
    Phrase(T, f32, f32),
    Unknown,
}

impl<T: Clone + PartialEq> Index<T> {
    pub fn new(word: Option<&str>, commands: &[(String, T)], verbs: &[String], places: &[(String, T)]) -> Self {
        let list = |l: &[(String, T)]| l.iter().map(|(p, t)| (sound(p), t.clone())).collect();
        Self { word: word.map(sound), commands: list(commands), verbs: verbs.iter().map(|v| sound(v)).collect(), places: list(places) }
    }

    /// Whether the text is the word to say first, and nothing else.
    pub fn is_word(&self, text: &str) -> bool {
        self.word.as_deref().is_some_and(|word| is(word, text))
    }

    /// How much each beginning of a phrase sounds like a verb of route.
    fn cuts(&self, heard: &[u8]) -> Vec<f32> {
        let mut cuts = vec![f32::MIN; heard.len() + 1];
        for verb in &self.verbs {
            for (j, cost) in costs(verb, heard).into_iter().enumerate() {
                cuts[j] = cuts[j].max(likeness(cost, verb.len(), j));
            }
        }
        cuts
    }

    /// The phrase meant, from one or several writings of the same sound: the closest of them counts.
    /// `called`: the word came just before, alone; it isn't needed again.
    pub fn find<S: AsRef<str>>(&self, texts: &[S], called: bool) -> Said<T> {
        let rests: Vec<String> = texts.iter().filter_map(|t| self.after_word(t.as_ref(), called)).collect();
        if rests.is_empty() {
            return Said::NotForUs;
        }
        let mut best: Vec<(f32, &T)> = Vec::new();
        for rest in &rests {
            self.score(&sound(rest), |score, target| match best.iter_mut().find(|(_, t)| *t == target) {
                Some(known) => known.0 = known.0.max(score),
                None => best.push((score, target)),
            });
        }
        best.sort_by(|a, b| b.0.total_cmp(&a.0));
        match best.first() {
            Some((score, target)) => Said::Phrase((*target).clone(), *score, score - best.get(1).map_or(0.0, |b| b.0)),
            None => Said::Unknown,
        }
    }

    fn score<'a>(&'a self, heard: &[u8], mut keep: impl FnMut(f32, &'a T)) {
        if heard.len() < 3 {
            return;
        }
        for (known, target) in &self.commands {
            keep(alike(known, heard), target);
        }
        // A route: a verb at the beginning, a place after it. What the engine writes may cut the words
        // elsewhere (« verstone » for « vers Hurston »), so every cut close to the verb is tried.
        let cuts = self.cuts(heard);
        // Not much shorter than the best verb: else the end of the verb would pass for a place.
        let least = cuts.iter().fold(0.75f32, |m, v| m.max(v - VERB_END));
        for (j, verb) in cuts.into_iter().enumerate().filter(|(_, v)| *v >= least) {
            let place = &heard[j..];
            if place.len() < 2 {
                continue;
            }
            let all = self.places.len() as f32;
            for (i, (known, target)) in self.places.iter().enumerate() {
                // The list starts with the favorites and the main stops: they win over an outpost that sounds the same.
                let known_for = FAMOUS * (1.0 - i as f32 / all);
                keep(alike(known, place) - (1.0 - verb) * 0.3 + known_for, target);
            }
        }
    }

    /// The phrase after the word to say first; as it is when a key is held instead.
    fn after_word(&self, text: &str, called: bool) -> Option<String> {
        let text = super::voice::spoken(text);
        let words: Vec<&str> = text.split(' ').collect();
        let mut from = 0;
        if self.word.is_some() {
            // The word may be written in one or two (« au quai »), after a hesitation.
            match [(0, 1), (0, 2), (1, 2)].into_iter().filter(|(_, b)| *b < words.len()).find(|(a, b)| self.is_word(&words[*a..*b].join(" "))) {
                Some((_, end)) => from = end,
                None if called => {}
                None => return None,
            }
        }
        // Small words the engine hears in the pause: « OK, et coupe les moteurs ».
        while from + 2 < words.len() && matches!(words[from], "et" | "il" | "ils" | "elle" | "une" | "euh" | "alors") {
            from += 1;
        }
        Some(words[from..].join(" "))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn index(word: Option<&str>) -> Index<u8> {
        let list = |l: &[(&str, u8)]| l.iter().map(|(p, t)| ((*p).to_owned(), *t)).collect::<Vec<_>>();
        Index::new(
            word,
            &list(&[("sors le train", 1), ("rentre le train", 2), ("mets le casque", 3), ("coupe les moteurs", 4), ("coupe les boucliers", 5)]),
            &["lance la navigation vers".into(), "cap sur".into(), "route vers".into()],
            &list(&[("Lorville", 10), ("Hurston", 11), ("Area18", 12), ("New Babbage", 13), ("Everus Harbor", 14), ("Everus", 14)]),
        )
    }

    fn best(i: &Index<u8>, text: &str) -> Option<u8> {
        match i.find(&[text], false) {
            Said::Phrase(t, score, _) if score >= 0.6 => Some(t),
            _ => None,
        }
    }

    #[test]
    fn finds_what_was_meant() {
        let i = index(Some("OK"));
        // As the engine wrote them.
        for (text, want) in [
            ("Ok, sors le train.", 1), ("Ok rentre train.", 2), ("Ok, mais le casque.", 3), ("Ok et coupe les moteurs.", 4),
            ("Okay, coupe les boucliers.", 5), ("Ok, route vers leur ville.", 10), ("Ok, lance la navigation vers leur ville.", 10),
            ("Ok, il lance la navigation verstone.", 11), ("Ok, cap sur Area 18", 12), ("Ok, route vers New Babage.", 13), ("Au quai, route vers Evrus.", 14),
        ] {
            assert_eq!(best(&i, text), Some(want), "{text}");
        }
    }

    #[test]
    fn leaves_conversations_alone() {
        let i = index(Some("OK"));
        assert!(matches!(i.find(&["Sors le train"], false), Said::NotForUs));
        assert_eq!(best(&i, "Ok je te rejoins au hangar dans cinq minutes"), None);
        assert_eq!(best(&i, "Ok c'est bon pour moi on décolle"), None);
        assert!(i.is_word("Ok.") && i.is_word("Okay") && !i.is_word("Ok merci"));
        // « OK », a pause, then the command.
        assert!(matches!(i.find(&["sors le train"], true), Said::Phrase(1, ..)));
        assert_eq!(best(&index(None), "coupe les moteurs"), Some(4));
    }
}
