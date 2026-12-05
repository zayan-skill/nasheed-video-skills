// Format data lagu untuk semua style video lirik di repo ini.
// Dihasilkan dari audio + lirik memakai faster-whisper (lihat skill nasheed-generator-vokal-only).
type Token = { text: string; cls: string };
type Word = { text: string; start: number; end: number };
type Line = {
  kind: string;
  tokens?: Token[];
  prefix?: Token[];
  words: Word[];
  suffix?: Token[];
  start: number;
  typeDur?: number;
  prefixDur?: number;
  end: number;
  section?: string;
  scale: number;
  method?: string;
};
type Popup = { line: number; from: number; until: number; suggestions: string[] };
export type SongData = {
  slug: string;
  title?: string;
  fileName: string;
  audio: string;
  audioStart: number;
  fadeStart: number;
  fadeEnd: number;
  duration: number;
  revealStart: number;
  firstWordStart: number;
  lastWordEnd: number;
  lines: Line[];
  popups: Popup[];
};


// Judul tampil: pakai field title kalau ada, kalau tidak turunkan dari slug.
export const titleOf = (data: SongData & { title?: string }): string =>
  data.title ?? data.slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
