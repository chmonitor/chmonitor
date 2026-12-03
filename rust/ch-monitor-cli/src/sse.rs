//! Incremental decoder for the agent's SSE stream, shared by `chm agent` and
//! `chm chat`.
//!
//! Network chunks do not align with SSE lines or UTF-8 characters, so bytes are
//! buffered until a full line has arrived. A stream `error` event becomes an
//! `Err` so callers exit non-zero with the server's message.

use anyhow::{anyhow, Result};
use serde_json::Value;

#[derive(Default)]
pub struct SseDecoder {
    pending: Vec<u8>,
}

impl SseDecoder {
    /// Feed one network chunk; returns the text pieces of every line it completed.
    pub fn push(&mut self, chunk: &[u8]) -> Result<Vec<String>> {
        self.pending.extend_from_slice(chunk);
        let mut out = Vec::new();
        while let Some(end) = self.pending.iter().position(|b| *b == b'\n') {
            let line: Vec<u8> = self.pending.drain(..=end).collect();
            decode_line(&line, &mut out)?;
        }
        Ok(out)
    }

    /// Flush a final line that had no trailing newline.
    pub fn finish(&mut self) -> Result<Vec<String>> {
        let mut out = Vec::new();
        let line = std::mem::take(&mut self.pending);
        decode_line(&line, &mut out)?;
        Ok(out)
    }
}

fn decode_line(line: &[u8], out: &mut Vec<String>) -> Result<()> {
    let line = String::from_utf8_lossy(line);
    let Some(data) = line.trim_end_matches(['\r', '\n']).strip_prefix("data:") else {
        return Ok(());
    };
    let data = data.trim();
    if data.is_empty() || data == "[DONE]" {
        return Ok(());
    }
    match serde_json::from_str::<Value>(data) {
        Ok(v) => {
            if v.get("type").and_then(|t| t.as_str()) == Some("error") {
                let message = ["errorText", "error", "message"]
                    .iter()
                    .find_map(|k| v.get(*k).and_then(|m| m.as_str()))
                    .unwrap_or("agent stream reported an error");
                return Err(anyhow!("agent error: {message}"));
            }
            if let Some(delta) = extract_text_delta(&v) {
                out.push(delta);
            }
        }
        Err(_) => out.push(data.to_string()),
    }
    Ok(())
}

fn extract_text_delta(v: &Value) -> Option<String> {
    // A typed event only counts as answer text when it is `text-delta`; other
    // typed events (for example `reasoning-delta`) also carry a `delta`.
    let kind = v.get("type").and_then(|t| t.as_str());
    if matches!(kind, None | Some("text-delta")) {
        if let Some(s) = v.get("delta").and_then(|d| d.as_str()) {
            return Some(s.to_string());
        }
    }
    if let Some(s) = v
        .pointer("/choices/0/delta/content")
        .and_then(|d| d.as_str())
    {
        return Some(s.to_string());
    }
    if let Some(s) = v.get("text").and_then(|d| d.as_str()) {
        return Some(s.to_string());
    }
    if let Some(s) = v.pointer("/0/text").and_then(|d| d.as_str()) {
        return Some(s.to_string());
    }
    // AI SDK UI message stream: type=text-delta
    if v.get("type").and_then(|t| t.as_str()) == Some("text-delta") {
        if let Some(s) = v.get("textDelta").and_then(|d| d.as_str()) {
            return Some(s.to_string());
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    fn feed(chunks: &[&[u8]]) -> Result<String> {
        let mut dec = SseDecoder::default();
        let mut text = String::new();
        for chunk in chunks {
            text.extend(dec.push(chunk)?);
        }
        text.extend(dec.finish()?);
        Ok(text)
    }

    #[test]
    fn data_line_split_at_every_byte_offset_decodes_once() {
        let stream = "data: {\"type\":\"text-delta\",\"delta\":\"hé\"}\n\n".as_bytes();
        for cut in 0..=stream.len() {
            let text = feed(&[&stream[..cut], &stream[cut..]]).unwrap();
            assert_eq!(text, "hé", "split at byte {cut}");
        }
    }

    #[test]
    fn many_events_in_one_chunk_and_crlf() {
        let text = feed(&[
            b"data: {\"type\":\"text-delta\",\"delta\":\"a\"}\r\n\r\ndata: {\"delta\":\"b\"}\n",
            b"data: [DONE]\n",
        ])
        .unwrap();
        assert_eq!(text, "ab");
    }

    #[test]
    fn last_line_without_newline_is_flushed() {
        let text = feed(&[b"data: {\"delta\":\"x\"}"]).unwrap();
        assert_eq!(text, "x");
    }

    #[test]
    fn error_event_is_an_error_with_the_message() {
        let err =
            feed(&[b"data: {\"type\":\"error\",\"errorText\":\"quota exceeded\"}\n"]).unwrap_err();
        assert!(err.to_string().contains("quota exceeded"), "{err}");
    }

    #[test]
    fn typed_events_other_than_text_delta_are_not_answer_text() {
        let text = feed(&[
            b"data: {\"type\":\"reasoning-delta\",\"id\":\"r1\",\"delta\":\"thinking\"}\n",
            b"data: {\"type\":\"text-delta\",\"id\":\"t1\",\"delta\":\"answer\"}\n",
        ])
        .unwrap();
        assert_eq!(text, "answer");
    }

    #[test]
    fn non_json_data_passes_through() {
        assert_eq!(feed(&[b"data: plain words\n"]).unwrap(), "plain words");
    }
}
