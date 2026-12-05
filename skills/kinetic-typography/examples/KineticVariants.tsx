import React, { useEffect, useMemo, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { titleOf, type SongData } from "./types";

type Line = SongData["lines"][number];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const easeOutBack = (x: number) => {
  const c = clamp01(x);
  return 1 + 2.7 * Math.pow(c - 1, 3) + 1.7 * Math.pow(c - 1, 2);
};
const easeInOut = (x: number) => {
  const c = clamp01(x);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}


function useFonts() {
  const [handle] = useState(() => delayRender("load kinetic variant fonts"));
  useEffect(() => {
    const faces = [
      new FontFace("Noto Sans", `url(${staticFile("fonts/NotoSans-Bold.ttf")})`, { weight: "700" }),
      new FontFace("Noto Sans", `url(${staticFile("fonts/NotoSans-ExtraBold.ttf")})`, { weight: "800" }),
      new FontFace("Noto Sans", `url(${staticFile("fonts/NotoSans-Black.ttf")})`, { weight: "900" }),
      new FontFace("Noto Serif", `url(${staticFile("fonts/NotoSerif-Bold.ttf")})`, { weight: "700" }),
      new FontFace("JetBrains Mono", `url(${staticFile("fonts/JetBrainsMono-Bold.ttf")})`, { weight: "700" }),
    ];
    Promise.all(faces.map((f) => f.load()))
      .then((loaded) => {
        loaded.forEach((f) => document.fonts.add(f));
        continueRender(handle);
      })
      .catch(() => continueRender(handle));
  }, [handle]);
}

const AudioTrack: React.FC<{ data: SongData; t: number }> = ({ data, t }) => {
  const { fps } = useVideoConfig();
  const volume = interpolate(t, [data.fadeStart, data.fadeEnd], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <Sequence from={Math.round(data.audioStart * fps)}>
      <Audio src={staticFile(data.audio)} volume={volume} />
    </Sequence>
  );
};

const lyricLines = (data: SongData) => data.lines.filter((l) => l.words.length > 0);

function currentIndex(lines: Line[], t: number) {
  let idx = -1;
  lines.forEach((l, i) => {
    if (l.words[0].start - 0.3 <= t) idx = i;
  });
  return idx;
}

function sectionInfo(lines: Line[], idx: number) {
  const section = idx >= 0 ? lines[idx].section ?? "verse" : "verse";
  let startIdx = Math.max(0, idx);
  while (startIdx > 0 && lines[startIdx - 1].section === section) startIdx--;
  const prevSection = startIdx > 0 ? lines[startIdx - 1].section ?? "verse" : section;
  const start = lines[startIdx]?.words[0].start ?? 0;
  // section ordinal for poster numbering
  let ordinal = 1;
  for (let i = 1; i <= startIdx; i++) {
    if (lines[i].section !== lines[i - 1].section) ordinal++;
  }
  return { section, prevSection, start, ordinal };
}

function wordState(line: Line, wi: number, t: number) {
  const w = line.words[wi];
  const next = line.words[wi + 1];
  let hlEnd = w.end + 0.1;
  if (next && next.start - w.end < 0.8) hlEnd = next.start;
  return {
    active: t >= w.start - 0.02 && t <= hlEnd,
    sung: t > hlEnd,
    started: t >= w.start - 0.02,
    pop: easeOutBack((t - w.start) / 0.26),
    since: t - w.start,
  };
}

function activeWordStart(line: Line | null, t: number) {
  if (!line) return -99;
  const starts = line.words.filter((w) => w.start <= t).map((w) => w.start);
  return starts.length ? Math.max(...starts) : -99;
}

const Grain: React.FC<{ opacity?: number }> = ({ opacity = 0.04 }) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute",
        inset: -100,
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='220' height='220' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E\")",
        opacity,
        transform: `translate(${(frame * 37) % 90}px, ${(frame * 53) % 90}px)`,
        pointerEvents: "none",
        zIndex: 30,
      }}
    />
  );
};

const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.45 }) => (
  <div
    style={{
      position: "absolute",
      inset: 0,
      background: `radial-gradient(94% 80% at 50% 46%, transparent 55%, rgba(0,0,0,${strength}) 100%)`,
      pointerEvents: "none",
      zIndex: 29,
    }}
  />
);

function fontForLine(line: Line, base: number, maxChars = 34) {
  const chars = line.words.map((w) => w.text).join(" ").length;
  return chars > maxChars ? base * (maxChars / chars) : base;
}

/* =====================================================================
   VARIAN B1 — NEON STAGE
   Panggung konser: beams menyapu, kata raksasa bounce, confetti chorus,
   refleksi lantai, aksen fajar per section.
   ===================================================================== */

