---
name: code-editor-lyric-video
description: Video lirik nasheed gaya code editor (Remotion, 1920x1080) — lirik tampil sebagai baris kode di jendela editor, highlight kata aktif mengikuti vokal, kamera punch-in zoom ke kata aktif, typing cursor, autocomplete popup, dan reveal akhir zoom-out file penuh. Lima tema editor siap pakai - A1 VS Code Dark+, A2 Dracula, A3 Monokai, A4 GitHub Light, A5 Terminal Hijau. Pakai skill ini saat membuat video lirik horizontal gaya editor/terminal dari data timing kata (SongData).
---

# Code Editor Lyric Video

Lirik ditampilkan sebagai file kode yang sedang "dinyanyikan": tiap baris
lirik adalah baris kode (mis. `sing("...")`), kata yang sedang dinyanyikan
menyala dengan glow aksen tema, kamera bergerak dan punch-in zoom mengikuti
kata aktif, ada sidebar explorer, tab file, minimap, status bar, popup
autocomplete, partikel latar, dan di akhir kamera zoom-out memperlihatkan
seluruh file (reveal).

Komponen contoh lengkap ada di `examples/CodeEditorThemes.tsx` (satu file,
kelima tema) + `examples/types.ts` (format data) + `examples/data-contoh.json`
(data fiktif untuk mencoba).

## Kapan dipakai

- Video lirik YouTube horizontal 1920×1080, terutama nasheed vokal-saja.
- Penonton yang akrab dengan dunia pemrograman/editor.
- Satu lagu bisa dirender dalam beberapa tema untuk variasi upload —
  ganti tema = ganti satu baris komponen, data lagu sama.

## Prasyarat

