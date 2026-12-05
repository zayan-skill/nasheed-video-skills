---
name: kinetic-typography
description: Video lirik nasheed gaya kinetic typography (Remotion, 1920x1080) — kata raksasa muncul mengikuti vokal, kata aktif menyala, palet warna berubah per bagian lagu (verse/pre-chorus/chorus/bridge/outro). Tiga varian - B1 Neon Stage (panggung neon, matahari synthwave, confetti chorus), B2 Poster Editorial (poster kertas krem/merah bata/hijau tua, tipografi miring raksasa), B3 Cosmic Flythrough (terbang menembus bintang, kata meluncur dari kedalaman). Pakai saat membuat video lirik horizontal yang berani dan bergerak, dari data timing kata (SongData).
---

# Kinetic Typography

Tipografi kinetik: baris lirik tampil sebagai kata-kata raksasa yang muncul
(pop/stamp) mengikuti vokal; kata aktif menyala, kata yang sudah dinyanyikan
tetap terang, kata berikutnya redup/transparan. Palet berganti halus tiap
section lagu sehingga chorus terasa "naik kelas" dibanding verse.

Komponen contoh lengkap: `examples/KineticVariants.tsx` (ketiga varian satu
file) + `examples/types.ts` + `examples/data-contoh.json` (data fiktif).

## Kapan dipakai

- Video lirik YouTube horizontal 1920×1080 yang ingin terasa hidup/berani.
- Chorus kuat yang ingin ditonjolkan visual.
- Variasi dari style code-editor untuk lagu yang sama (data sama, render
  beda) agar upload harian tidak monoton.

## Prasyarat

- Node.js 18+, Remotion 4.x.
- Data `SongData` (timing kata dari faster-whisper — lihat skill
  `nasheed-generator-vokal-only`). Style ini hanya memakai baris yang punya
  `words` dan field `section`; prefix/suffix kode diabaikan.
- Audio di `public/` (dirujuk `data.audio`).
- Font di `public/fonts/`: JetBrains Mono (Regular/Bold/Italic),
  Noto Sans (Bold/ExtraBold/Black), Noto Serif (Regular/Bold) — open font.

## Langkah

1. Salin `examples/KineticVariants.tsx` + `examples/types.ts` ke `src/`.
2. Daftarkan composition 1920×1080, 30 fps:

   ```tsx
   import { Composition } from "remotion";
   import { NeonStage } from "./KineticVariants"; // atau PosterEditorial / CosmicFlythrough
   import data from "./data/lagu-saya.json";

   <Composition id="LaguSayaNeon" component={NeonStage}
     durationInFrames={Math.round(data.duration * 30)}
     fps={30} width={1920} height={1080} defaultProps={{ data }} />
   ```

3. Render: `npx remotion render src/index.ts LaguSayaNeon out/lagu-saya-neon.mp4`
4. Terapkan hook 3 detik pertama (skill `hook-3-detik-pertama`): intro judul
   boleh, asal ada suara hook kuat < 1 detik — jangan intro sunyi.

## Varian

### B1 Neon Stage — `NeonStage`

Panggung konser neon: langit ungu gelap, matahari synthwave berdenyut
mengikuti kata aktif, lampu panggung, speaker stack kiri-kanan, lantai
panggung, partikel naik, confetti meledak saat chorus, progress bar bawah.
Palet per section (`B1_PAL`):

| Section | accent | second | sky |
|---|---|---|---|
| verse | `#ffb347` | `#ff5e8a` | `#160a24` |
| pre-chorus | `#ff7ab6` | `#ffd166` | `#1d0a2e` |
| chorus | `#ffd166` | `#ff4d6d` | `#260b26` |
| bridge | `#7bf1d3` | `#ffb347` | `#071d24` |
| outro | `#ffe8a3` | `#ff8fab` | `#1c1026` |

### B2 Poster Editorial — `PosterEditorial`

Poster editorial berani: latar kertas krem `#f3ead8`, tinta hijau tua
`#1d2a24`, aksen merah bata `#c8461b`; chorus membalik jadi latar merah
bata dengan teks krem, bridge kuning `#e9b44c`, outro gelap `#26221a`.
Judul intro/outro tipografi raksasa miring (`scaleX(0.78)`, uppercase,
170px) dengan label `NASHEED · VOCALS ONLY`. Kata aktif tampil sebagai
blok aksen (highlight marker), baris sebelumnya tetap terlihat redup.
Palet per section di `B2_PAL` (bg/ink/accent/soft).

### B3 Cosmic Flythrough — `CosmicFlythrough`

Kamera terbang maju menembus ladang bintang (130 bintang + 34 mote cahaya),
planet emas dan bulan kecil, nebula berganti warna per section, kata
meluncur dari kedalaman (perspective 1100) dan membesar saat aktif.
Palet per section (`B3_PAL`): verse biru langit `#7dd3fc`, pre-chorus
ungu `#c4b5fd`, chorus pink `#fda4af`, bridge hijau mint `#6ee7b7`,
outro emas `#fde68a`; latar dasar `#172554 → #070b24 → #02030d`.

## Parameter penting

- Ukuran font baris menyesuaikan panjang baris (`fontForLine`, target
  ≤ 34 karakter per baris agar kata raksasa muat; baris lebih panjang
  otomatis mengecil).
- Denyut (pulse) dihitung dari awal kata aktif: `exp(-selisih * 5..6)` —
  matahari/confetti/stamp mengikuti ketukan kata, bukan tempo tetap.
- Intro judul: memudar sebelum kata pertama (`firstWordStart - 0.9`),
  outro mulai `lastWordEnd + 0.8`. Pastikan `firstWordStart` akurat —
  dengan hook, kata pertama masuk < 1 dtk sehingga intro sangat singkat;
  itu memang disengaja.
- Transisi palet antar-section ±0.65 dtk (blend halus, bukan potong).

## Verifikasi kualitas

- Still frame di: detik 0.3, kata pertama, awal chorus (confetti/palet
  chorus), bridge, outro — tidak ada teks terpotong tepi, kontras cukup.
- Highlight kata sinkron vokal di awal/tengah/akhir.
- Baris terpanjang lagu tidak overflow (cek baris dengan karakter terbanyak).
- 5 detik pertama tidak sunyi (skill `hook-3-detik-pertama`).
- Output 1920×1080 30 fps H.264, peak audio < 0 dB.

## Lisensi

MIT — lihat `LICENSE` di root repo. Font berlisensi SIL OFL.
