//! What the person chose. Saved as a small file; keys go only into the system's keychain.
use serde::{Deserialize, Serialize};
use std::path::Path;
use buisky_brain::asr::{validate_endpoint_url, AsrClient, AsrFormat};
use buisky_brain::decide::JevDecider;
use buisky_brain::mind::{Mind, Provider, VENDORS};

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct Settings {
    /// false: local model on this computer; true: external provider (OpenRouter / OpenAI-compatible)
    pub provider: bool,
    /// files of the model; empty: the ones in the app's folder
    pub model: String,
    pub senses: String,
    pub engine: String,
    pub vendor: String,
    pub vendor_model: String,
    pub url: String,
    /// External Voice / ASR (e.g. local OpenThai 2.1 ASR or iApp ASR)
    pub asr_enabled: bool,
    /// "openai" (/v1/audio/transcriptions) | "iapp" (iApp OpenThai ASR)
    pub asr_format: String,
    pub asr_url: String,
    pub asr_model: String,
    pub asr_language: String,
    /// Optional Decision Model — Jev (TypeSafe /v1/systemone)
    pub jev_enabled: bool,
    pub jev_url: String,
    pub jev_model: String,
    /// ask before deleting, sending, buying or publishing
    pub careful: bool,
    /// language for safety confirmations ("th", "en", "ar", "tr", …); empty is Auto/English
    pub language: String,
    /// only show what would happen
    pub practice: bool,
    /// work beside the person: their mouse, keyboard and window in front are left alone
    pub background: bool,
    /// show BuiSky's own glass cursor where it acts (never your pointer)
    #[serde(default = "yes")]
    pub agent_cursor: bool,
    #[serde(default = "yes")]
    pub agent_cursor_ghost: bool,
    /// answer questions from the web; only the words of the question leave the computer
    pub web: bool,
    pub sounds: bool,
    /// listen as soon as the popup opens
    pub listen: bool,
    /// a phone that has scanned the code can send commands
    pub phone: bool,
    /// which display the phone is shown, by its place and size ("1920,0,2560,1440"); empty: the main one
    pub display: String,
    /// one-time migration done: the default display is the MAIN one.
    /// After this, a display the person picks is remembered as picked.
    #[serde(default)]
    pub display_main_migrated: bool,
    pub key: String,
    /// check for app/model/voice updates by itself and alert; installing
    /// always waits until the person taps or says Update
    pub update_auto: bool,
    /// "hourly" | "daily" | "weekly" | "manual"
    pub update_interval: String,
    /// "stable" | "beta"
    pub update_channel: String,
}
fn yes() -> bool { true }
impl Default for Settings {
    fn default() -> Self {
        let v = VENDORS.iter().find(|v| v.id == "openrouter").unwrap_or(&VENDORS[0]);
        Settings {
            provider: false,
            model: String::new(),
            senses: String::new(),
            engine: String::new(),
            vendor: v.id.into(),
            vendor_model: v.model.into(),
            url: v.url.into(),
            asr_enabled: false,
            asr_format: "openai".into(),
            asr_url: "http://127.0.0.1:8098/v1/audio/transcriptions".into(),
            asr_model: String::new(),
            asr_language: "th".into(),
            jev_enabled: false,
            jev_url: "https://api.typesafe.ai".into(),
            jev_model: "jev-latest".into(),
            careful: true,
            language: String::new(),
            practice: false,
            background: false,
            agent_cursor: true,
            agent_cursor_ghost: true,
            web: false,
            sounds: true,
            listen: true,
            phone: false,
            display: String::new(),
            display_main_migrated: false,
            key: if cfg!(target_os = "macos") { "Alt+Space" } else { "Ctrl+Alt+Space" }.into(),
            update_auto: false,
            update_interval: "daily".into(),
            update_channel: "stable".into(),
        }
    }
}
impl Settings {
    pub fn load(file: &Path) -> Self {
        let mut s: Self = std::fs::read_to_string(file).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default();
        // BuiSky never checks for or installs upstream updates, whatever an older settings file says
        s.update_auto = false;
        s
    }
    pub fn save(&self, file: &Path) -> Result<(), String> {
        let mut kept = self.clone();
        kept.update_auto = false; // updates stay off in the saved file too
        let t = serde_json::to_string_pretty(&kept).map_err(|e| e.to_string())?;
        if let Some(d) = file.parent() {
            std::fs::create_dir_all(d).map_err(|e| e.to_string())?;
        }
        // write beside it first, so that a crash never leaves half a file
        let new = file.with_extension("new");
        std::fs::write(&new, t).and_then(|_| std::fs::rename(&new, file)).map_err(|e| format!("The settings could not be saved: {e}"))
    }
    /// The chosen provider, if one is chosen and complete.
    pub fn mind(&self) -> Result<Mind, String> {
        let v = VENDORS.iter().find(|v| v.id == self.vendor).ok_or("Choose a provider in the settings")?;
        let key = load_key(&self.vendor);
        if v.needs_key && key.is_empty() {
            return Err(format!("{} needs an API key. Add it in Settings", v.name));
        }
        let url = validate_endpoint_url(&self.url)?;
        let jev = self.jev_decider();
        Ok(Mind::Provider(Provider::new(&url, &key, &self.vendor_model).with_jev(jev)))
    }
    /// Configured external ASR client, if enabled.
    pub fn asr_client(&self) -> Result<Option<AsrClient>, String> {
        if !self.asr_enabled {
            return Ok(None);
        }
        let key = load_key(ASR);
        AsrClient::new(
            AsrFormat::parse(&self.asr_format),
            &self.asr_url,
            &self.asr_model,
            &self.asr_language,
            &key,
        )
        .map(Some)
    }
    /// Configured Jev decider, if enabled.
    pub fn jev_decider(&self) -> Option<JevDecider> {
        if !self.jev_enabled {
            return None;
        }
        Some(JevDecider::configured(true, &self.jev_url, &self.jev_model, &load_key(JEV)))
    }
}

