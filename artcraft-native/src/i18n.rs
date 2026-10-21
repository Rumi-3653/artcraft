//! Traditional Chinese (Taiwan) for the interface. `tr("Generate")` looks the English text up in
//! `i18n/zh-TW.json` and falls back to the English; `trf("{0} credits", &[&n])` does the same for
//! text with values in it. Chinese is the default; Settings switches to English, and
//! `ARTCRAFT_LANG=en` forces English at launch.
//!
//! Only what people read is translated: model, provider and brand names, log messages, wire values,
//! ids and prompts stay as they are.

use std::collections::HashMap;
use std::fmt::{Display, Write};
use std::sync::OnceLock;
use std::sync::atomic::{AtomicBool, Ordering};

use serde::{Deserialize, Serialize};

/// The dictionary: English text, verbatim (case and punctuation included) → Traditional Chinese.
const ZH_TW_JSON: &str = include_str!("i18n/zh-TW.json");
/// `en` forces English and `zh-TW` (or `zh`) Chinese, whatever Settings says.
const LANG_ENV: &str = "ARTCRAFT_LANG";

/// Whether the interface is in Chinese. Tests run in English: their labels are the English text.
static CHINESE: AtomicBool = AtomicBool::new(!cfg!(test));
static ZH_TW: OnceLock<HashMap<String, String>> = OnceLock::new();

/// The interface language (saved with the other preferences).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub enum Language {
  #[default]
  #[serde(rename = "zh-TW")]
  ZhTw,
  #[serde(rename = "en")]
  En,
}

impl Language {
  /// The language's own name, for the switch in Settings.
  pub fn native_name(self) -> &'static str {
    match self {
      Language::ZhTw => "繁體中文",
      Language::En => "English",
    }
  }

  /// The language `ARTCRAFT_LANG` forces, if any.
  pub fn from_env() -> Option<Self> {
    std::env::var(LANG_ENV).ok().and_then(|tag| Self::from_tag(&tag))
  }

  /// `en`, `en-US`, … → English; `zh`, `zh-TW`, … → Chinese.
  fn from_tag(tag: &str) -> Option<Self> {
    let tag = tag.trim().to_ascii_lowercase();
    let primary = tag.split(['-', '_']).next().unwrap_or_default();
    match primary {
      "en" => Some(Language::En),
      "zh" => Some(Language::ZhTw),
      _ => None,
    }
  }
}

/// Switches the interface language; the next frame draws in it.
pub fn set_language(language: Language) {
  CHINESE.store(language == Language::ZhTw, Ordering::Relaxed);
}

/// The language the interface is drawn in.
pub fn language() -> Language {
  if CHINESE.load(Ordering::Relaxed) { Language::ZhTw } else { Language::En }
}

/// `text` in the interface language: its translation, else `text` itself.
pub fn tr(text: &str) -> &str {
  if !CHINESE.load(Ordering::Relaxed) {
    return text;
  }
  lookup(dictionary(), text)
}

/// [`tr`] for text with values in it: `template` is translated, then each `{n}` becomes `args[n]`.
pub fn trf(template: &str, args: &[&dyn Display]) -> String {
  fill(tr(template), args)
}

/// What goes between the items of a list: `, ` in English, `、` in Chinese.
pub fn list_separator() -> &'static str {
  match language() {
    Language::ZhTw => "\u{3001}",
    Language::En => ", ",
  }
}

fn dictionary() -> &'static HashMap<String, String> {
  ZH_TW.get_or_init(|| match serde_json::from_str(ZH_TW_JSON) {
    Ok(map) => map,
    Err(err) => {
      log::error!("The zh-TW dictionary doesn't parse, so the interface stays in English: {err}");
      HashMap::new()
    },
  })
}

fn lookup<'a>(dictionary: &'a HashMap<String, String>, text: &'a str) -> &'a str {
  dictionary.get(text).map_or(text, String::as_str)
}

/// `template` with each `{n}` replaced by `args[n]`. Other braces (and indices past the end) are
/// left as they are.
fn fill(template: &str, args: &[&dyn Display]) -> String {
  let mut out = String::with_capacity(template.len() + 16);
  let mut rest = template;
  while let Some(open) = rest.find('{') {
    out.push_str(&rest[..open]);
    let tail = &rest[open..];
    match placeholder(tail).and_then(|(index, len)| args.get(index).map(|arg| (arg, len))) {
      Some((arg, len)) => {
        let _ = write!(out, "{arg}");
        rest = &tail[len..];
      },
      None => {
        out.push('{');
        rest = &tail[1..];
      },
    }
  }
  out.push_str(rest);
  out
}

/// The index and length of the `{n}` at the start of `text`.
fn placeholder(text: &str) -> Option<(usize, usize)> {
  let close = text.find('}')?;
  let digits = &text[1..close];
  if digits.is_empty() || !digits.bytes().all(|b| b.is_ascii_digit()) {
    return None;
  }
  Some((digits.parse().ok()?, close + 1))
}

#[cfg(test)]
mod tests {
  use super::*;

  mod zh_tw_json {
    use super::*;

    #[test]
    fn parses() {
      assert!(!parsed().is_empty());
    }

    #[test]
    fn every_entry_is_translated() {
      for (english, chinese) in parsed() {
        assert!(!chinese.trim().is_empty(), "{english:?} has no translation");
        assert!(!chinese.is_ascii(), "{english:?} is still English: {chinese:?}");
      }
    }

    #[test]
    fn placeholders_match() {
      for (english, chinese) in parsed() {
        assert_eq!(placeholders(&english), placeholders(&chinese), "the {{n}} in {english:?} and {chinese:?} differ");
      }
    }
  }

  mod text {
    use super::*;

    #[test]
    fn falls_back_to_the_english() {
      let dictionary = HashMap::from([("Generate".to_owned(), "生成".to_owned())]);
      assert_eq!(lookup(&dictionary, "Generate"), "生成");
      assert_eq!(lookup(&dictionary, "Nano Banana Pro"), "Nano Banana Pro");
    }

    #[test]
    fn fills_placeholders() {
      assert_eq!(fill("{0} 點", &[&15]), "15 點");
      assert_eq!(fill("{1}／{0}", &[&"a", &"b"]), "b／a");
      assert_eq!(fill("{0} and {0}", &[&1]), "1 and 1");
      assert_eq!(fill("{x} {} {9}", &[&1]), "{x} {} {9}");
      assert_eq!(fill("no braces", &[]), "no braces");
    }

    #[test]
    fn reads_language_tags() {
      assert_eq!(Language::from_tag("en"), Some(Language::En));
      assert_eq!(Language::from_tag(" EN-us "), Some(Language::En));
      assert_eq!(Language::from_tag("zh-TW"), Some(Language::ZhTw));
      assert_eq!(Language::from_tag("fr"), None);
    }
  }

  fn parsed() -> HashMap<String, String> {
    serde_json::from_str(ZH_TW_JSON).expect("zh-TW.json parses as a string map")
  }

  /// The `{n}` indices in `text`, sorted.
  fn placeholders(text: &str) -> Vec<usize> {
    let mut found: Vec<usize> = text.match_indices('{').filter_map(|(i, _)| placeholder(&text[i..]).map(|(n, _)| n)).collect();
    found.sort_unstable();
    found
  }
}
