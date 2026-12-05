---
name: hook-3-detik-pertama
description: Aturan hook 3 detik pertama untuk video lirik/nasheed — video tidak boleh mulai kosong atau sunyi. Detik 0 suara ketikan lembut + judul terketik, vokal chorus terkuat masuk di bawah 1 detik, lalu lagu utuh dari verse; transisi wajib mulus (ketikan memudar di bawah vokal, onset kata lembut di-boost halus, bed ambience mengisi lubang level, equal-power crossfade chorus ke verse) dan diverifikasi dengan silencedetect + RMS per 100 ms, tanpa pop/klik/clipping. Pakai skill ini di semua style video sebelum upload.
---

# Hook 3 Detik Pertama

Aturan utama: **3–4 detik pertama tidak boleh kosong/tanpa suara.** Intro
atau judul boleh tampil, asal ada suara hook yang kuat di detik-detik awal.
Kalau 3 detik pertama jelek/sunyi, penonton langsung scroll — sebagus apa
pun sisa videonya. Kesalahan klasik: intro pad sunyi 4 detik sebelum vokal
masuk. Jangan pernah ulangi.

Pola yang terbukti disukai penonton (dan lolos telinga pemilik channel):

1. **Detik 0** — suara ketikan lembut + judul lagu terketik di layar
   (mis. `$ ./play "Judul Lagu"` di terminal, atau judul terketik di
   editor). Visual dan audio mulai bersamaan, tidak ada frame kosong.
2. **< 1 detik (target ±0.55 dtk)** — vokal baris chorus terkuat masuk.
   Bukan verse pelan, bukan intro: langsung baris yang paling nempel.
3. **±6–7 detik** — crossfade mulus dari potongan chorus ke lagu utuh
   mulai verse, tanpa pad sunyi.

## Kapan dipakai

Semua video lirik (code-editor, kinetic, cinematic glass, dan style lain),
terutama upload YouTube/TikTok/Reels yang bersaing di beranda. Skill ini
melapisi style visual apa pun; yang diatur adalah audio + timing masuknya.

## Prasyarat

- Audio lagu sumber (WAV lebih baik) + timing kata chorus (dari
  faster-whisper) untuk memotong segmen chorus tepat di awal baris.
- ffmpeg di PATH; Python + numpy untuk verifikasi (`examples/verify_hook.py`).
- Ambience bed pendek (hujan/ombak sintesis — lihat skill
  `nasheed-generator-vokal-only`) untuk mengisi bawah hook.

## Langkah membangun hook

1. **Pilih segmen chorus** dari audio sumber asli, mulai tepat sebelum kata
   pertama baris chorus terkuat — tanpa sisa vokal baris sebelumnya, dan
   awal kata utuh (jangan memotong napas/onset).
2. **Suara ketikan disintesis lembut**: klik keyboard di-lowpass + "thock"
   rendah, makin pelan per karakter. Target terukur: peak ±−9 dB,
   RMS ±−23 dB. Ketikan yang terlalu keras (peak 0 dB/clipping) lalu
   berhenti mendadak adalah penyebab utama kesan "suara terpotong".
3. **Ketikan memudar di bawah vokal**: fade-out halus sampai ±1.7 dtk,
   bukan berhenti mendadak saat vokal masuk.
4. **Vokal masuk dengan fade-in anti-click** 10–30 ms. Bila kata pertama
   chorus onset-nya lembut (mis. kata "And" yang hampir 1 detik sebelum
   kata kuat berikutnya), boost halus bagian lembut itu ±+3.5 dB lalu
   taper kembali normal sebelum kata kuat — supaya level tidak anjlok
   dari ketikan ke vokal pelan.
5. **Bed ambience** (hujan/ombak dari ekor lagu asli atau sintesis) pelan
   di bawah hook supaya tidak ada lubang level antara ketikan dan vokal.
6. **Crossfade chorus → verse equal-power** ±0.75 dtk (mis. 6.45–7.20 dtk):
   verse masuk dengan swell lembut, awal kata verse tidak terpotong, level
   kedua sisi disamakan. Crossfade linear biasa membuat dip level di
   tengah — itu terdengar seperti potongan. Di ffmpeg:
   `acrossfade=d=0.75:c1=qsin:c2=qsin` (kurva qsin = equal-power).
   Bila perlu kembali ke audio asli sesudahnya, crossfade balik ±0.8 dtk.
7. **Samakan timing visual**: judul terketik selesai ±0.8 dtk, highlight
   kata chorus sinkron dengan vokal hook, lalu visual lanjut normal.
   `data.audioStart` kecil, `firstWordStart` = awal vokal hook.

## Angka target (terukur dari hook yang lolos)

RMS per 100 ms yang sehat kira-kira:

- 0.0–0.4 dtk ketikan: −24 … −23 dB (bukan −17 dB, bukan peak 0 dB)
- 0.5–0.6 dtk vokal masuk: naik halus ke ±−15 dB
- Onset kata lembut: −23 … −24 dB (sejajar ketikan, bukan anjlok ke −29 dB)
- Kata kuat chorus: ±−12 dB
- Crossfade chorus→verse: tidak jatuh di bawah ±−20 dB (dip ke −30 dB =
  terasa terpotong)
- Lompatan antar-sampel terbesar 0–9 dtk: < 0.6 (≥1.9 = klik/clipping)
- silencedetect (−45 dB, ≥0.3 dtk) di 5 detik pertama: **tidak ada**

## Verifikasi (wajib sebelum upload)

```bash
python examples/verify_hook.py out/video-final.mp4
# cek manual juga:
ffmpeg -i out/video-final.mp4 -t 5 -af silencedetect=noise=-45dB:d=0.3 -f null -
```

`verify_hook.py` melaporkan RMS per 100 ms 0–5 dtk, keheningan, anjlok
level > 12 dB antar-jendela, peak/clipping, dan lompatan antar-sampel
(pop/klik). Exit code bukan 0 = perbaiki dulu, jangan upload.

Dengarkan juga dengan earphone 10 detik pertama: transisi ketikan→vokal
dan chorus→verse harus tidak terasa sambungannya sama sekali.

## Kesalahan yang harus dihindari

- Intro judul 3–4 dtk sunyi/pad kosong sebelum vokal.
- Ketikan keras lalu berhenti mendadak + vokal onset pelan = "ceklek".
- Memotong segmen chorus di tengah kata/napas.
- Crossfade linear yang membuat dip level.
- Hook hanya visual (judul besar) tanpa suara kuat < 1 dtk.

## Lisensi

MIT — lihat `LICENSE` di root repo.
