"""Power To Tech Studio Audio Mastering Engine (EMP-011 Fares).

Produces a 48kHz Stereo broadcast-mastered WAV combining:
1. Normalized, presence-EQ'd Egyptian Arabic voiceover (from 24kHz Gemini TTS WAV).
2. Original 118 BPM modern luxury tech commercial instrumental bed (Dm9 -> Bbmaj7 -> Fmaj7 -> C6)
   with quiet tension in Scene 1 and full inspiring groove drop right on Scene 2 transformation.
3. Synced commercial SFX: glassy iOS notification pops, stereo whip-pan whooshes,
   UI order-confirmed chime, and cinematic riser + sub-bass logo impact.
4. Smooth Premiere/Audition-style RMS auto-ducking + soft-knee limiter (-1 dBFS).
"""
from __future__ import annotations

import json
import math
import wave
from pathlib import Path
from typing import Any

import numpy as np
from scipy import signal

SR = 48000
BASE = Path("/Users/mac/Desktop/flamingo_beta2_mobile_fresh/power_to_tech/video_studio")


def load_wav_mono(path: Path) -> tuple[np.ndarray, int]:
    with wave.open(str(path), "rb") as wf:
        ch = wf.getnchannels()
        sr = wf.getframerate()
        sw = wf.getsampwidth()
        raw = wf.readframes(wf.getnframes())
    dtype = np.int16 if sw == 2 else np.int32
    data = np.frombuffer(raw, dtype=dtype).astype(np.float64) / float(2 ** (8 * sw - 1))
    if ch > 1:
        data = data.reshape(-1, ch).mean(axis=1)
    return data, sr


def save_wav_stereo(path: Path, stereo: np.ndarray, sr: int = SR) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    clipped = np.clip(stereo, -0.96, 0.96)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def butter_filter(x: np.ndarray, cutoff: float | tuple[float, float], btype: str, order: int = 2) -> np.ndarray:
    nyq = 0.5 * SR
    if isinstance(cutoff, tuple):
        wn = [max(0.001, min(0.99, c / nyq)) for c in cutoff]
    else:
        wn = max(0.001, min(0.99, cutoff / nyq))
    sos = signal.butter(order, wn, btype=btype, output="sos")
    return signal.sosfilt(sos, x)


def master_voiceover(vo_raw: np.ndarray, src_sr: int, total_samples: int, offset_sec: float = 0.45) -> np.ndarray:
    # Polyphase resample 24kHz -> 48kHz
    vo = signal.resample_poly(vo_raw, SR, src_sr) if src_sr != SR else vo_raw.copy()
    # High-pass remove low rumble (<85Hz)
    vo = butter_filter(vo, 85.0, "high", order=2)
    # Gentle commercial vocal clarity boost (~3.2kHz presence shelf)
    presence = butter_filter(vo, (2200.0, 5200.0), "band", order=2)
    vo = vo + 0.24 * presence
    # Gentle soft-knee vocal compression for broadcast punch
    rms = np.sqrt(np.mean(vo ** 2) + 1e-12)
    vo = vo * (0.20 / rms)
    vo = np.tanh(vo * 1.15) / 1.15
    # Place into full timeline buffer
    out = np.zeros(total_samples, dtype=np.float64)
    start = int(offset_sec * SR)
    end = min(total_samples, start + len(vo))
    out[start:end] = vo[: end - start]
    return out


