# Nasheed Video Skills

Kumpulan skill (SKILL.md) + contoh kode untuk membuat nasheed vokal-saja
dan video liriknya, dari lirik orisinal sampai video siap upload.
Semua contoh memakai data/lirik fiktif — pakai lirik dan lagumu sendiri.

## Alur lengkap

```text
lirik orisinal
  -> nasheed-generator-vokal-only   (ACE-Step di Kaggle + Demucs + polish
                                     + ambience sintesis + word-timing)
  -> pilih style video:
       code-editor-lyric-video      (A1 VS Code Dark+ / A2 Dracula /
                                     A3 Monokai / A4 GitHub Light /
                                     A5 Terminal Hijau)
       kinetic-typography          (B1 Neon Stage / B2 Poster Editorial /
                                     B3 Cosmic Flythrough)
       cinematic-glass              (fajar prosedural + kartu kaca)
  -> hook-3-detik-pertama           (wajib di semua style: tidak boleh
                                     mulai sunyi, transisi mulus,
                                     terverifikasi angka)
  -> upload
```

## Daftar skill

| Skill | Isi |
|---|---|
| [`skills/nasheed-generator-vokal-only`](skills/nasheed-generator-vokal-only/SKILL.md) | Generate nasheed a cappella di GPU gratis Kaggle (ACE-Step 1.5 + Demucs), polish vokal halus, ambience hujan/ombak/fajar sintesis bebas copyright, mixing, word-timing faster-whisper |
| [`skills/code-editor-lyric-video`](skills/code-editor-lyric-video/SKILL.md) | Video lirik gaya code editor Remotion 1920×1080, 5 tema editor, kamera punch-in, autocomplete popup, reveal akhir |
| [`skills/kinetic-typography`](skills/kinetic-typography/SKILL.md) | Tipografi kinetik kata raksasa, 3 varian: Neon Stage, Poster Editorial, Cosmic Flythrough |
| [`skills/cinematic-glass`](skills/cinematic-glass/SKILL.md) | Fajar prosedural + kartu kaca frosted, lirik serif, kata aktif menyala emas |
| [`skills/hook-3-detik-pertama`](skills/hook-3-detik-pertama/SKILL.md) | Aturan hook: detik 0 ketikan + judul, vokal chorus < 1 dtk, transisi mulus, verifikasi silencedetect + RMS |

Tiap folder skill berisi `SKILL.md` (kapan dipakai, prasyarat, langkah,
parameter, contoh perintah, verifikasi kualitas) dan `examples/` berisi
kode contoh yang benar-benar bisa dipakai.

## Syarat umum

- Node.js 18+ + Remotion 4.x untuk video; Python 3.9+ + ffmpeg untuk
  audio/alignment.
- Akun Kaggle gratis (verifikasi HP) untuk GPU generator lagu.
- Font open (JetBrains Mono, Noto Sans, Noto Serif — SIL OFL) di
  `public/fonts/` proyek Remotion-mu.
- Data lagu bersama format `SongData` (lihat `examples/types.ts` di skill
  style) — satu data lagu bisa dirender ke semua style.

## Catatan hak cipta

Pakai lirik orisinalmu sendiri. Ambience di skill generator disintesis
dari noise (tanpa sampel) sehingga bebas hak cipta. ACE-Step, Demucs, dan
faster-whisper adalah proyek open-source pihak ketiga — periksa lisensi
masing-masing, terutama lisensi model, sebelum pemakaian komersial.
Bila hasil upload ke YouTube, isi disclosure konten AI/altered = Yes.

## Lisensi

MIT — lihat [LICENSE](LICENSE).
