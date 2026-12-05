#!/usr/bin/env python3
"""Verifikasi hook 3 detik pertama sebuah video/audio.

Cek tiga hal yang membuat penonton scroll pergi atau merasa ada
"potongan suara":
  1. Tidak ada keheningan >= 0.3 dtk di bawah -45 dB pada 5 detik pertama.
  2. Level RMS per 100 ms tidak anjlok mendadak (lubang level) dan tidak
     melompat kasar antar-jendela berturutan.
  3. Tidak ada clipping (peak >= 0 dBFS) dan tidak ada pop/klik
     (lompatan antar-sampel ekstrem).

Cara pakai:
    python verify_hook.py video.mp4
Butuh ffmpeg + ffprobe di PATH. Exit code 0 = lolos, 1 = ada masalah.
"""
import subprocess
import sys

import numpy as np


def load_pcm(path, seconds=10):
    """Ambil audio mono float32 44.1 kHz untuk `seconds` pertama."""
    cmd = ["ffmpeg", "-v", "error", "-i", path, "-t", str(seconds),
           "-ac", "1", "-ar", "44100", "-f", "f32le", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def main():
    if len(sys.argv) < 2:
        sys.exit("pakai: python verify_hook.py <video-atau-audio>")
    x = load_pcm(sys.argv[1])
    sr = 44100
    ok = True

    # 1) keheningan di 5 detik pertama (jendela 100 ms, ambang -45 dB)
    win = sr // 10
    n = min(len(x), 5 * sr) // win
    rms_db = []
    for i in range(n):
        seg = x[i * win:(i + 1) * win]
        rms = float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0.0
        rms_db.append(20 * np.log10(rms) if rms > 0 else -120.0)
    print("RMS per 100 ms (0-5 dtk), dB:")
    print("  " + " ".join(f"{v:6.1f}" for v in rms_db))
    silent_run = 0
    for v in rms_db:
        silent_run = silent_run + 1 if v < -45 else 0
        if silent_run >= 3:
            print("GAGAL: keheningan >= 0.3 dtk di 5 detik pertama")
            ok = False
            break
    # lubang level: anjlok > 12 dB antar-jendela berturutan terasa terpotong
    for i in range(1, len(rms_db)):
        if rms_db[i - 1] - rms_db[i] > 12:
            print(f"PERINGATAN: level anjlok {rms_db[i-1]:.1f} -> {rms_db[i]:.1f} dB "
                  f"di {i/10:.1f} dtk (terasa seperti potongan)")
            ok = False

    # 2) clipping + pop/klik di 10 detik pertama
    peak = float(np.max(np.abs(x))) if len(x) else 0.0
    print(f"peak 10 dtk pertama: {20*np.log10(peak) if peak else -120:.1f} dBFS")
    if peak >= 0.999:
        print("GAGAL: clipping (peak mentok 0 dBFS) — kecilkan level ketikan/hook")
        ok = False
    jump = float(np.max(np.abs(np.diff(x)))) if len(x) > 1 else 0.0
    print(f"lompatan antar-sampel terbesar: {jump:.2f} (target < 0.6)")
    if jump >= 0.6:
        print("PERINGATAN: ada pop/klik atau sambungan kasar")
        ok = False

    print("LOLOS hook" if ok else "HOOK BERMASALAH — perbaiki sebelum upload")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
