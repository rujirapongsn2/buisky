//! External ASR (speech-to-text) client and LAN/Tailscale endpoint URL validation.
//! Supports OpenAI-compatible `POST /v1/audio/transcriptions` (e.g., local OpenThai 2.1 ASR)
//! and iApp OpenThai ASR multipart endpoints.

use crate::ears::wav;
use serde_json::Value;
use std::net::Ipv4Addr;
use std::time::{Duration, Instant};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AsrFormat {
    OpenAi,
    Iapp,
}

impl AsrFormat {
    pub fn parse(s: &str) -> Self {
        match s.trim().to_ascii_lowercase().as_str() {
            "iapp" => AsrFormat::Iapp,
            _ => AsrFormat::OpenAi,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            AsrFormat::OpenAi => "openai",
            AsrFormat::Iapp => "iapp",
        }
    }
}

/// Validates an API endpoint URL.
/// - `https://` is allowed for any non-empty host.
/// - `http://` is allowed only for loopback (`127.0.0.1`, `localhost`, `[::1]`),
///   private LAN IPv4 (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`),
///   Tailscale CGNAT (`100.64.0.0/10`), and local/Tailscale hostnames (`*.ts.net`, `*.local`).
pub fn validate_endpoint_url(raw: &str) -> Result<String, String> {
    let url = raw.trim();
    if url.is_empty() {
        return Err("Endpoint URL cannot be empty".into());
    }
    let (is_http, rest) = if let Some(r) = url.strip_prefix("https://") {
        (false, r)
    } else if let Some(r) = url.strip_prefix("http://") {
        (true, r)
    } else {
        return Err("The address must start with https:// (or http:// for localhost, LAN, or Tailscale)".into());
    };

    let authority = rest.split(['/', '?', '#']).next().unwrap_or("");
    // Strip optional userinfo@ if present
    let host_port = authority.rsplit('@').next().unwrap_or("");
    let host = if let Some(bracketed) = host_port.strip_prefix('[') {
        bracketed.split(']').next().unwrap_or("")
    } else {
        host_port.split(':').next().unwrap_or("")
    };
    let host_low = host.to_ascii_lowercase();
    if host_low.is_empty() {
        return Err("Endpoint URL is missing a host name".into());
    }

    if !is_http {
        return Ok(url.trim_end_matches('/').to_string());
    }

    if is_local_lan_or_tailscale(&host_low) {
        Ok(url.trim_end_matches('/').to_string())
    } else {
        Err("Plain http:// is only allowed for localhost, private LAN, or Tailscale hosts; use https:// for public servers".into())
    }
}

pub fn is_local_lan_or_tailscale(host: &str) -> bool {
    let h = host.trim().to_ascii_lowercase();
    if h == "localhost" || h == "::1" || h == "127.0.0.1" {
        return true;
    }
    if h.ends_with(".ts.net") || h.ends_with(".local") {
        // Must have a non-empty label before the suffix
        let prefix = h.strip_suffix(".ts.net").or_else(|| h.strip_suffix(".local")).unwrap_or("");
        return !prefix.is_empty() && !prefix.ends_with('.');
    }
    if let Ok(ip) = h.parse::<Ipv4Addr>() {
        let [a, b, _, _] = ip.octets();
        // Loopback 127.0.0.0/8
        if a == 127 {
            return true;
        }
        // RFC1918: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16
        if a == 10 || (a == 172 && (16..=31).contains(&b)) || (a == 192 && b == 168) {
            return true;
        }
        // Tailscale CGNAT: 100.64.0.0/10 (100.64.0.0 – 100.127.255.255)
        if a == 100 && (64..=127).contains(&b) {
            return true;
        }
    }
    false
}

/// Encodes mono f32 PCM samples (expected in [-1.0, 1.0]) into a standard 16-bit PCM WAV file.
pub fn wav_from_f32(samples: &[f32], sample_rate: u32) -> Vec<u8> {
    let data_bytes = (samples.len() * 2) as u32;
    let byte_rate = sample_rate.saturating_mul(2);
    let mut out = Vec::with_capacity(44 + data_bytes as usize);
    out.extend_from_slice(b"RIFF");
    out.extend_from_slice(&(36u32.saturating_add(data_bytes)).to_le_bytes());
    out.extend_from_slice(b"WAVEfmt ");
    out.extend_from_slice(&16u32.to_le_bytes());
    out.extend_from_slice(&1u16.to_le_bytes()); // PCM
    out.extend_from_slice(&1u16.to_le_bytes()); // mono
    out.extend_from_slice(&sample_rate.to_le_bytes());
    out.extend_from_slice(&byte_rate.to_le_bytes());
    out.extend_from_slice(&2u16.to_le_bytes()); // block align
    out.extend_from_slice(&16u16.to_le_bytes()); // bits per sample
    out.extend_from_slice(b"data");
    out.extend_from_slice(&data_bytes.to_le_bytes());
    for &s in samples {
        let clamped = s.clamp(-1.0, 1.0);
        let q = (clamped * 32767.0).round() as i16;
        out.extend_from_slice(&q.to_le_bytes());
    }
    out
}

