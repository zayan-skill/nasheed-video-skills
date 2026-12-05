---
name: nasheed-generator-vokal-only
description: Generator nasheed vokal-saja tanpa instrumen memakai ACE-Step 1.5 di GPU gratis Kaggle (batch beberapa lagu sekali jalan, Demucs memisahkan vokal murni), lalu polish vokal agar halus tidak patah-patah, ambience hujan/ombak/fajar yang disintesis sendiri bebas copyright, mixing vokal+ambience, dan word-timing faster-whisper untuk highlight lirik sinkron. Pakai saat membuat lagu nasheed a cappella dari lirik orisinal untuk video lirik.
---

# Nasheed Generator Vokal-Only

Membuat lagu nasheed **vokal saja, tanpa musik/instrumen** dari lirikmu
sendiri, gratis di GPU Kaggle: ACE-Step 1.5 men-generate lagu, Demucs
memisahkan stem vokal murni, lalu vokal dihaluskan dan dicampur ambience
alam yang disintesis sendiri (100% bebas hak cipta). Hasil akhir siap
diberi timing kata untuk video lirik.

Contoh di `examples/`: `build_notebook.py` (pembuat notebook Kaggle batch),
`songs.contoh.json` (format daftar lagu, lirik fiktif), `polish_vocals.py`
(penghalus vokal).

## Kapan dipakai

- Membuat nasheed a cappella orisinal (Inggris/Arab/Indonesia) untuk
  YouTube/TikTok tanpa risiko copyright lagu orang.
- Batch beberapa lagu sekaligus dalam satu sesi GPU.
- Lagu 60–180 detik per generate; lagu lebih panjang (4–5 menit) dibuat
  per bagian lalu disambung crossfade (lihat bawah).

## Prasyarat