/// The name that the key for web search is kept under.
pub const SEARCH: &str = "brave-search";
/// The secret that phones have scanned.
pub const PHONE: &str = "phone";
/// Optional API key for external ASR.
pub const ASR: &str = "asr";
/// API key for Jev decision model.
pub const JEV: &str = "jev";

fn allowed_key_name(vendor: &str) -> bool {
    [SEARCH, PHONE, ASR, JEV].contains(&vendor) || VENDORS.iter().any(|v| v.id == vendor)
}
fn entry_service(service: &str, vendor: &str) -> Result<keyring::Entry, String> {
    if !allowed_key_name(vendor) {
        return Err("Unknown provider".into());
    }
    keyring::Entry::new(service, vendor).map_err(|e| format!("The keychain is not reachable: {e}"))
}
pub fn load_key(vendor: &str) -> String {
    entry_service("BuiSky", vendor)
        .ok()
        .and_then(|e| e.get_password().ok())
        .filter(|k| !k.is_empty())
        .or_else(|| {
            entry_service("Swooplet", vendor)
                .ok()
                .and_then(|e| e.get_password().ok())
        })
        .unwrap_or_default()
}
/// An empty key removes the saved one.
pub fn save_key(vendor: &str, key: &str) -> Result<(), String> {
    let e = entry_service("BuiSky", vendor)?;
    if key.trim().is_empty() {
        return match e.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(format!("The key could not be removed: {e}")),
        };
    }
    e.set_password(key.trim()).map_err(|e| format!("The key could not be saved: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn saves_and_loads() {
        let f = std::env::temp_dir().join(format!("buisky-test-{}/settings.json", std::process::id()));
        let s = Settings { practice: true, vendor: "ollama".into(), asr_enabled: true, jev_enabled: true, ..Default::default() };
        s.save(&f).unwrap();
        assert_eq!(Settings::load(&f), s);
        std::fs::write(&f, "{\"careful\": false}").unwrap();
        assert_eq!(Settings::load(&f), Settings { careful: false, ..Default::default() }, "old files keep working");
        std::fs::remove_dir_all(f.parent().unwrap()).unwrap();
    }
    #[test]
    fn keys_only_travel_safely() {
        let s = |url: &str| Settings { vendor: "openai-compatible".into(), url: url.into(), ..Default::default() }.mind().is_ok();
        assert!(s("http://127.0.0.1:8080/v1") && s("http://localhost/v1") && s("https://example.com/v1"));
        assert!(s("http://192.168.1.10:8000/v1") && s("http://10.0.0.5:8000/v1") && s("http://100.64.0.5:8000/v1"));
        assert!(s("http://mac-air.taile7d138.ts.net:8000/v1") && s("http://mac-air.local:8000/v1"));
        assert!(!s("http://example.com/v1") && !s("http://127.0.0.1.example.com/v1") && !s("ftp://x"));
    }
}
