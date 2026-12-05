---
name: cinematic-glass
description: Video lirik nasheed gaya cinematic glass (Remotion, 1920x1080) — fajar prosedural yang terbit mengikuti progres lagu (langit malam ke oranye, matahari naik, bintang memudar, burung, pegunungan, kabut, debu cahaya) dengan kartu kaca frosted di tengah berisi baris lirik serif; kata aktif menyala emas, baris sebelum/sesudah tampil blur redup. Pakai saat membuat video lirik horizontal yang tenang, sinematik, dan elegan dari data timing kata (SongData).
---

# Cinematic Glass (Model C)

Satu adegan sinematik utuh: fajar terbit perlahan selama lagu berjalan.
Langit berubah dari malam `#070d24` ke fajar oranye `#f2a65a`/`#ffd9a0`,
matahari naik sambil berputar sinarnya, bintang memudar, burung melintas,
tiga lapis pegunungan + kabut, debu cahaya melayang. Di tengah ada kartu
kaca (glassmorphism) berisi label section, baris sebelumnya (blur), baris
aktif serif besar dengan kata aktif menyala emas `#ffe9a8`, baris berikutnya
(blur), dan progress bar baris. Intro/outro judul serif sinematik.

Komponen contoh: `examples/CinematicGlass.tsx` + `examples/types.ts` +
`examples/data-contoh.json` (data fiktif).

## Kapan dipakai

- Lagu tenang/reflektif (doa, kerinduan, penutup malam) yang butuh rasa
  damai, bukan energi panggung.
- Variasi ketiga dari data lagu yang sama (selain code-editor & kinetic).
- Thumbnail mudah dibuat dari frame fajar + judul.

## Prasyarat

- Node.js 18+, Remotion 4.x.
- Data `SongData` (timing kata faster-whisper — skill
  `nasheed-generator-vokal-only`). Hanya baris ber-`words` yang dipakai;
  `section` tampil sebagai label kecil di kartu.
- Audio di `public/` (`data.audio`).
- Font di `public/fonts/`: JetBrains Mono, Noto Sans (Bold/ExtraBold/Black),
  **Noto Serif** (Regular/Bold — font utama lirik di style ini). Open font.

## Langkah

1. Salin `examples/CinematicGlass.tsx` + `examples/types.ts` ke `src/`.
2. Composition 1920×1080, 30 fps:

   ```tsx
   import { Composition } from "remotion";
   import { CinematicGlass } from "./CinematicGlass";
   import data from "./data/lagu-saya.json";

   <Composition id="LaguSayaGlass" component={CinematicGlass}
     durationInFrames={Math.round(data.duration * 30)}
     fps={30} width={1920} height={1080} defaultProps={{ data }} />
   ```

3. Render: `npx remotion render src/index.ts LaguSayaGlass out/lagu-saya-glass.mp4`
4. Terapkan hook 3 detik pertama (skill `hook-3-detik-pertama`) — judul
   intro sinematik tidak boleh sunyi; vokal chorus/hook masuk < 1 dtk.

## Cara kerja visual (parameter dari kode)

- Progres fajar `dawn = t / data.duration`: opacity lapisan langit fajar
  `0.25 + dawn * 0.75`, matahari naik dari y=800 ke y=452, bintang
  opacity `(1 - dawn) * ...`, sinar matahari berputar 1.6°/dtk.
- Kartu kaca 1420×578, radius 38, latar gradien putih transparan
  (0.15→0.06) + sentuhan emas, border `rgba(255,240,214,0.38)`,
  melayang halus (sin/cos ±10px), masuk dengan scale 0.96→1.
- Tipografi lirik: Noto Serif bold, ukuran adaptif panjang baris
  (≤27 karakter: 74px; ≤34: 66px; lebih: 58px). Kata aktif `#ffe9a8`
  scale 1.1 + glow emas; sudah dinyanyikan `#fff8ea`; belum
  `rgba(255,246,228,0.42)`. Baris masuk dengan blur 9px→0 + naik 26px
  selama 0.75 dtk mulai 0.3 dtk sebelum kata pertama baris.
- Baris sebelum/sesudah: serif 35px, blur 2.6/3.4px, opacity 0.4/0.32.
- Elemen prosedural deterministik (seed tetap `mulberry32`): 58 debu
  cahaya, 34 bintang, 7 burung SVG mengepak, pegunungan 3 lapis
  (`rgba(38,44,82,0.72)`, `rgba(20,24,52,0.9)`, `#0d1128`), 2 kabut blur.
- Grain 0.03 + vignette 0.36 untuk rasa film.
- Intro judul memudar 1 dtk sebelum kata pertama; outro mulai
  `lastWordEnd + 0.9`.

## Penyesuaian

- Lagu lebih pendek/panjang: fajar otomatis mengikuti `data.duration`.
- Ingin fajar lebih cepat selesai (matahari penuh sebelum outro): ubah
  `dawn = clamp01(t / (data.duration * 0.85))`.
- Baris sangat panjang akan mengecil ke 58px — pecah baris lirik di data
  bila masih overflow (target ≤ 40 karakter/baris).

## Verifikasi kualitas

- Still frame di t≈0 (malam + judul), 25%, 50% (fajar tengah), 90%
  (matahari tinggi), outro — transisi langit halus, kartu terbaca di
  semua fase (kontras teks vs langit terang di akhir lagu).
- Kata aktif sinkron vokal; baris blur sebelum/sesudah benar urutannya.
- 5 detik pertama tidak sunyi (skill `hook-3-detik-pertama`).
- Output 1920×1080 30 fps H.264, peak audio < 0 dB.

## Lisensi

MIT — lihat `LICENSE` di root repo. Font berlisensi SIL OFL.
