#!/usr/bin/env python3
"""Haluskan vokal hasil Demucs — transisi antar-kata jadi lebih lembut di telinga.

Stem vokal Demucs memotong keras
antar-kata sehingga terdengar kasar, terutama pakai earphone. Script ini:
  1. High-pass 80 Hz (buang gemuruh bawah).
  2. Kompresor ringan 2.5:1, threshold -22 dBFS (ratakan awal kata).
  3. Reverb Freeverb pendek, wet ~20% (ekor halus mengisi celah antar-kata).
  4. Low-pass 12 kHz (lembutkan frekuensi tinggi yang tajam di earphone).
  5. Soft-clip tanh + normalisasi puncak -1 dBFS.
Lirik, nada, dan durasi TIDAK berubah.

Cara pakai:
    pip install numpy scipy
    # + pasang ffmpeg (https://ffmpeg.org — harus ada di PATH)
    python polish_vocals.py vokal.mp3
    # -> vokal-halus.mp3 (nama output bisa diubah: python polish_vocals.py vokal.mp3 hasil.mp3)
"""
import argparse
import os
import subprocess
import sys
import tempfile

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100


def gap_stats(x, label):
    n = int(SR * 0.1)
    m = (len(x) // n) * n
    w = x[:m].reshape(-1, n, x.shape[1])
    rms = np.sqrt(np.mean(w ** 2, axis=1)).max(axis=1)
    frac = float(np.mean(rms < 10 ** (-45 / 20)))
    print(f"{label}: jendela hening (< -45 dBFS) = {frac*100:.1f}% "
          f"(rms median {np.median(rms):.4f})")


def comb_ir(delay, fb, thresh=1e-4):
    k = int(np.ceil(np.log(thresh) / np.log(fb)))
    ir = np.zeros(k * delay + 1)
    ir[::delay] = fb ** np.arange(k + 1)
    return ir


def allpass_ir(delay, fb, thresh=1e-4):
    k = int(np.ceil(np.log(thresh) / np.log(fb)))
    ir = np.zeros(k * delay + 1)
    ir[0] = -fb
    m = np.arange(1, k + 1)
    ir[m * delay] = (1 - fb ** 2) * fb ** (m - 1)
    return ir


def main():
    ap = argparse.ArgumentParser(description="Haluskan vokal Demucs (reverb + kompresor ringan).")
    ap.add_argument("input_mp3", help="file MP3 vokal (hasil Demucs, -vocals.mp3)")
    ap.add_argument("output_mp3", nargs="?",
                    help="file MP3 hasil (default: <nama>-halus.mp3)")
    args = ap.parse_args()
    out_mp3 = args.output_mp3 or (os.path.splitext(args.input_mp3)[0] + "-halus.mp3")

    with tempfile.TemporaryDirectory() as td:
        wav_in = os.path.join(td, "in.wav")
        wav_out = os.path.join(td, "out.wav")
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", args.input_mp3,
                        "-ar", str(SR), "-ac", "2", wav_in], check=True)
        sr, data = wavfile.read(wav_in)
        assert sr == SR, sr
        x = data.astype(np.float64) / 32768.0
        print(f"input: {len(x)/SR:.1f} dtk, {x.shape[1]} kanal, "
              f"puncak {np.abs(x).max():.3f}")
        gap_stats(x, "SEBELUM")

        # 1. High-pass 80 Hz
        sos = butter(2, 80, btype="highpass", fs=SR, output="sos")
        x = sosfilt(sos, x, axis=0)

        # 2. Kompresor 2.5:1, threshold -22 dBFS.
        win = int(SR * 0.02)
        pad = (-len(x)) % win
        xp = np.concatenate([x, np.zeros((pad, x.shape[1]))])
        env = np.sqrt(np.mean(xp.reshape(-1, win, x.shape[1]) ** 2, axis=1))
        env = np.repeat(env, win, axis=0)[:len(x)]
        thr = 10 ** (-22 / 20)
        target = np.where(env > thr, thr * (env / thr) ** (1.0 / 2.5), env)
        gain = np.where(env > 1e-6, target / np.maximum(env, 1e-6), 1.0)
        gain = np.clip(gain, 0.5, 1.0)
        g = uniform_filter1d(gain, size=int(SR * 0.030), axis=0, mode="nearest")
        x = x * g

        # 3. Reverb Freeverb via konvolusi FFT.
        combs = [comb_ir(d, 0.88) for d in
                 (1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617)]
        maxlen = max(len(c) for c in combs)
        comb_sum = np.mean([np.pad(c, (0, maxlen - len(c)))
                            for c in combs], axis=0)
        ir = fftconvolve(comb_sum, allpass_ir(556, 0.5), mode="full")
        ir = fftconvolve(ir, allpass_ir(441, 0.5), mode="full")
        wet = np.stack([fftconvolve(x[:, c], ir, mode="full")[:len(x)]
                        for c in range(x.shape[1])], axis=1)
        y = x + 0.40 * wet

        # 4. Low-pass 12 kHz.
        sos_lp = butter(2, 12000, btype="lowpass", fs=SR, output="sos")
        y = sosfilt(sos_lp, y, axis=0)

        # 5. Soft-clip + normalisasi -1 dBFS.
        y = np.tanh(y * 1.1)
        y = y / np.abs(y).max() * 0.891
        gap_stats(y, "SESUDAH")

        out = np.clip(np.round(y * 32767), -32768, 32767).astype(np.int16)
        wavfile.write(wav_out, SR, out)
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", wav_out,
                        "-codec:a", "libmp3lame", "-q:a", "2", out_mp3],
                       check=True)
    print(f"selesai: {out_mp3} ({len(out)/SR:.1f} dtk)")


if __name__ == "__main__":
    main()