- Node.js 18+ dan proyek [Remotion](https://www.remotion.dev) 4.x
  (`npm i remotion @remotion/cli react react-dom`).
- Data lagu format `SongData` (lihat `examples/types.ts`): lirik per baris,
  timing tiap kata (`words[].start/end` dalam detik), `section` per baris
  (`verse`/`pre-chorus`/`chorus`/`bridge`/`outro`), `audioStart`,
  `fadeStart/fadeEnd`, `revealStart`, `firstWordStart`, `lastWordEnd`.
  Timing kata dibuat dari audio memakai faster-whisper — lihat skill
  `nasheed-generator-vokal-only` bagian word-timing.
- File audio lagu di `public/` Remotion (dirujuk `data.audio` via
  `staticFile`).
- Font di `public/fonts/`: `JetBrainsMono-Regular.ttf`,
  `JetBrainsMono-Bold.ttf`, `JetBrainsMono-Italic.ttf`,
  `NotoSans-Bold.ttf`, `NotoSans-ExtraBold.ttf` (semua open font, gratis).

## Langkah

1. Salin `examples/CodeEditorThemes.tsx` dan `examples/types.ts` ke `src/`
   proyek Remotion-mu.
2. Siapkan data lagu JSON sesuai `SongData`. Baris kode memakai field:
   - `prefix`: token pembuka, mis. `[{ "text": "sing(", "cls": "funcname" }]`
   - `words`: kata lirik + timing
   - `suffix`: token penutup, mis. `[{ "text": ")", "cls": "punct" }]`
   - `kind: "comment"` + `tokens` untuk baris komentar (judul/intro),
     `words: []`.
   Kelas token (`cls`): `comment`, `keyword`, `funcname`, `subject`,
   `method`, `string`, `punct` — warnanya mengikuti tema.
3. Daftarkan composition 1920×1080, 30 fps, durasi = `data.duration`:

   ```tsx
   import { Composition } from "remotion";
   import { CodeTerminalGreen } from "./CodeEditorThemes";
   import data from "./data/lagu-saya.json";

   export const Root = () => (
     <Composition
       id="LaguSayaTerminal"
       component={CodeTerminalGreen}
       durationInFrames={Math.round(data.duration * 30)}
       fps={30}
       width={1920}
       height={1080}
       defaultProps={{ data }}
     />
   );
   ```

4. Render:

   ```bash
   npx remotion render src/index.ts LaguSayaTerminal out/lagu-saya-terminal.mp4
   ```

5. Terapkan hook 3 detik pertama (skill `hook-3-detik-pertama`) — video
   tidak boleh mulai sunyi/kosong.

## Varian tema (palet persis dari kode)

Komponen ekspor per tema: `CodeVsCodeDark` (A1), `CodeDracula` (A2),
`CodeMonokai` (A3), `CodeGithubLight` (A4), `CodeTerminalGreen` (A5).
Semua tema berbagi struktur `Theme` yang sama; yang berbeda paletnya:

| Tema | Latar editor | Aksen | Status bar | Syntax (keyword/func/string/comment) |
|---|---|---|---|---|
| A1 VS Code Dark+ | `#1e1e1e` | `#569cd6` | `#007acc` | `#569cd6` / `#dcdcaa` / `#ce9178` / `#6a9955` |
| A2 Dracula | `#282a36` | `#ff79c6` | `#bd93f9` | `#ff79c6` / `#50fa7b` / `#f1fa8c` / `#6272a4` |
| A3 Monokai | `#272822` | `#a6e22e` | `#fd971f` | `#f92672` / `#a6e22e` / `#e6db74` / `#75715e` |
| A4 GitHub Light | `#ffffff` | `#0969da` | `#0969da` | `#cf222e` / `#8250df` / `#0a3069` / `#59636e` |
| A5 Terminal Hijau | `#031007` | `#33ff66` | `#052e12` | `#a6ffb8` / `#33ff66` / `#7dff9e` / `#2f9e57` |

Detail khas per tema:

- **A1 VS Code Dark+** — satu-satunya dengan activity bar ikon di kiri
  (`activityBar: true`), sidebar `#181818`, tab aktif `#1e1e1e`.
- **A2 Dracula** — ungu `#bd93f9` + pink `#ff79c6`, sidebar `#21222c`.
- **A3 Monokai** — aksen hijau `#a6e22e`, status bar oranye `#fd971f`,
  latar hangat `#272822`.
- **A4 GitHub Light** — tema terang (`light: true`), teks `#1f2328`,
  border `#d0d7de`; cocok untuk thumbnail/kontras siang.
- **A5 Terminal Hijau** — mode terminal (`terminal: true`): hijau fosfor
  `#33ff66` di atas hitam kehijauan, label sidebar `SESSIONS`, status
  kanan `bash`, popup autocomplete sudut siku. Paling cocok dipadukan
  hook ketikan terminal.

Membuat tema baru: salin satu objek di `THEMES`, ganti warna-warnanya,
tambah ekspor `CodeTemaSaya`. Field wajib lihat tipe `Theme` di file contoh.

## Parameter penting

- Geometri: `LINE_H = 50`, `FONT = 34`, `CHAR = FONT * 0.6` (monospace),
  `GUTTER = 88`, `CODE_W = 1560`. Baris lirik jangan terlalu panjang —
  target ≤ ±52 karakter termasuk prefix/suffix agar muat saat zoom.
- Zoom kamera per section: chorus bergantian 1.42 / 0.96 (punch-in),
  pre-chorus 1.08, bridge 1.22, outro 0.82, verse 0.9 (tiap baris ke-4
  1.3). Transisi antar-baris 0.58 dtk ease-out + punch sinus.
- Highlight kata: aktif dari `start - 0.02` sampai `end + 0.1`, atau
  menyambung ke kata berikut bila jedanya < 0.75 dtk.
- Reveal akhir: mulai di `data.revealStart`, zoom-out 2.8 dtk ke seluruh
  file. Set `revealStart` ≈ `lastWordEnd + 1`.
- Audio: mulai di `data.audioStart`, fade-out `fadeStart`→`fadeEnd`.
  Untuk hook, `audioStart` kecil (vokal masuk < 1 dtk).

## Verifikasi kualitas

- Render still di beberapa frame (`npx remotion still ... --frame=N`):
  detik 0.3 (hook/ketikan), kata pertama, tengah chorus (zoom 1.42),
  bridge, dan reveal akhir — teks tidak terpotong, highlight tepat di
  kata yang dinyanyikan.
- Cek sinkron highlight vs vokal di 3 titik (awal/tengah/akhir lagu).
- Tidak ada keheningan di 5 detik pertama (skill `hook-3-detik-pertama`).
- Output 1920×1080, 30 fps, H.264; audio tidak clipping (peak < 0 dB).

## Lisensi

MIT — lihat `LICENSE` di root repo. Font JetBrains Mono & Noto Sans
berlisensi open font (SIL OFL), unduh dari sumber resminya.