/// Parses an ASR HTTP response body according to the configured format.
pub fn parse_response(format: AsrFormat, body: &str) -> Result<String, String> {
    let trimmed = body.trim();
    if trimmed.is_empty() {
        return Ok(String::new());
    }
    match format {
        AsrFormat::OpenAi => {
            if let Ok(v) = serde_json::from_str::<Value>(trimmed) {
                if let Some(t) = v.get("text").and_then(|t| t.as_str()) {
                    return Ok(t.trim().to_string());
                }
                if let Some(err) = v.get("error").and_then(|e| e.get("message").or(Some(e))) {
                    return Err(format!("ASR error: {}", err.to_string().chars().take(160).collect::<String>()));
                }
                return Err("ASR response JSON is missing a \"text\" field".into());
            }
            Ok(trimmed.to_string())
        }
        AsrFormat::Iapp => {
            let v: Value = serde_json::from_str(trimmed)
                .map_err(|e| format!("Invalid iApp ASR JSON response: {e}"))?;
            if let Some(arr) = v.get("output").and_then(|o| o.as_array()) {
                let parts: Vec<&str> = arr
                    .iter()
                    .filter_map(|item| item.get("text").and_then(|t| t.as_str()))
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .collect();
                return Ok(parts.join(" "));
            }
            if let Some(t) = v.get("text").and_then(|t| t.as_str()) {
                return Ok(t.trim().to_string());
            }
            if let Some(msg) = v.get("message").or_else(|| v.get("error")).and_then(|m| m.as_str()) {
                return Err(format!("iApp ASR error: {}", msg.chars().take(160).collect::<String>()));
            }
            Err("iApp ASR response JSON is missing \"output\"".into())
        }
    }
}

#[derive(Clone, Debug)]
pub struct AsrClient {
    pub format: AsrFormat,
    pub url: String,
    pub model: String,
    pub language: String,
    pub api_key: String,
}

impl AsrClient {
    pub fn new(format: AsrFormat, url: &str, model: &str, language: &str, api_key: &str) -> Result<Self, String> {
        let valid_url = validate_endpoint_url(url)?;
        Ok(AsrClient {
            format,
            url: valid_url,
            model: model.trim().into(),
            language: language.trim().into(),
            api_key: api_key.trim().into(),
        })
    }

    fn build_multipart(&self, wav_bytes: &[u8], boundary: &str) -> Vec<u8> {
        let mut body = Vec::with_capacity(wav_bytes.len() + 512);
        let push_field = |buf: &mut Vec<u8>, name: &str, val: &str| {
            buf.extend_from_slice(format!("--{boundary}\r\nContent-Disposition: form-data; name=\"{name}\"\r\n\r\n{val}\r\n").as_bytes());
        };
        body.extend_from_slice(
            format!("--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"audio.wav\"\r\nContent-Type: audio/wav\r\n\r\n")
                .as_bytes(),
        );
        body.extend_from_slice(wav_bytes);
        body.extend_from_slice(b"\r\n");

        match self.format {
            AsrFormat::OpenAi => {
                if !self.model.is_empty() {
                    push_field(&mut body, "model", &self.model);
                }
                if !self.language.is_empty() {
                    push_field(&mut body, "language", &self.language);
                }
            }
            AsrFormat::Iapp => {
                push_field(&mut body, "head", "accurate");
            }
        }
        body.extend_from_slice(format!("--{boundary}--\r\n").as_bytes());
        body
    }

    pub fn transcribe_wav(&self, wav_bytes: &[u8]) -> Result<String, String> {
        let boundary = "----BuiSkyAsrBoundary7MA4YWxkTrZu0gW";
        let payload = self.build_multipart(wav_bytes, boundary);
        let agent: ureq::Agent = ureq::Agent::config_builder()
            .timeout_connect(Some(Duration::from_secs(5)))
            .timeout_global(Some(Duration::from_secs(30)))
            .http_status_as_error(false)
            .build()
            .into();

        let mut req = agent
            .post(&self.url)
            .header("Content-Type", &format!("multipart/form-data; boundary={boundary}"));

        if !self.api_key.is_empty() {
            match self.format {
                AsrFormat::OpenAi => {
                    req = req.header("Authorization", &format!("Bearer {}", self.api_key));
                }
                AsrFormat::Iapp => {
                    req = req
                        .header("apikey", &self.api_key)
                        .header("Authorization", &format!("Bearer {}", self.api_key));
                }
            }
        }

        let mut resp = req.send(payload).map_err(|e| format!("Cannot reach ASR URL: {e}"))?;
        let status = resp.status().as_u16();
        let text = resp.body_mut().read_to_string().map_err(|e| format!("Failed reading ASR response: {e}"))?;

        if !(200..300).contains(&status) {
            let detail = serde_json::from_str::<Value>(&text)
                .ok()
                .and_then(|v| {
                    v["error"]["message"]
                        .as_str()
                        .or_else(|| v["detail"].as_str())
                        .or_else(|| v["message"].as_str())
                        .map(|s| s.chars().take(160).collect::<String>())
                })
                .unwrap_or_else(|| text.chars().take(160).collect());
            let label = match status {
                401 | 403 => "Invalid API key or unauthorized",
                404 => "ASR endpoint not found",
                422 => "ASR rejected the audio payload",
                429 => "ASR rate limit exceeded",
                _ => "ASR server error",
            };
            return Err(if detail.trim().is_empty() {
                format!("{status} {label}")
            } else {
                format!("{status} {label}: {}", detail.trim())
            });
        }

        parse_response(self.format, &text)
    }