const B1_PAL: Record<string, { accent: string; second: string; glow: string; sky: string }> = {
  verse: { accent: "#ffb347", second: "#ff5e8a", glow: "rgba(255,179,71,", sky: "#160a24" },
  "pre-chorus": { accent: "#ff7ab6", second: "#ffd166", glow: "rgba(255,122,182,", sky: "#1d0a2e" },
  chorus: { accent: "#ffd166", second: "#ff4d6d", glow: "rgba(255,209,102,", sky: "#260b26" },
  bridge: { accent: "#7bf1d3", second: "#ffb347", glow: "rgba(123,241,211,", sky: "#071d24" },
  outro: { accent: "#ffe8a3", second: "#ff8fab", glow: "rgba(255,232,163,", sky: "#1c1026" },
};

export const NeonStage: React.FC<{ data: SongData }> = ({ data }) => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const lines = useMemo(() => lyricLines(data), [data]);
  const idx = currentIndex(lines, t);
  const line = idx >= 0 ? lines[idx] : null;
  const prevLine = idx > 0 ? lines[idx - 1] : null;
  const { section, start: sectionStart } = sectionInfo(lines, idx);
  const pal = B1_PAL[section] ?? B1_PAL.verse;
  const isChorus = section === "chorus";
  const sinceWord = t - activeWordStart(line, t);
  const pulse = Math.exp(-Math.max(0, sinceWord) * 5);
  const shake = isChorus && sinceWord >= 0 && sinceWord < 0.2 ? (0.2 - sinceWord) * 30 : 0;
  const introP = 1 - smooth((t - (data.firstWordStart - 0.9)) / 0.9);
  const outroP = smooth((t - (data.lastWordEnd + 0.8)) / 1.2);
  const sectionP = clamp01((t - sectionStart) / 1.1);

  const confetti = useMemo(() => {
    const rnd = mulberry32(4242);
    return Array.from({ length: 34 }, () => ({
      angle: rnd() * Math.PI * 2,
      dist: 130 + rnd() * 430,
      size: 5 + rnd() * 9,
      rot: rnd() * 540 - 270,
      delay: rnd() * 0.12,
      hue: rnd(),
    }));
  }, []);
  const sparks = useMemo(() => {
    const rnd = mulberry32(9911);
    return Array.from({ length: 46 }, () => ({
      x: rnd(), y: rnd(), s: 2 + rnd() * 4, sp: 0.008 + rnd() * 0.02, ph: rnd() * 6.28,
    }));
  }, []);

  const renderWords = (l: Line, reflection = false) => (
    <div
      style={{
        textAlign: "center",
        fontSize: fontForLine(l, isChorus ? 124 : 108, 33),
        lineHeight: 1.13,
        fontWeight: 900,
        letterSpacing: -1.5,
        maxWidth: 1620,
      }}
    >
      {l.words.map((w, wi) => {
        const st = wordState(l, wi, t);
        const bounce = st.started ? Math.max(0.55, st.pop) : 0.82;
        const scale = st.active ? 1.2 : st.started ? bounce : 0.9;
        const lift = st.active ? -16 : st.started ? (1 - Math.min(1, st.pop)) * -34 : 24;
        return (
          <span key={wi}>
            {wi > 0 ? " " : ""}
            <span
              style={{
                display: "inline-block",
                color: st.active ? "#fff" : st.sung ? "rgba(255,248,235,0.97)" : "rgba(255,214,190,0.14)",
                transform: `translateY(${lift}px) scale(${scale}) rotate(${st.active ? (wi % 2 ? 2.2 : -2.2) : 0}deg)`,
                textShadow: reflection
                  ? "none"
                  : st.active
                    ? `0 0 16px ${pal.glow}1), 0 0 52px ${pal.glow}0.85), 0 0 130px ${pal.glow}0.55), 0 6px 0 rgba(0,0,0,0.4)`
                    : st.sung
                      ? `0 0 24px ${pal.glow}0.3)`
                      : "none",
                WebkitTextStroke: st.active && !reflection ? `2px ${pal.accent}` : undefined,
                margin: st.active ? "0 10px" : "0",
              }}
            >
              {w.text}
            </span>
          </span>
        );
      })}
    </div>
  );

  const renderLine = (l: Line, mode: "current" | "prev") => {
    const li = lines.indexOf(l);
    const entryP = easeOut((t - (l.words[0].start - 0.34)) / 0.44);
    const nextStart = lines[li + 1]?.words[0].start ?? data.lastWordEnd + 2;
    const exitP = mode === "prev" ? clamp01((t - (nextStart - 0.36)) / 0.44) : 0;
    const dir = li % 2 === 0 ? 1 : -1;
    const opacity = mode === "current" ? entryP : 1 - exitP;
    if (opacity <= 0.01) return null;
    const blur = mode === "current" ? (1 - entryP) * 12 : exitP * 15;
    return (
      <div key={`${l.words[0].start}-${mode}`} style={{ position: "absolute", inset: 0, opacity }}>
        <div
          style={{
            position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
            padding: "0 130px 175px",
            transform: `translateX(${mode === "current" ? (1 - entryP) * 300 * dir : -exitP * 360 * dir}px) scale(${mode === "current" ? 0.92 + entryP * 0.08 : 1 - exitP * 0.06})`,
            filter: blur > 0.4 ? `blur(${blur}px)` : undefined,
          }}
        >
          {renderWords(l)}
        </div>
        {/* refleksi lantai */}
        {mode === "current" && (
          <div
            style={{
              position: "absolute", left: 130, right: 130, top: 742, height: 230, overflow: "hidden",
              display: "flex", justifyContent: "center", opacity: 0.16,
              transform: "scaleY(-1)",
              WebkitMaskImage: "linear-gradient(to top, rgba(0,0,0,0.9), transparent 78%)",
              maskImage: "linear-gradient(to top, rgba(0,0,0,0.9), transparent 78%)",
            }}
          >
            {renderWords(l, true)}
          </div>
        )}
      </div>
    );
  };

  const beam = (i: number) => {
    const originX = [300, 700, 1220, 1620][i];
    const sweep = Math.sin(t * (isChorus ? 0.85 : 0.5) + i * 1.65) * (isChorus ? 24 : 15);
    const col = i % 2 ? pal.second : pal.accent;
    return (
      <div
        key={i}
        style={{
          position: "absolute", left: originX - 210, top: -40, width: 420, height: 980,
          background: `linear-gradient(to bottom, ${col}55 0%, ${col}22 45%, transparent 82%)`,
          clipPath: "polygon(46% 0, 54% 0, 100% 100%, 0 100%)",
          transformOrigin: "50% 0%",
          transform: `rotate(${sweep}deg)`,
          mixBlendMode: "screen",
          opacity: 0.55 + pulse * (isChorus ? 0.35 : 0.15),
        }}
      />
    );
  };

  return (
    <AbsoluteFill style={{ background: `radial-gradient(120% 90% at 50% 108%, #3a1230 0%, ${pal.sky} 52%, #07040f 100%)`, fontFamily: "'Noto Sans', sans-serif", overflow: "hidden" }}>
      <AudioTrack data={data} t={t} />

      {/* matahari panggung / backdrop */}
      <div style={{ position: "absolute", left: "50%", top: 725, width: 700, height: 700, transform: `translate(-50%,-50%) scale(${1 + pulse * 0.05})`, borderRadius: "50%", background: `radial-gradient(circle, ${pal.glow}0.5) 0%, ${pal.glow}0.18) 42%, transparent 70%)` }} />
      <div style={{ position: "absolute", left: "50%", top: 748, width: 292, height: 292, transform: "translate(-50%,-50%)", borderRadius: "50%", background: `linear-gradient(180deg, #fff3c4, ${pal.accent} 55%, ${pal.second})`, opacity: 0.84, boxShadow: `0 0 90px ${pal.glow}0.75)` }} />
      {/* garis horizon fajar di matahari */}
      {[0, 1, 2, 3].map((i) => (
        <div key={i} style={{ position: "absolute", left: "50%", top: 782 + i * 30, width: 300, height: 7 + i * 3, transform: "translateX(-50%)", background: pal.sky, opacity: 0.55 }} />
      ))}

      {[0, 1, 2, 3].map(beam)}

      {/* truss + lampu */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 34, height: 10, background: "rgba(255,255,255,0.16)" }} />
      {[300, 700, 1220, 1620].map((x, i) => (
        <div key={i} style={{ position: "absolute", left: x - 17, top: 44, width: 34, height: 34, borderRadius: "50%", background: "#fff", boxShadow: `0 0 34px ${i % 2 ? pal.second : pal.accent}, 0 0 90px ${pal.glow}0.8)` }} />
      ))}
      {/* speaker stacks */}
      {[70, width - 190].map((x, side) => (
        <div key={side} style={{ position: "absolute", left: x, bottom: 92, width: 120, height: 330, borderRadius: 14, background: "linear-gradient(180deg,#17121f,#0a0712)", border: "2px solid rgba(255,255,255,0.12)" }}>
          {[52, 150, 248].map((y) => (
            <div key={y} style={{ position: "absolute", left: 22, top: y - 34, width: 76, height: 76, borderRadius: "50%", border: `5px solid ${pal.accent}66`, background: "radial-gradient(circle,#241a30 0 34%,#0d0916 36%)", transform: `scale(${1 + pulse * 0.05})` }} />
          ))}
        </div>
      ))}

      {/* lantai */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 170, background: "linear-gradient(180deg, rgba(255,255,255,0.10), rgba(0,0,0,0.72))", borderTop: `2px solid ${pal.glow}0.45)` }} />
      {sparks.map((s, i) => {
        const y = (1 - ((s.y + t * s.sp) % 1.1)) * height;
        return <div key={i} style={{ position: "absolute", left: s.x * width + Math.sin(t * 0.7 + s.ph) * 24, top: y, width: s.s, height: s.s, borderRadius: "50%", background: i % 3 ? pal.accent : pal.second, opacity: 0.5, boxShadow: `0 0 12px ${pal.glow}0.85)` }} />;
      })}

      {/* ring ganti section */}
      {sectionP < 1 && t > data.firstWordStart && (
        <div style={{ position: "absolute", left: "50%", top: "52%", width: 260 + sectionP * 1650, height: 260 + sectionP * 1650, transform: "translate(-50%,-50%)", borderRadius: "50%", border: `4px solid ${pal.glow}${0.5 * (1 - sectionP)})` }} />
      )}

      <div style={{ position: "absolute", top: 86, left: 0, right: 0, textAlign: "center", color: pal.accent, fontSize: 27, fontWeight: 900, letterSpacing: 12, textTransform: "uppercase", textShadow: `0 0 26px ${pal.glow}0.9)` }}>
        {section}
      </div>

      <div style={{ position: "absolute", inset: 0, transform: `translate(${Math.sin(t * 55) * shake}px, ${Math.cos(t * 47) * shake * 0.7}px) scale(${1 + pulse * (isChorus ? 0.025 : 0.009)})` }}>
        {prevLine && renderLine(prevLine, "prev")}
        {line && outroP < 0.6 && renderLine(line, "current")}
      </div>

      {/* confetti chorus per kata aktif */}
      {isChorus && sinceWord >= 0 && sinceWord < 0.85 && outroP < 0.4 &&
        confetti.map((c, i) => {
          const p = clamp01((sinceWord - c.delay) / 0.72);
          if (p <= 0) return null;
          const x = width / 2 + Math.cos(c.angle) * c.dist * easeOut(p);
          const y = 500 + Math.sin(c.angle) * c.dist * 0.55 * easeOut(p) + p * p * 190;
          const colors = [pal.accent, pal.second, "#ffffff", "#7bf1d3"];
          return (
            <div key={i} style={{ position: "absolute", left: x, top: y, width: c.size, height: c.size * 0.45, background: colors[Math.floor(c.hue * 4) % 4], opacity: 1 - p, transform: `rotate(${c.rot * p}deg)`, borderRadius: 2 }} />
          );
        })}

      {introP > 0.01 && (
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", opacity: introP, transform: `scale(${1.05 - introP * 0.05})`, paddingBottom: 90 }}>
          <div style={{ color: pal.accent, fontSize: 29, fontWeight: 900, letterSpacing: 13 }}>NASHEED · VOCALS ONLY</div>
          <div style={{ color: "#fff", fontSize: 124, fontWeight: 900, textAlign: "center", lineHeight: 1.04, padding: "0 150px", textShadow: `0 0 36px ${pal.glow}0.9), 0 0 130px ${pal.glow}0.5)` }}>{titleOf(data)}</div>
        </div>
      )}
      {outroP > 0.01 && (
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", opacity: outroP, transform: `translateY(${(1 - outroP) * 36}px)`, paddingBottom: 80 }}>
          <div style={{ color: "#fff", fontSize: 112, fontWeight: 900, textAlign: "center", lineHeight: 1.04, padding: "0 150px", textShadow: `0 0 36px ${pal.glow}0.9), 0 0 140px ${pal.glow}0.55)` }}>{titleOf(data)}</div>
          <div style={{ color: pal.accent, fontSize: 28, fontWeight: 900, letterSpacing: 11, marginTop: 24 }}>VOCALS ONLY · NO MUSIC</div>
        </div>
      )}

      <div style={{ position: "absolute", left: 90, right: 90, bottom: 42, height: 6, borderRadius: 3, background: "rgba(255,255,255,0.15)", zIndex: 20 }}>
        <div style={{ width: `${clamp01(t / data.duration) * 100}%`, height: "100%", borderRadius: 3, background: `linear-gradient(90deg, ${pal.second}, ${pal.accent})`, boxShadow: `0 0 18px ${pal.glow}0.9)` }} />
      </div>
      <Grain opacity={0.032} />
      <Vignette strength={0.4} />
    </AbsoluteFill>
  );
};