- Akun [Kaggle](https://www.kaggle.com) gratis + **verifikasi nomor HP**
  (syarat memakai GPU gratis). Kuota GPU gratis ±30 jam/minggu; satu lagu
  150–180 dtk memakai ±15–25 menit generate setelah model ter-load,
  batch 3 lagu total ±1.5–2 jam termasuk install + download model.
- (Opsional, untuk menjalankan notebook lewat API) token API Kaggle
  milikmu sendiri: Kaggle → Settings → API → **Create New Token**.
  Simpan token itu di tempat aman, **jangan** commit ke repo/chat —
  di kode cukup placeholder seperti `KAGGLE_API_TOKEN=<token-kamu>`.
  Cara manual lewat web Kaggle tidak butuh token sama sekali.
- Python 3.9+ lokal + ffmpeg untuk polish/mixing/alignment.
- Lirik **orisinal buatanmu sendiri** (maks 4096 karakter per lagu),
  penanda bagian `[verse]`, `[pre-chorus]`, `[chorus]`, `[bridge]`,
  `[outro]`. Jangan memakai lirik lagu berhak cipta.

## Langkah

### 1. Siapkan daftar lagu

Salin `examples/songs.contoh.json` menjadi `songs.json`, isi per lagu:
`slug`, `title`, `lyrics`, `vocal_language` (`en`/`ar`/`id`/`unknown`),
`duration` (60–180), `seed` (angka bebas; ganti untuk variasi), dan
`caption` — deskripsi gaya vokal. Caption yang terbukti menghasilkan
vokal saja, halus, tidak patah-patah, contohnya:

```text
warm tender male vocal, soft and heartfelt like a lullaby, slow and
gentle, clear English pronunciation, pure vocals only, no instruments,
no music
```

Kata kunci wajib di caption: `pure vocals only, no instruments, no music`.
Tambahkan karakter suara + tempo + kejelasan pengucapan sesuai lagu.

### 2. Buat notebook Kaggle

```bash
pip install nbformat
python build_notebook.py   # membaca songs.json -> nasheed-ace-step-kaggle.ipynb
```

Resep di dalam notebook yang sudah terbukti jalan — **jangan diubah**
kecuali paham: ACE-Step 1.5 base 2B **tanpa LoRA**, `guidance_scale: 9.0`,
LM di CPU (bebaskan VRAM), offload mati, patch float32 untuk GPU T4,
model diunduh selektif (DiT turbo ±4.7 GB dilewati karena tidak dipakai —
disk sesi Kaggle hanya ±21 GB), Demucs via `uv pip`. Model di-load sekali,
semua lagu di-generate berurutan; satu lagu gagal tidak menghentikan
lagu lain.

### 3. Jalankan di Kaggle

1. kaggle.com/code → New Notebook → File → Import Notebook → pilih
   `nasheed-ace-step-kaggle.ipynb`.
2. Settings: **Accelerator = GPU T4**, **Internet = ON** (keduanya wajib).
3. Run All, biarkan tab terbuka. Perkiraan batch 3 lagu @150 dtk:
   install+download ±20 mnt, generate ±60 mnt, Demucs ±10 mnt.
4. Download dari panel Output: `<nomor>-<slug>-vocals.mp3` (vokal murni
   hasil Demucs — ini yang dipakai) dan lagu lengkapnya bila perlu.

Gagal paling sering: kuota GPU mingguan habis (cek Settings → Quota) atau
internet notebook mati. Baca error di cell merah terakhir.

### 4. Haluskan vokal (suara tidak patah-patah)

Stem Demucs kadang kasar di transisi antar-kata, terutama di earphone:

```bash
pip install numpy scipy   # + ffmpeg di PATH
python polish_vocals.py vokal.mp3          # -> vokal-halus.mp3
```

Isi polish: high-pass 80 Hz, kompresor ringan 2.5:1 (threshold −22 dBFS),
reverb Freeverb pendek wet ±20% (ekor halus mengisi celah antar-kata),
low-pass 12 kHz, soft-clip tanh + normalisasi puncak −1 dBFS. Lirik, nada,
dan durasi tidak berubah.

### 5. Ambience sintesis bebas copyright + mixing

Jangan unduh suara alam dari internet (risiko lisensi). Sintesis sendiri
dengan ffmpeg dari noise — tidak ada sampel, tidak ada copyright:

- **Hujan lembut**: pink noise lowpass 2.6 kHz + highpass 400 Hz, tremolo
  pelan 0.1 Hz, lapisan brown noise lowpass 320 Hz (mean ±−26 dB).
- **Ombak**: brown noise lowpass 420 Hz dimodulasi sinus 0.08 Hz
  (1 ombak/12.5 dtk) + wash pink noise bandpass 900 Hz.
- **Fajar/burung**: brown noise lowpass 250 Hz volume LFO 0.02 Hz +
  kicau sine-sweep sintetis 2.8–4.7 kHz tersebar acak, pan L/R bergantian.

Buat ambience sedikit lebih panjang dari lagu lalu crossfade ujungnya
dengan awalnya (3 dtk) supaya loopable tanpa sambungan. Mixing:

```bash
ffmpeg -i vokal-halus.wav -stream_loop -1 -i rain-soft.wav -filter_complex \
  "[1:a]atrim=0:150,volume=0.35,afade=t=in:d=2,afade=t=out:st=147:d=3[r];\
   [0:a][r]amix=inputs=2:normalize=0,alimiter=limit=0.89[a]" \
  -map "[a]" -ar 44100 -ac 2 lagu-mixed.wav
```

Level ambience ±0.35 dari vokal: terdengar enak di bawah vokal, tidak
menutupi kata. Simpan dua versi: `-vocals` (murni) dan `-mixed`.

### 6. Lagu panjang (4–5 menit)

Generate per bagian (mis. 2 bagian @≤180 dtk dengan lirik dibagi di batas
section), sambung vokal dengan crossfade 2.5 dtk
(`acrossfade=d=2.5:c1=tri:c2=tri`), baru polish + ambience seperti di atas
(ambience di-loop sepanjang lagu). Dengarkan titik sambungan: tidak boleh
terasa potongan/level jatuh.

### 7. Word-timing untuk video lirik

Highlight kata sinkron dibuat dengan faster-whisper di atas file **vokal**
(bukan mixed, agar ambience tidak mengganggu transkripsi):

```bash
pip install faster-whisper
```

Transkripsi dengan `word_timestamps=True` (model `small`, int8 cukup;
akurasi pencocokan kata 98–100% pada vokal bersih), cocokkan urutan kata
lirikmu secara berurutan (fuzzy) ke kata transkripsi, interpolasi kata
yang tidak ketemu dari tetangganya. Hasilnya JSON `SongData` (format di
skill style video): `lines[].words[].start/end`, `section` per baris,
`firstWordStart`, `lastWordEnd`, `audioStart`, `fadeStart/fadeEnd`,
`revealStart ≈ lastWordEnd + 1`.

## Verifikasi kualitas

- Dengarkan vokal murni: tidak ada instrumen bocor yang mengganggu,
  pengucapan jelas, frasa mengalir (tidak ada jeda hening janggal di
  tengah frasa — cek jendela hening < −45 dBFS).
- Mixed: ambience pelan di bawah vokal, peak < 0 dB (limiter 0.89),
  fade in/out ujung lagu halus.
- Timing kata: cocokkan 3 titik (awal/tengah/akhir) dengan audio.
- Lirik orisinal, ambience sintesis — tidak ada materi berhak cipta.
  Bila diupload ke YouTube, isi disclosure konten AI/altered = Yes.

## Lisensi

MIT — lihat `LICENSE` di root repo. ACE-Step dan Demucs adalah proyek
open-source pihak ketiga dengan lisensinya masing-masing; periksa lisensi
model ACE-Step sebelum pemakaian komersial.
