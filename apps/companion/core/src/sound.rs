//! The app's own short sounds: timer finished, party member dropped or back.
//!
//! They are synthesised here as a small WAV and played by Windows
//! (`PlaySound`), so no window has to be open for a sound to play.

use std::thread;

use crate::timers::Sound;

const RATE: u32 = 22_050;
const TONE_MS: u32 = 180;
const GAP_MS: u32 = 60;

/// What a sound is for.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Cue {
    Timer(Sound),
    Dropped,
    Back,
}

/// The tones of each cue, in hertz, played one after another.
pub fn tones(cue: Cue) -> &'static [u32] {
    match cue {
        Cue::Timer(Sound::Bell) => &[880],
        Cue::Timer(Sound::Double) => &[880, 660],
        Cue::Timer(Sound::Low) => &[330, 262],
        Cue::Dropped => &[660, 440],
        Cue::Back => &[440, 660],
    }
}

/// A mono 16-bit WAV file with the tones. `volume` is 0 to 100.
pub fn wav(tones: &[u32], volume: u8) -> Vec<u8> {
    let amplitude = f32::from(volume.min(100)) / 100.0 * 0.4 * f32::from(i16::MAX);
    let tone_len = RATE * TONE_MS / 1000;
    let gap_len = RATE * GAP_MS / 1000;
    let fade = RATE / 200; // 5 ms, so the tones do not click.
    let mut samples: Vec<i16> = Vec::new();
    for (index, &frequency) in tones.iter().enumerate() {
        if index > 0 {
            samples.extend(std::iter::repeat_n(0, gap_len as usize));
        }
        for n in 0..tone_len {
            let edge = n.min(tone_len - 1 - n);
            let envelope = (edge as f32 / fade as f32).min(1.0);
            let phase = 2.0 * std::f32::consts::PI * frequency as f32 * n as f32 / RATE as f32;
            samples.push((phase.sin() * amplitude * envelope) as i16);
        }
    }
    let data_len = (samples.len() * 2) as u32;
    let mut out = Vec::with_capacity(44 + data_len as usize);
    out.extend_from_slice(b"RIFF");
    out.extend_from_slice(&(36 + data_len).to_le_bytes());
    out.extend_from_slice(b"WAVEfmt ");
    out.extend_from_slice(&16u32.to_le_bytes());
    out.extend_from_slice(&1u16.to_le_bytes()); // PCM
    out.extend_from_slice(&1u16.to_le_bytes()); // mono
    out.extend_from_slice(&RATE.to_le_bytes());
    out.extend_from_slice(&(RATE * 2).to_le_bytes());
    out.extend_from_slice(&2u16.to_le_bytes());
    out.extend_from_slice(&16u16.to_le_bytes());
    out.extend_from_slice(b"data");
    out.extend_from_slice(&data_len.to_le_bytes());
    for sample in samples {
        out.extend_from_slice(&sample.to_le_bytes());
    }
    out
}

/// Plays a cue without blocking the caller. Does nothing at volume 0 or off
/// Windows.
pub fn play(cue: Cue, volume: u8) {
    if volume == 0 {
        return;
    }
    let bytes = wav(tones(cue), volume);
    thread::spawn(move || imp::play(&bytes));
}

#[cfg(windows)]
mod imp {
    use windows::core::PCWSTR;
    use windows::Win32::Media::Audio::{PlaySoundW, SND_MEMORY, SND_NODEFAULT, SND_SYNC};

    pub fn play(bytes: &[u8]) {
        // SAFETY: with SND_MEMORY the pointer is the WAV bytes, which live
        // until this synchronous call returns.
        unsafe {
            let _ = PlaySoundW(
                PCWSTR(bytes.as_ptr().cast()),
                None,
                SND_MEMORY | SND_SYNC | SND_NODEFAULT,
            );
        }
    }
}

#[cfg(not(windows))]
mod imp {
    pub fn play(_bytes: &[u8]) {}
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_wav_header_matches_the_samples() {
        let bytes = wav(&[440, 660], 80);
        assert_eq!(&bytes[..4], b"RIFF");
        assert_eq!(&bytes[8..16], b"WAVEfmt ");
        let data_len = u32::from_le_bytes(bytes[40..44].try_into().unwrap()) as usize;
        assert_eq!(bytes.len(), 44 + data_len);
        let riff_len = u32::from_le_bytes(bytes[4..8].try_into().unwrap()) as usize;
        assert_eq!(riff_len, bytes.len() - 8);
        // Two tones and one gap.
        let samples = data_len / 2;
        assert_eq!(samples as u32, 2 * RATE * TONE_MS / 1000 + RATE * GAP_MS / 1000);
    }

    #[test]
    fn volume_scales_the_loudest_sample_and_zero_is_silent() {
        let peak = |volume| {
            wav(&[440], volume)[44..]
                .chunks(2)
                .map(|pair| i16::from_le_bytes([pair[0], pair[1]]).unsigned_abs())
                .max()
                .unwrap()
        };
        assert_eq!(peak(0), 0);
        assert!(peak(100) > peak(50));
        assert!(peak(100) <= (0.4 * f32::from(i16::MAX)) as u16 + 1);
    }

    #[test]
    fn a_drop_goes_down_and_a_return_goes_up() {
        let drop = tones(Cue::Dropped);
        let back = tones(Cue::Back);
        assert!(drop[0] > drop[1]);
        assert!(back[0] < back[1]);
    }
}