/* =====================================================================
   VARIAN B2 — POSTER EDITORIAL
   Poster Swiss berani: blok warna solid per section, tipografi condensed
   raksasa rata kiri, halftone, highlight blok pada kata aktif.
   ===================================================================== */

const B2_PAL: Record<string, { bg: string; ink: string; accent: string; soft: string }> = {
  verse: { bg: "#f3ead8", ink: "#1d2a24", accent: "#c8461b", soft: "rgba(29,42,36,0.16)" },
  "pre-chorus": { bg: "#173f35", ink: "#f3ead8", accent: "#e9b44c", soft: "rgba(243,234,216,0.18)" },
  chorus: { bg: "#c8461b", ink: "#fff6e8", accent: "#173f35", soft: "rgba(255,246,232,0.2)" },
  bridge: { bg: "#e9b44c", ink: "#26221a", accent: "#173f35", soft: "rgba(38,34,26,0.16)" },
  outro: { bg: "#26221a", ink: "#f3ead8", accent: "#e9b44c", soft: "rgba(243,234,216,0.18)" },
};

export const PosterEditorial: React.FC<{ data: SongData }> = ({ data }) => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const lines = useMemo(() => lyricLines(data), [data]);
  const idx = currentIndex(lines, t);
  const line = idx >= 0 ? lines[idx] : null;
  const prevLine = idx > 0 ? lines[idx - 1] : null;
  const info = sectionInfo(lines, idx);
  const pal = B2_PAL[info.section] ?? B2_PAL.verse;
  const prevPal = B2_PAL[info.prevSection] ?? pal;
  const bgBlend = smooth((t - info.start) / 0.65);
  const introP = 1 - smooth((t - (data.firstWordStart - 0.9)) / 0.9);
  const outroP = smooth((t - (data.lastWordEnd + 0.8)) / 1.2);
  const sinceWord = t - activeWordStart(line, t);
  const stamp = Math.exp(-Math.max(0, sinceWord) * 6);

  const renderLine = (l: Line, mode: "current" | "prev") => {
    const li = lines.indexOf(l);
    const entryP = easeOut((t - (l.words[0].start - 0.3)) / 0.4);
    const nextStart = lines[li + 1]?.words[0].start ?? data.lastWordEnd + 2;
    const exitP = mode === "prev" ? clamp01((t - (nextStart - 0.3)) / 0.4) : 0;
    const opacity = mode === "current" ? entryP : 1 - exitP;
    if (opacity <= 0.01) return null;
    const fontSize = fontForLine(l, l.section === "chorus" ? 168 : 152, 30);
    return (
      <div
        key={`${l.words[0].start}-${mode}`}
        style={{
          position: "absolute", left: 118, right: 90, top: 300, opacity,
          transform: `translateY(${mode === "current" ? (1 - entryP) * 90 : -exitP * 120}px)`,
        }}
      >
        <div
          style={{
            fontSize, lineHeight: 0.98, fontWeight: 900, letterSpacing: -3,
            textTransform: "uppercase", transform: "scaleX(0.78)", transformOrigin: "left top",
            width: "128%",
          }}
        >
          {l.words.map((w, wi) => {
            const st = wordState(l, wi, t);
            const reveal = easeOut((t - (w.start - 0.55)) / 0.5);
            return (
              <span key={wi}>
                {wi > 0 ? " " : ""}
                <span
                  style={{
                    display: "inline-block",
                    padding: st.active ? "0 0.14em" : "0 0.02em",
                    margin: st.active ? "0 -0.02em" : "0",
                    background: st.active ? pal.accent : "transparent",
                    color: st.active ? (info.section === "chorus" ? "#fff6e8" : pal.bg) : st.sung ? pal.ink : "transparent",
                    WebkitTextStroke: st.started ? undefined : `2.5px ${pal.soft}`,
                    transform: `translateY(${(1 - reveal) * 46}px) rotate(${st.active ? -1.4 : 0}deg) scale(${st.active ? 1.06 + stamp * 0.05 : 1})`,
                    opacity: st.started ? 1 : 0.55 + reveal * 0.45,
                    boxShadow: st.active ? `10px 10px 0 ${pal.ink}` : undefined,
                  }}
                >
                  {w.text}
                </span>
              </span>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <AbsoluteFill style={{ background: prevPal.bg, fontFamily: "'Noto Sans', sans-serif", overflow: "hidden" }}>
      <AudioTrack data={data} t={t} />
      {/* blok warna section (crossfade) */}
      <div style={{ position: "absolute", inset: 0, background: pal.bg, opacity: bgBlend }} />
      {/* halftone */}
      <div
        style={{
          position: "absolute", inset: 0, opacity: 0.16,
          backgroundImage: `radial-gradient(circle, ${pal.ink} 1.6px, transparent 1.7px)`,
          backgroundSize: "26px 26px",
          backgroundPosition: `${(t * 14) % 26}px ${(t * 9) % 26}px`,
        }}
      />
      {/* lingkaran poster */}
      <div style={{ position: "absolute", right: -260, top: -300, width: 760, height: 760, borderRadius: "50%", border: `54px solid ${pal.accent}`, opacity: 0.92, transform: `rotate(${t * 4}deg) scale(${1 + stamp * 0.015})` }} />
      <div style={{ position: "absolute", right: 150, bottom: 130, width: 190, height: 190, borderRadius: "50%", background: pal.accent, opacity: 0.95 }} />
      {/* nomor section raksasa */}
      <div style={{ position: "absolute", right: 56, top: 210, fontSize: 430, fontWeight: 900, lineHeight: 1, color: "transparent", WebkitTextStroke: `3px ${pal.soft}`, transform: "scaleX(0.8)" }}>
        {String(info.ordinal).padStart(2, "0")}
      </div>

      {/* header poster */}
      <div style={{ position: "absolute", left: 118, right: 118, top: 74, display: "flex", justifyContent: "space-between", alignItems: "flex-start", color: pal.ink }}>
        <div>
          <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: 7, textTransform: "uppercase" }}>{titleOf(data)}</div>
          <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: 5, marginTop: 8, opacity: 0.75 }}>ENGLISH NASHEED — VOCALS ONLY</div>
        </div>
        <div style={{ background: pal.accent, color: info.section === "chorus" ? "#fff6e8" : pal.bg, fontSize: 28, fontWeight: 900, letterSpacing: 6, padding: "12px 22px", textTransform: "uppercase", transform: "rotate(2deg)", boxShadow: `8px 8px 0 ${pal.ink}` }}>
          {info.section}
        </div>
      </div>
      <div style={{ position: "absolute", left: 118, right: 118, top: 218, height: 7, background: pal.ink }} />

      {prevLine && renderLine(prevLine, "prev")}
      {line && outroP < 0.6 && renderLine(line, "current")}

      {/* footer poster */}
      <div style={{ position: "absolute", left: 118, right: 118, bottom: 86, display: "flex", justifyContent: "space-between", color: pal.ink, fontSize: 23, fontWeight: 800, letterSpacing: 5 }}>
        <div>NO MUSIC · PURE VOCALS</div>
        <div>{String(Math.min(lines.length, Math.max(1, idx + 1))).padStart(2, "0")} / {lines.length}</div>
      </div>
      <div style={{ position: "absolute", left: 118, right: 118, bottom: 58, height: 10, background: pal.soft }}>
        <div style={{ width: `${clamp01(t / data.duration) * 100}%`, height: "100%", background: pal.accent }} />
      </div>

      {introP > 0.01 && (
        <div style={{ position: "absolute", inset: 0, background: "#173f35", opacity: introP, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 118px", zIndex: 10 }}>
          <div style={{ color: "#e9b44c", fontSize: 30, fontWeight: 900, letterSpacing: 10 }}>NASHEED · VOCALS ONLY</div>
          <div style={{ color: "#f3ead8", fontSize: 170, fontWeight: 900, lineHeight: 0.95, textTransform: "uppercase", transform: "scaleX(0.78)", transformOrigin: "left center", width: "128%", marginTop: 26 }}>
            {titleOf(data)}
          </div>
          <div style={{ width: 420, height: 14, background: "#c8461b", marginTop: 44 }} />
        </div>
      )}
      {outroP > 0.01 && (
        <div style={{ position: "absolute", inset: 0, background: "#26221a", opacity: outroP, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 118px", zIndex: 10 }}>
          <div style={{ color: "#f3ead8", fontSize: 158, fontWeight: 900, lineHeight: 0.95, textTransform: "uppercase", transform: "scaleX(0.78)", transformOrigin: "left center", width: "128%" }}>
            {titleOf(data)}
          </div>
          <div style={{ color: "#e9b44c", fontSize: 29, fontWeight: 900, letterSpacing: 10, marginTop: 36 }}>VOCALS ONLY · NO MUSIC</div>
        </div>
      )}
      <Grain opacity={0.05} />
    </AbsoluteFill>
  );
};

/* =====================================================================
   VARIAN B3 — COSMIC FLYTHROUGH
   Starfield warp + nebula, kata melayang berlapis kedalaman, kamera
   terbang melewati baris demi baris, kata aktif terdekat menyala.
   ===================================================================== */

const B3_PAL: Record<string, { accent: string; glow: string; nebula: string[] }> = {
  verse: { accent: "#7dd3fc", glow: "rgba(125,211,252,", nebula: ["rgba(30,64,175,0.55)", "rgba(88,28,135,0.45)"] },
  "pre-chorus": { accent: "#c4b5fd", glow: "rgba(196,181,253,", nebula: ["rgba(109,40,217,0.55)", "rgba(30,64,175,0.45)"] },
  chorus: { accent: "#fda4af", glow: "rgba(253,164,175,", nebula: ["rgba(190,24,93,0.5)", "rgba(124,58,237,0.5)"] },
  bridge: { accent: "#6ee7b7", glow: "rgba(110,231,183,", nebula: ["rgba(6,95,70,0.5)", "rgba(30,64,175,0.45)"] },
  outro: { accent: "#fde68a", glow: "rgba(253,230,138,", nebula: ["rgba(180,83,9,0.45)", "rgba(88,28,135,0.45)"] },
};

export const CosmicFlythrough: React.FC<{ data: SongData }> = ({ data }) => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const lines = useMemo(() => lyricLines(data), [data]);
  const idx = currentIndex(lines, t);
  const line = idx >= 0 ? lines[idx] : null;
  const prevLine = idx > 0 ? lines[idx - 1] : null;
  const nextLine = idx >= 0 && idx + 1 < lines.length ? lines[idx + 1] : null;
  const { section, start: sectionStart } = sectionInfo(lines, idx);
  const pal = B3_PAL[section] ?? B3_PAL.verse;
  const isChorus = section === "chorus";
  const introP = 1 - smooth((t - (data.firstWordStart - 0.9)) / 0.9);
  const outroP = smooth((t - (data.lastWordEnd + 0.8)) / 1.2);
  const sinceWord = t - activeWordStart(line, t);
  const pulse = Math.exp(-Math.max(0, sinceWord) * 5);

  // progres kamera di dalam baris aktif: dorongan maju terus
  const lineStart = line ? line.words[0].start - 0.3 : 0;
  const lineEnd = line ? (lines[idx + 1]?.words[0].start ?? data.lastWordEnd + 1.6) : 1;
  const camP = line ? easeInOut((t - lineStart) / Math.max(0.8, lineEnd - lineStart)) : 0;

  const stars = useMemo(() => {
    const rnd = mulberry32(20261205);
    return Array.from({ length: 130 }, () => ({
      angle: rnd() * Math.PI * 2,
      radius: 0.06 + rnd() * 0.94,
      speed: 0.05 + rnd() * 0.11,
      size: 1 + rnd() * 2.6,
      ph: rnd(),
    }));
  }, []);
  const motes = useMemo(() => {
    const rnd = mulberry32(555);
    return Array.from({ length: 34 }, () => ({ x: rnd(), y: rnd(), s: 2 + rnd() * 5, sp: 0.01 + rnd() * 0.025, ph: rnd() * 6.28 }));
  }, []);

  const renderWords = (l: Line, depth: "current" | "next" | "prev") => (
    <div
      style={{
        textAlign: "center",
        fontSize: fontForLine(l, isChorus && depth === "current" ? 118 : 104, 33),
        lineHeight: 1.16,
        fontWeight: 900,
        letterSpacing: -1,
        maxWidth: 1580,
        transformStyle: "preserve-3d",
      }}
    >
      {l.words.map((w, wi) => {
        const st = wordState(l, wi, t);
        const mid = (l.words.length - 1) / 2;
        const zBase = depth === "current" ? (wi - mid) * 14 : 0;
        const activeBoost = depth === "current" && st.active ? 90 : 0;
        return (
          <span key={wi}>
            {wi > 0 ? " " : ""}
            <span
              style={{
                display: "inline-block",
                color:
                  depth !== "current"
                    ? "rgba(219,234,254,0.5)"
                    : st.active
                      ? "#ffffff"
                      : st.sung
                        ? "rgba(240,249,255,0.97)"
                        : "rgba(191,219,254,0.15)",
                transform: `translate3d(0, ${depth === "current" && st.active ? -14 : st.started ? (1 - Math.min(1, st.pop)) * -28 : 18}px, ${zBase + activeBoost}px) rotateY(${(wi - mid) * 3.2}deg) scale(${depth === "current" && st.active ? 1.18 : 1})`,
                textShadow:
                  depth === "current" && st.active
                    ? `0 0 18px ${pal.glow}1), 0 0 58px ${pal.glow}0.85), 0 0 140px ${pal.glow}0.55)`
                    : depth === "current" && st.sung
                      ? `0 0 22px ${pal.glow}0.3)`
                      : "none",
                WebkitTextStroke: depth === "current" && st.active ? `2px ${pal.accent}` : undefined,
                margin: depth === "current" && st.active ? "0 10px" : "0",
              }}
            >
              {w.text}
            </span>
          </span>
        );
      })}
    </div>
  );

  return (
    <AbsoluteFill style={{ background: "radial-gradient(130% 100% at 50% 115%, #172554 0%, #070b24 48%, #02030d 100%)", fontFamily: "'Noto Sans', sans-serif", overflow: "hidden", perspective: 1100 }}>
      <AudioTrack data={data} t={t} />

      {/* nebula */}
      {pal.nebula.map((c, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: `${i === 0 ? 4 + Math.sin(t * 0.06) * 5 : 52 + Math.cos(t * 0.05) * 5}%`,
            top: `${i === 0 ? -24 : 34}%`,
            width: 1150, height: 820, borderRadius: "50%",
            background: `radial-gradient(ellipse at center, ${c} 0%, transparent 68%)`,
            filter: "blur(30px)",
            transform: `rotate(${i === 0 ? -16 : 20}deg) scale(${1 + pulse * 0.05})`,
          }}
        />
      ))}
      {/* planet + cincin */}
      <div style={{ position: "absolute", right: 150, top: 92, width: 150, height: 150, borderRadius: "50%", background: "radial-gradient(circle at 34% 32%, #fef9c3, #fbbf24 42%, #b45309 78%, #451a03)", boxShadow: `0 0 80px ${pal.glow}0.45)` }} />
      <div style={{ position: "absolute", right: 92, top: 150, width: 270, height: 54, borderRadius: "50%", border: `7px solid ${pal.glow}0.55)`, transform: "rotate(-14deg)" }} />
      {/* bulan kecil */}
      <div style={{ position: "absolute", left: 170, top: 120, width: 54, height: 54, borderRadius: "50%", background: "radial-gradient(circle at 38% 36%, #ffffff, #cbd5e1 65%, #64748b)", boxShadow: "0 0 44px rgba(226,232,240,0.55)" }} />

      {/* starfield warp: bintang bergerak keluar dari pusat */}
      {stars.map((s, i) => {
        const warp = (s.ph + t * s.speed * (isChorus ? 1.7 : 1)) % 1;
        const r = (0.04 + warp * warp * 1.05) * 1180 * s.radius;
        const x = width / 2 + Math.cos(s.angle) * r * 1.45;
        const y = height / 2 + Math.sin(s.angle) * r * 0.82;
        const len = 4 + warp * (isChorus ? 54 : 34);
        return (
          <div
            key={i}
            style={{
              position: "absolute", left: x, top: y, width: len, height: Math.max(1.4, s.size * (0.5 + warp)),
              borderRadius: 3, background: `linear-gradient(90deg, transparent, ${pal.accent})`,
              opacity: 0.12 + warp * 0.75,
              transform: `rotate(${(s.angle * 180) / Math.PI}deg)`,
              transformOrigin: "0 50%",
            }}
          />
        );
      })}
      {motes.map((m, i) => {
        const y = (1 - ((m.y + t * m.sp) % 1.12)) * height;
        return <div key={i} style={{ position: "absolute", left: m.x * width + Math.sin(t * 0.55 + m.ph) * 30, top: y, width: m.s, height: m.s, borderRadius: "50%", background: pal.accent, opacity: 0.42, boxShadow: `0 0 13px ${pal.glow}0.85)` }} />;
      })}

      {/* jejak cahaya section */}
      {clamp01((t - sectionStart) / 1.2) < 1 && t > data.firstWordStart && (
        <div style={{ position: "absolute", left: "50%", top: "50%", width: 300 + clamp01((t - sectionStart) / 1.2) * 1700, height: 300 + clamp01((t - sectionStart) / 1.2) * 1700, transform: "translate(-50%,-50%)", borderRadius: "50%", border: `3px solid ${pal.glow}${0.45 * (1 - clamp01((t - sectionStart) / 1.2))})` }} />
      )}

      <div style={{ position: "absolute", top: 54, left: 0, right: 0, textAlign: "center", color: pal.accent, fontSize: 27, fontWeight: 900, letterSpacing: 12, textTransform: "uppercase", textShadow: `0 0 26px ${pal.glow}0.9)`, zIndex: 12 }}>
        {section}
      </div>

      {/* lapisan kedalaman lirik */}
      <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d" }}>
        {nextLine && outroP < 0.4 && (
          <div
            style={{
              position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
              padding: "0 220px 330px", opacity: 0.34,
              transform: `translate3d(0, ${-70 - camP * 40}px, ${-560 + camP * 210}px) scale(0.72)`,
              filter: "blur(5px)",
            }}
          >
            {renderWords(nextLine, "next")}
          </div>
        )}
        {prevLine && (
          <div
            style={{
              position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
              padding: "0 90px",
              opacity: Math.max(0, 0.5 - camP * 0.85),
              transform: `translate3d(${(idx % 2 ? -1 : 1) * camP * 520}px, ${camP * 190}px, ${260 + camP * 620}px) scale(${1.25 + camP * 0.9})`,
              filter: `blur(${4 + camP * 13}px)`,
            }}
          >
            {renderWords(prevLine, "prev")}
          </div>
        )}
        {line && outroP < 0.6 && (
          <div
            style={{
              position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
              padding: "0 140px 40px",
              transform: `translate3d(${Math.sin(t * 0.42) * 18}px, ${Math.cos(t * 0.36) * 12}px, ${-130 + camP * 190}px) rotateY(${Math.sin(t * 0.3) * 2.4}deg) scale(${0.96 + camP * 0.1 + pulse * (isChorus ? 0.018 : 0.007)})`,
              transformStyle: "preserve-3d",
            }}
          >
            {renderWords(line, "current")}
          </div>
        )}
      </div>

      {introP > 0.01 && (
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", opacity: introP, transform: `scale(${1.06 - introP * 0.06})`, zIndex: 15 }}>
          <div style={{ color: pal.accent, fontSize: 29, fontWeight: 900, letterSpacing: 13 }}>NASHEED · VOCALS ONLY</div>
          <div style={{ color: "#fff", fontSize: 122, fontWeight: 900, textAlign: "center", lineHeight: 1.05, padding: "0 150px", textShadow: `0 0 36px ${pal.glow}0.9), 0 0 140px ${pal.glow}0.55)` }}>{titleOf(data)}</div>
        </div>
      )}
      {outroP > 0.01 && (
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", opacity: outroP, transform: `translateY(${(1 - outroP) * 36}px) scale(${0.97 + outroP * 0.03})`, zIndex: 15 }}>
          <div style={{ color: "#fff", fontSize: 110, fontWeight: 900, textAlign: "center", lineHeight: 1.05, padding: "0 150px", textShadow: `0 0 36px ${pal.glow}0.9), 0 0 150px ${pal.glow}0.55)` }}>{titleOf(data)}</div>
          <div style={{ color: pal.accent, fontSize: 28, fontWeight: 900, letterSpacing: 11, marginTop: 24 }}>VOCALS ONLY · NO MUSIC</div>
        </div>
      )}

      <div style={{ position: "absolute", left: 90, right: 90, bottom: 44, height: 5, borderRadius: 3, background: "rgba(255,255,255,0.14)", zIndex: 20 }}>
        <div style={{ width: `${clamp01(t / data.duration) * 100}%`, height: "100%", borderRadius: 3, background: pal.accent, boxShadow: `0 0 17px ${pal.glow}0.9)` }} />
      </div>
      <Grain opacity={0.03} />
      <Vignette strength={0.44} />
    </AbsoluteFill>
  );
};