    pub fn transcribe_i16(&self, samples: &[i16]) -> Result<String, String> {
        self.transcribe_wav(&wav(samples))
    }

    pub fn transcribe_f32(&self, samples: &[f32]) -> Result<String, String> {
        self.transcribe_wav(&wav_from_f32(samples, 16000))
    }

    /// Sends a 0.5 s silent 16 kHz WAV clip to verify the endpoint responds HTTP 200 with valid ASR output.
    pub fn test(&self) -> Result<(f64, String), String> {
        let start = Instant::now();
        let silent = vec![0i16; 8000];
        let text = self.transcribe_i16(&silent)?;
        let elapsed = start.elapsed().as_secs_f64();
        let summary = if text.is_empty() {
            format!("OK ({})", self.format.as_str())
        } else {
            format!("OK ({}, \"{}\")", self.format.as_str(), text.chars().take(32).collect::<String>())
        };
        Ok((elapsed, summary))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn url_validation_allows_https_and_private_lan_tailscale() {
        for ok in [
            "https://openrouter.ai/api/v1",
            "https://api.typesafe.ai",
            "http://127.0.0.1:8098/v1/audio/transcriptions",
            "http://localhost:8080/v1",
            "http://[::1]:8080/v1",
            "http://10.0.0.5:8000/v1",
            "http://172.16.0.1:8000/v1",
            "http://172.31.255.254:8000/v1",
            "http://192.168.1.50:8098/v1/audio/transcriptions",
            "http://100.64.0.1:8080/v1",
            "http://100.127.255.254:8080/v1",
            "http://mac-air.taile7d138.ts.net:8098/v1/audio/transcriptions",
            "http://mac-mini.local:8080/v1",
        ] {
            assert!(validate_endpoint_url(ok).is_ok(), "should allow {ok}");
        }
        for bad in [
            "",
            "ftp://127.0.0.1/v1",
            "http://example.com/v1",
            "http://127.0.0.1.example.com/v1",
            "http://172.15.0.1/v1",
            "http://172.32.0.1/v1",
            "http://100.63.0.1/v1",
            "http://100.128.0.1/v1",
            "http://.ts.net/v1",
            "http://ts.net/v1",
        ] {
            assert!(validate_endpoint_url(bad).is_err(), "should reject {bad}");
        }
    }

    #[test]
    fn wav_from_f32_writes_valid_header_and_samples() {
        let samples = [0.0f32, 0.5, -0.5, 1.5, -1.5];
        let bytes = wav_from_f32(&samples, 16000);
        assert_eq!(&bytes[0..4], b"RIFF");
        assert_eq!(&bytes[8..12], b"WAVE");
        assert_eq!(u32::from_le_bytes(bytes[24..28].try_into().unwrap()), 16000);
        assert_eq!(u16::from_le_bytes(bytes[22..24].try_into().unwrap()), 1);
        assert_eq!(u16::from_le_bytes(bytes[34..36].try_into().unwrap()), 16);
        assert_eq!(bytes.len(), 44 + samples.len() * 2);
        let s3 = i16::from_le_bytes(bytes[44 + 6..44 + 8].try_into().unwrap());
        let s4 = i16::from_le_bytes(bytes[44 + 8..44 + 10].try_into().unwrap());
        assert_eq!(s3, 32767);
        assert_eq!(s4, -32767);
    }

    #[test]
    fn parses_openai_and_iapp_responses() {
        assert_eq!(
            parse_response(AsrFormat::OpenAi, r#"{"text": "เปิดเครื่องคิดเลข"}"#).unwrap(),
            "เปิดเครื่องคิดเลข"
        );
        assert_eq!(
            parse_response(AsrFormat::OpenAi, "  สวัสดีครับ  ").unwrap(),
            "สวัสดีครับ"
        );
        assert_eq!(
            parse_response(
                AsrFormat::Iapp,
                r#"{"output": [{"text": "เปิด"}, {"text": "เบราว์เซอร์"}]}"#
            )
            .unwrap(),
            "เปิด เบราว์เซอร์"
        );
        assert!(parse_response(AsrFormat::Iapp, r#"{"error": "bad key"}"#).is_err());
    }
}
