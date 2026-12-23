//! The keyboard shortcuts the player changed in the game, read (never written) from the channel that
//! ran last: `user/client/0/Profiles/default/actionmaps.xml`. The game only lists what differs from
//! its defaults there. The web app shows them and offers those StarOS presses; the player decides.

use std::path::Path;

use serde::Serialize;

use crate::config::channel_folders;
use crate::nav::chord;

const FILE: &str = "user/client/0/Profiles/default/actionmaps.xml";

#[derive(Serialize, Debug, PartialEq)]
pub struct Bind {
    pub map: String,
    pub action: String,
    /// As the game writes it, without the device: "lalt+f5"; empty when the player removed the key.
    pub input: String,
    /// The same as StarOS writes it ("LALT+F5"), when it can press it.
    pub keys: Option<String>,
}

#[derive(Serialize, Debug, Default)]
pub struct GameKeys {
    pub channel: Option<String>,
    /// The file was found.
    pub found: bool,
    pub binds: Vec<Bind>,
    /// Shortcuts of a joystick or a gamepad, only counted.
    pub others: usize,
}

pub fn read(root: Option<&Path>) -> GameKeys {
    let Some((channel, dir)) = root.and_then(|r| channel_folders(r).into_iter().next()) else { return GameKeys::default() };
    let text = std::fs::read(dir.join(FILE)).ok();
    let (binds, others) = text.as_deref().map(|t| parse(&String::from_utf8_lossy(t))).unwrap_or_default();
    GameKeys { channel: Some(channel), found: text.is_some(), binds, others }
}

fn attribute(tag: &str, name: &str) -> Option<String> {
    let start = tag.find(&format!(" {name}=\""))? + name.len() + 3;
    let value = tag[start..].split('"').next()?;
    Some(value.replace("&quot;", "\"").replace("&apos;", "'").replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&"))
}

/// The keyboard's shortcuts, and how many belong to other devices.
fn parse(xml: &str) -> (Vec<Bind>, usize) {
    // The active profile comes first; saved ones may follow.
    let xml = xml.split("</ActionProfiles>").next().unwrap_or("");
    let (mut map, mut action) = (String::new(), String::new());
    let (mut binds, mut others) = (Vec::new(), 0);
    for tag in xml.split('<').skip(1) {
        let tag = tag.split('>').next().unwrap_or("").replace(['\n', '\r', '\t'], " ");
        if tag.starts_with("actionmap ") {
            map = attribute(&tag, "name").unwrap_or_default();
        } else if tag.starts_with("action ") {
            action = attribute(&tag, "name").unwrap_or_default();
        } else if tag.starts_with("rebind ") {
            let Some(input) = attribute(&tag, "input") else { continue };
            let Some((device, input)) = input.split_once('_') else { continue };
            // Keyboard and mouse are one device for the game.
            if !(device.starts_with("kb") || device.starts_with("mo")) {
                others += 1;
                continue;
            }
            let input = input.trim().to_owned();
            binds.push(Bind { map: map.clone(), action: action.clone(), keys: staros(&input), input });
        }
    }
    (binds, others)
}

/// The game's key names to StarOS's. None: nothing, the mouse, or a sign whose place depends on the
/// keyboard's layout.
fn staros(input: &str) -> Option<String> {
    let keys: Vec<String> = input.split('+').map(|key| {
        let key = key.trim().to_ascii_lowercase();
        Some(match key.as_str() {
            "np_multiply" => "*".into(),
            "np_add" => "NUMPLUS".into(),
            "np_subtract" => "NUM-".into(),
            "np_divide" => "NUM/".into(),
            "np_period" => "NUM.".into(),
            "np_enter" => "NUMENTER".into(),
            "insert" => "INS".into(),
            "delete" => "DEL".into(),
            "escape" => "ESC".into(),
            "lalt" | "ralt" | "lctrl" | "rctrl" | "lshift" | "rshift" | "space" | "tab" | "enter" | "backspace"
            | "pgup" | "pgdn" | "home" | "end" | "up" | "down" | "left" | "right" => key.to_ascii_uppercase(),
            _ => match key.strip_prefix("np_") {
                Some(n) if n.len() == 1 && n.as_bytes()[0].is_ascii_digit() => format!("NUM{n}"),
                Some(_) => return None,
                None if key.len() == 1 && key.as_bytes()[0].is_ascii_alphanumeric() => key.to_ascii_uppercase(),
                None if key.starts_with('f') && key[1..].parse::<u8>().is_ok_and(|n| (1..=12).contains(&n)) => key.to_ascii_uppercase(),
                None => return None,
            },
        })
    }).collect::<Option<_>>()?;
    let keys = keys.join("+");
    chord(&keys).map(|_| keys)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_players_keyboard_shortcuts() {
        let xml = r#"<ActionMaps>
 <ActionProfiles version="1" optionsVersion="2" rebindVersion="2" profileName="default">
  <options type="keyboard" instance="1" Product="Clavier"/>
  <actionmap name="spaceship_power">
   <action name="v_assignment_weapons_increase"><rebind input="kb1_lalt+f9"/></action>
   <action name="v_a"><rebind input="js1_button3"/></action>
   <action name="v_b"><rebind input="kb1_ "/></action>
  </actionmap>
  <actionmap name="seat_general">
   <action name="v_view_reset_saved">
    <rebind input="kb1_f4+np_multiply" multiTap="2"/>
   </action>
   <action name="v_c"><rebind input="kb1_mouse4"/></action>
   <action name="v_d"><rebind input="kb1_semicolon"/></action>
  </actionmap>
 </ActionProfiles>
 <ActionProfiles profileName="vieux"><actionmap name="x"><action name="y"><rebind input="kb1_a"/></action></actionmap></ActionProfiles>
</ActionMaps>"#;
        let (binds, others) = parse(xml);
        assert_eq!(others, 1);
        let seen: Vec<_> = binds.iter().map(|b| (b.map.as_str(), b.action.as_str(), b.input.as_str(), b.keys.as_deref())).collect();
        assert_eq!(seen, [
            ("spaceship_power", "v_assignment_weapons_increase", "lalt+f9", Some("LALT+F9")),
            ("spaceship_power", "v_b", "", None),
            ("seat_general", "v_view_reset_saved", "f4+np_multiply", Some("F4+*")),
            ("seat_general", "v_c", "mouse4", None),
            ("seat_general", "v_d", "semicolon", None),
        ]);
        assert!(parse("").0.is_empty() && parse("<rebind input=\"").0.is_empty());
    }
}