def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def synthesize_commercial_bed(total_sec: float, drop_sec: float, reveal_sec: float) -> np.ndarray:
    """Synthesize a lush 118 BPM modern Apple/Stripe-style commercial instrumental bed."""
    n = int(total_sec * SR)
    t = np.arange(n, dtype=np.float64) / SR
    bpm = 118.0
    beat_sec = 60.0 / bpm
    bar_sec = beat_sec * 4.0

    # Progression: Dm9 -> Bbmaj7 -> Fmaj7 -> C6 (2 bars each or 1 bar each = 4-bar loop)
    chords = [
        [50, 57, 60, 64, 69],  # Dm9
        [46, 53, 57, 62, 65],  # Bbmaj7
        [53, 60, 64, 69, 72],  # Fmaj7
        [48, 55, 60, 64, 69],  # C6
    ]
    bass_notes = [38, 34, 41, 36]  # D2, Bb1, F2, C2

    pad_l = np.zeros(n, dtype=np.float64)
    pad_r = np.zeros(n, dtype=np.float64)
    pluck_l = np.zeros(n, dtype=np.float64)
    pluck_r = np.zeros(n, dtype=np.float64)
    bass = np.zeros(n, dtype=np.float64)
    drums = np.zeros(n, dtype=np.float64)

    num_bars = int(math.ceil(total_sec / bar_sec))
    rng = np.random.default_rng(42)

    for b in range(num_bars):
        c_idx = b % len(chords)
        b_start_t = b * bar_sec
        s0 = int(b_start_t * SR)
        s1 = min(n, int((b + 1) * bar_sec * SR))
        if s0 >= n:
            break
        ln = s1 - s0
        lt = np.arange(ln, dtype=np.float64) / SR

        # Smooth crossfade envelope per bar
        env = np.ones(ln)
        fade = min(int(0.08 * SR), ln // 4)
        env[:fade] = np.linspace(0, 1, fade)
        env[-fade:] = np.linspace(1, 0, fade)

        # Warm detuned stereo pad (sine + soft triangle harmonics)
        for idx, note in enumerate(chords[c_idx]):
            f = midi_to_hz(note)
            detune = 1.0 + (0.0028 if idx % 2 == 0 else -0.0025)
            w_l = np.sin(2 * np.pi * f * lt) + 0.25 * np.sin(4 * np.pi * f * lt)
            w_r = np.sin(2 * np.pi * (f * detune) * lt + 0.4) + 0.25 * np.sin(4 * np.pi * (f * detune) * lt + 0.2)
            pad_l[s0:s1] += w_l * env * 0.052
            pad_r[s0:s1] += w_r * env * 0.052

        # Warm sub-bass pulse
        fb = midi_to_hz(bass_notes[c_idx])
        bass_sig = (np.sin(2 * np.pi * fb * lt) + 0.22 * np.sin(4 * np.pi * fb * lt)) * env
        bass[s0:s1] += bass_sig * 0.16

        # Syncopated muted pluck arpeggio (gentle tech groove)
        arp_pattern = [0, 2, 3, 1, 4, 2, 3, 1]
        step_sec = beat_sec / 2.0
        for st in range(8):
            st_t = b_start_t + st * step_sec
            if st_t >= total_sec:
                break
            p0 = int(st_t * SR)
            p_len = min(n - p0, int(0.32 * SR))
            if p_len <= 0:
                continue
            pt = np.arange(p_len, dtype=np.float64) / SR
            note = chords[c_idx][arp_pattern[st] % len(chords[c_idx])] + 12
            fp = midi_to_hz(note)
            p_env = np.exp(-pt * 11.0) * (1.0 - np.exp(-pt * 220.0))
            tone = (np.sin(2 * np.pi * fp * pt) + 0.35 * np.sin(4 * np.pi * fp * pt) * np.exp(-pt * 18.0)) * p_env
            gain = 0.045 if st_t < drop_sec else 0.085
            pan = 0.38 if st % 2 == 0 else 0.62
            pluck_l[p0 : p0 + p_len] += tone * gain * (1.0 - pan) * 1.4
            pluck_r[p0 : p0 + p_len] += tone * gain * pan * 1.4

        # Modern minimal percussion enters cleanly at Scene 2 Transformation (drop_sec)
        for beat in range(4):
            bt_t = b_start_t + beat * beat_sec
            if bt_t < drop_sec - 0.05 or bt_t >= total_sec - 1.2:
                continue
            k0 = int(bt_t * SR)
            # Soft tight modern pop-tech kick on beats 0 and 2
            if beat in (0, 2):
                k_len = min(n - k0, int(0.16 * SR))
                kt = np.arange(k_len, dtype=np.float64) / SR
                f_sweep = 46.0 + 78.0 * np.exp(-kt * 32.0)
                phase = 2 * np.pi * np.cumsum(f_sweep) / SR
                kick = np.sin(phase) * np.exp(-kt * 16.0) * 0.24
                drums[k0 : k0 + k_len] += kick
            # Subtle warm snap/rim on beats 1 and 3
            if beat in (1, 3):
                r_len = min(n - k0, int(0.07 * SR))
                rt = np.arange(r_len, dtype=np.float64) / SR
                noise = rng.standard_normal(r_len)
                snap = butter_filter(noise, (1200.0, 4800.0), "band", order=2) * np.exp(-rt * 52.0) * 0.14
                drums[k0 : k0 + r_len] += snap
            # Soft brushed 8th-note hi-hat
            for sub in (0.0, 0.5):
                ht_t = bt_t + sub * beat_sec
                h0 = int(ht_t * SR)
                h_len = min(n - h0, int(0.045 * SR))
                if h_len > 10:
                    ht = np.arange(h_len, dtype=np.float64) / SR
                    hn = butter_filter(rng.standard_normal(h_len), 7500.0, "high", order=2)
                    drums[h0 : h0 + h_len] += hn * np.exp(-ht * 70.0) * (0.045 if sub == 0.5 else 0.025)

    # Filter pad warmly + gentle energy swell after drop_sec & reveal_sec
    pad_l = butter_filter(pad_l, 1250.0, "low", order=2)
    pad_r = butter_filter(pad_r, 1250.0, "low", order=2)
    bass = butter_filter(bass, 220.0, "low", order=2)

    # Subtle sidechain pulse on pad/bass once beat enters
    beat_phase = ((t % beat_sec) / beat_sec)
    sc = np.where(t >= drop_sec, 0.78 + 0.22 * np.minimum(1.0, beat_phase * 3.0), 1.0)
    # Smooth intro fade-in & commercial outro fade-out
    master_env = np.ones(n)
    fi = int(0.6 * SR)
    fo = int(2.2 * SR)
    master_env[:fi] = np.linspace(0.0, 1.0, fi)
    master_env[-fo:] = np.linspace(1.0, 0.0, fo)

    # Stereo ping-pong echo on pluck
    d1 = int(beat_sec * 0.75 * SR)
    pluck_l[d1:] += pluck_r[:-d1] * 0.30
    pluck_r[d1:] += pluck_l[:-d1] * 0.26

    # Lift energy slightly on brand reveal
    lift = np.where(t >= reveal_sec, 1.15, np.where(t >= drop_sec, 1.0, 0.72))

    mix_l = (pad_l * sc + pluck_l + bass * sc + drums) * master_env * lift
    mix_r = (pad_r * sc + pluck_r + bass * sc + drums) * master_env * lift
    return np.stack([mix_l, mix_r], axis=1)


def add_sfx(stereo: np.ndarray, cues: dict[str, Any]) -> np.ndarray:
    """Layer studio-grade After Effects SFX onto exact animation cues."""
    out = stereo.copy()
    n = len(out)
    rng = np.random.default_rng(108)

    # 1. Glassy iOS-style notification pops (Scene 1 bubbles)
    for idx, t_sec in enumerate(cues.get("pop_times", [])):
        s0 = int(t_sec * SR)
        ln = min(n - s0, int(0.14 * SR))
        if ln <= 20 or s0 < 0:
            continue
        pt = np.arange(ln, dtype=np.float64) / SR
        base_f = 740.0 + idx * 75.0
        freq_sweep = base_f * (1.0 + 0.18 * np.exp(-pt * 45.0))
        ph = 2 * np.pi * np.cumsum(freq_sweep) / SR
        pop = (np.sin(ph) + 0.25 * np.sin(2.0 * ph)) * np.exp(-pt * 34.0) * (1.0 - np.exp(-pt * 450.0)) * 0.20
        pan = 0.35 if idx % 2 == 0 else 0.65
        out[s0 : s0 + ln, 0] += pop * (1.0 - pan) * 1.4
        out[s0 : s0 + ln, 1] += pop * pan * 1.4

    # 2. Stereo whip-pan whooshes on scene cuts
    for t_sec in cues.get("whoosh_times", []):
        s0 = max(0, int((t_sec - 0.18) * SR))
        ln = min(n - s0, int(0.38 * SR))
        if ln <= 40:
            continue
        wt = np.arange(ln, dtype=np.float64) / SR
        w_env = np.sin(np.pi * wt / (ln / SR)) ** 2
        raw = rng.standard_normal(ln)
        whoosh = butter_filter(raw, (260.0, 2100.0), "band", order=2) * w_env * 0.28
        pan_l = np.linspace(0.9, 0.25, ln)
        pan_r = np.linspace(0.25, 0.9, ln)
        out[s0 : s0 + ln, 0] += whoosh * pan_l
        out[s0 : s0 + ln, 1] += whoosh * pan_r

    # 3. Sparkling UI Order-Confirmed Chime (Scene 3C)
    chime_t = cues.get("chime_time")
    if chime_t is not None:
        for step, (dt, freq) in enumerate([(0.0, 880.0), (0.09, 1318.5)]):
            s0 = int((chime_t + dt) * SR)
            ln = min(n - s0, int(0.35 * SR))
            if ln > 20 and s0 >= 0:
                ct = np.arange(ln, dtype=np.float64) / SR
                tone = (np.sin(2 * np.pi * freq * ct) + 0.2 * np.sin(4 * np.pi * freq * ct)) * np.exp(-ct * 11.0) * (1.0 - np.exp(-ct * 350.0)) * 0.17
                out[s0 : s0 + ln, 0] += tone
                out[s0 : s0 + ln, 1] += tone

    # 4. Cinematic Riser + Warm Sub-Bass Impact on Power To Tech Brand Reveal (Scene 4)
    imp_t = cues.get("impact_time")
    if imp_t is not None:
        # 0.9s riser leading into impact
        r0 = max(0, int((imp_t - 0.9) * SR))
        r_ln = min(n - r0, int(0.9 * SR))
        if r_ln > 40:
            rt = np.arange(r_ln, dtype=np.float64) / SR
            riser = butter_filter(rng.standard_normal(r_ln), (350.0, 3200.0), "band", order=2) * ((rt / 0.9) ** 2.4) * 0.18
            out[r0 : r0 + r_ln, 0] += riser
            out[r0 : r0 + r_ln, 1] += riser
        # Warm sub-bass impact boom
        b0 = int(imp_t * SR)
        b_ln = min(n - b0, int(0.85 * SR))
        if b_ln > 40 and b0 >= 0:
            bt = np.arange(b_ln, dtype=np.float64) / SR
            f_imp = 44.0 + 58.0 * np.exp(-bt * 12.0)
            ph = 2 * np.pi * np.cumsum(f_imp) / SR
            boom = np.sin(ph) * np.exp(-bt * 4.5) * 0.34
            out[b0 : b0 + b_ln, 0] += boom
            out[b0 : b0 + b_ln, 1] += boom

    return out


def mix_voice_and_music(vo_mono: np.ndarray, bed_stereo: np.ndarray) -> np.ndarray:
    """Broadcast Auto-Ducking: ducks music smoothly by ~10dB whenever narrator speaks."""
    abs_vo = np.abs(vo_mono)
    # Smooth RMS envelope via low-pass at 4Hz (~250ms glide)
    env = butter_filter(abs_vo, 3.8, "low", order=2)
    env = np.clip(env * 14.0, 0.0, 1.0)
    # Music level: 0.72 during pauses/intro/outro, 0.24 under active narration
    duck_gain = 0.72 - 0.48 * env
    mixed = np.zeros_like(bed_stereo)
    mixed[:, 0] = vo_mono * 0.95 + bed_stereo[:, 0] * duck_gain
    mixed[:, 1] = vo_mono * 0.95 + bed_stereo[:, 1] * duck_gain
    # Soft broadcast peak limiter
    mixed = np.tanh(mixed * 1.05) / 1.05
    return mixed


def build_variant_audio(name: str, src_wav: Path, out_wav: Path, cues: dict[str, Any]) -> dict[str, Any]:
    vo_raw, src_sr = load_wav_mono(src_wav)
    vo_dur = len(vo_raw) / src_sr
    total_sec = max(30.0, min(34.5, vo_dur + 3.6))
    total_samples = int(total_sec * SR)

    vo_aligned = master_voiceover(vo_raw, src_sr, total_samples, offset_sec=0.45)
    bed = synthesize_commercial_bed(total_sec, drop_sec=cues["drop_sec"], reveal_sec=cues["impact_time"])
    bed_with_sfx = add_sfx(bed, cues)
    final_stereo = mix_voice_and_music(vo_aligned, bed_with_sfx)
    save_wav_stereo(out_wav, final_stereo, SR)
    print(f"[FARES AUDIO] Mastered 48kHz Stereo WAV: {out_wav.name} ({total_sec:.2f}s, voice={vo_dur:.2f}s)")
    return {"name": name, "path": str(out_wav), "total_sec": round(total_sec, 2), "voice_sec": round(vo_dur, 2)}


if __name__ == "__main__":
    # Exact timings offset by +0.45s voice start, aligned directly to transcribed SRTs!
    male_cues = {
        "pop_times": [0.95, 1.95, 3.05, 4.15],
        "whoosh_times": [6.15, 11.15, 17.55, 23.75],
        "drop_sec": 6.15,
        "chime_time": 16.05,
        "impact_time": 17.65,
    }
    female_cues = {
        "pop_times": [1.0, 2.1, 3.2, 4.4],
        "whoosh_times": [6.75, 11.95, 19.35, 26.05],
        "drop_sec": 6.75,
        "chime_time": 17.55,
        "impact_time": 19.45,
    }
    meta = [
        build_variant_audio("male", BASE / "audio/launch_promo_male.wav", BASE / "audio/master_male_48k_stereo.wav", male_cues),
        build_variant_audio("female", BASE / "audio/launch_promo_female.wav", BASE / "audio/master_female_48k_stereo.wav", female_cues),
    ]
    (BASE / "audio/master_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
