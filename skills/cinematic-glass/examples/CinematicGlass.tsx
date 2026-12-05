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

type Token = { text: string; cls: string };
type Line = SongData["lines"][number];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const smooth = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const easeOutBack = (x: number) => {
  const c = clamp01(x);
  return 1 + 2.2 * Math.pow(c - 1, 3) + 1.2 * Math.pow(c - 1, 2);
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
  const [handle] = useState(() => delayRender("load yt fonts"));
  useEffect(() => {
    const faces = [
      new FontFace("JetBrains Mono", `url(${staticFile("fonts/JetBrainsMono-Regular.ttf")})`),
      new FontFace("JetBrains Mono", `url(${staticFile("fonts/JetBrainsMono-Bold.ttf")})`, { weight: "700" }),
      new FontFace("JetBrains Mono", `url(${staticFile("fonts/JetBrainsMono-Italic.ttf")})`, { style: "italic" }),
      new FontFace("Noto Sans", `url(${staticFile("fonts/NotoSans-Bold.ttf")})`, { weight: "700" }),
      new FontFace("Noto Sans", `url(${staticFile("fonts/NotoSans-ExtraBold.ttf")})`, { weight: "800" }),
      new FontFace("Noto Sans", `url(${staticFile("fonts/NotoSans-Black.ttf")})`, { weight: "900" }),
      new FontFace("Noto Serif", `url(${staticFile("fonts/NotoSerif-Regular.ttf")})`),
      new FontFace("Noto Serif", `url(${staticFile("fonts/NotoSerif-Bold.ttf")})`, { weight: "700" }),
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

const codeLinesOf = (data: SongData) => data.lines.filter((l) => l.words.length > 0);

function currentCodeIndex(lines: Line[], t: number) {
  let idx = -1;
  lines.forEach((l, i) => {
    if (l.words[0].start - 0.28 <= t) idx = i;
  });
  return idx;
}

function wordState(line: Line, wi: number, t: number) {
  const w = line.words[wi];
  const next = line.words[wi + 1];
  let hlEnd = w.end + 0.1;
  if (next && next.start - w.end < 0.75) hlEnd = next.start;
  return {
    active: t >= w.start - 0.02 && t <= hlEnd,
    sung: t > hlEnd,
    pop: easeOutBack((t - w.start) / 0.24),
    started: t >= w.start - 0.02,
  };
}

const Grain: React.FC<{ opacity?: number }> = ({ opacity = 0.045 }) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute",
        inset: -120,
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='240' height='240' filter='url(%23n)' opacity='0.6'/%3E%3C/svg%3E")`,
        opacity,
        transform: `translate(${(frame * 41) % 100}px, ${(frame * 59) % 100}px)`,
        pointerEvents: "none",
      }}
    />
  );
};

const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.52 }) => (
  <div
    style={{
      position: "absolute",
      inset: 0,
      background: `radial-gradient(92% 78% at 50% 46%, transparent 54%, rgba(0,0,0,${strength}) 100%)`,
      pointerEvents: "none",
    }}
  />
);

/* ============================================================
   MODEL C — Cinematic Glass (fajar prosedural)
   ============================================================ */

export const CinematicGlass: React.FC<{ data: SongData }> = ({ data }) => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const lines = useMemo(() => codeLinesOf(data), [data]);
  const idx = currentCodeIndex(lines, t);
  const line = idx >= 0 ? lines[idx] : lines[0];
  const prevLine = idx > 0 ? lines[idx - 1] : null;
  const nextLine = idx >= 0 && idx < lines.length - 1 ? lines[idx + 1] : null;
  const dawn = clamp01(t / data.duration);
  const sunY = lerp(800, 452, smooth(dawn));
  const introP = 1 - smooth((t - (data.firstWordStart - 1.0)) / 1.0);
  const outroP = smooth((t - (data.lastWordEnd + 0.9)) / 1.3);
  const cardP = smooth((t - 0.5) / 1.1) * (1 - outroP * 0.92);

  const dust = useMemo(() => {
    const rnd = mulberry32(20261205);
    return Array.from({ length: 58 }, () => ({ x: rnd(), y: rnd(), s: 1.6 + rnd() * 4.2, sp: 0.005 + rnd() * 0.014, ph: rnd() * Math.PI * 2 }));
  }, []);
  const birds = useMemo(() => {
    const rnd = mulberry32(555);
    return Array.from({ length: 7 }, (_, i) => ({ off: rnd(), y: 120 + rnd() * 190, s: 0.7 + rnd() * 0.8, sp: 0.008 + rnd() * 0.007, ph: rnd() * Math.PI * 2, i }));
  }, []);

  const entryP = easeOut((t - (line.words[0].start - 0.3)) / 0.75);
  const chars = line.words.map((w) => w.text).join(" ").length;
  const fontSize = chars > 34 ? 58 : chars > 27 ? 66 : 74;
  const lineProg = clamp01((t - line.words[0].start) / Math.max(0.4, line.words[line.words.length - 1].end - line.words[0].start));

  const smallLine = (l: Line | null, blur: number, opacity: number) =>
    l ? (
      <div style={{ fontFamily: "'Noto Serif', serif", fontSize: 35, color: `rgba(255,244,220,${opacity})`, textAlign: "center", filter: blur ? `blur(${blur}px)` : undefined, lineHeight: 1.3, padding: "0 60px" }}>
        {l.words.map((w) => w.text).join(" ")}
      </div>
    ) : (
      <div style={{ height: 46 }} />
    );

  return (
    <AbsoluteFill style={{ background: "#0b1026", fontFamily: "'Noto Sans', sans-serif", overflow: "hidden" }}>
      <AudioTrack data={data} t={t} />

      {/* langit: malam -> fajar */}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, #070d24 0%, #101a3d 42%, #27335e 72%, #3d3a5e 100%)" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, #1d2a52 0%, #4a4a7d 34%, #b06a7a 58%, #f2a65a 82%, #ffd9a0 100%)", opacity: 0.25 + dawn * 0.75 }} />
      {/* bintang memudar */}
      {dust.slice(0, 34).map((d, i) => (
        <div key={i} style={{ position: "absolute", left: d.x * width, top: d.y * height * 0.55, width: d.s * 0.7, height: d.s * 0.7, borderRadius: "50%", background: "#fff7e0", opacity: (1 - dawn) * (0.35 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.6 + d.ph))) }} />
      ))}

      {/* matahari terbit + sinar */}
      <div style={{ position: "absolute", left: "50%", top: sunY, width: 1500, height: 1500, transform: `translate(-50%,-50%) rotate(${t * 1.6}deg)`, background: "repeating-conic-gradient(from 0deg, rgba(255,205,130,0.13) 0deg 5deg, transparent 5deg 14deg)", borderRadius: "50%", opacity: 0.35 + dawn * 0.65, WebkitMaskImage: "radial-gradient(circle, black 0%, transparent 62%)", maskImage: "radial-gradient(circle, black 0%, transparent 62%)" }} />
      <div style={{ position: "absolute", left: "50%", top: sunY, width: 640, height: 640, transform: "translate(-50%,-50%)", borderRadius: "50%", background: "radial-gradient(circle, rgba(255,236,190,0.95) 0%, rgba(255,190,110,0.55) 34%, rgba(255,150,90,0.18) 58%, transparent 74%)" }} />
      <div style={{ position: "absolute", left: "50%", top: sunY, width: 168, height: 168, transform: "translate(-50%,-50%)", borderRadius: "50%", background: "radial-gradient(circle at 42% 38%, #fffbe9, #ffe3ae 55%, #ffb26b)", boxShadow: "0 0 90px rgba(255,205,130,0.85), 0 0 240px rgba(255,170,100,0.5)" }} />

      {/* burung */}
      {birds.map((b) => {
        const x = (((b.off + t * b.sp) % 1.25) - 0.12) * width;
        const flap = Math.sin(t * 6 + b.ph) * 7;
        return (
          <svg key={b.i} width={54 * b.s} height={26 * b.s} style={{ position: "absolute", left: x, top: b.y + Math.sin(t * 0.8 + b.ph) * 12, opacity: 0.55 }}>
            <path d={`M2 ${16 + flap} Q 14 ${2 + flap} 27 15 Q 40 ${2 + flap} 52 ${16 + flap}`} stroke="#1c2340" strokeWidth={3.4} fill="none" strokeLinecap="round" />
          </svg>
        );
      })}

      {/* pegunungan + kabut */}
      <svg width={width} height={460} style={{ position: "absolute", left: 0, bottom: 0 }}>
        <path d="M0 300 L240 170 L430 268 L660 128 L900 262 L1140 150 L1380 278 L1600 176 L1920 292 L1920 460 L0 460 Z" fill="rgba(38,44,82,0.72)" />
        <path d="M0 368 L300 258 L560 348 L840 232 L1120 352 L1420 262 L1680 356 L1920 282 L1920 460 L0 460 Z" fill="rgba(20,24,52,0.9)" />
        <path d="M0 430 L360 348 L760 424 L1180 340 L1560 428 L1920 368 L1920 460 L0 460 Z" fill="#0d1128" />
      </svg>
      {[0, 1].map((i) => (
        <div key={i} style={{ position: "absolute", left: -300 + Math.sin(t * 0.05 + i * 2.4) * 160, bottom: 92 + i * 96, width: 2500, height: 120, background: "radial-gradient(ellipse at center, rgba(255,225,190,0.20) 0%, transparent 70%)", filter: "blur(18px)" }} />
      ))}

      {/* debu cahaya */}
      {dust.map((d, i) => {
        const y = (1 - ((d.y + t * d.sp) % 1.1)) * height;
        return <div key={i} style={{ position: "absolute", left: d.x * width + Math.sin(t * 0.45 + d.ph) * 34, top: y, width: d.s, height: d.s, borderRadius: "50%", background: "#ffe9bf", opacity: 0.5, boxShadow: "0 0 12px rgba(255,220,160,0.85)" }} />;
      })}

      {/* kartu kaca */}
      <div
        style={{
          position: "absolute", left: "50%", top: "50%", width: 1420, height: 578,
          transform: `translate(-50%,-50%) translate(${Math.sin(t * 0.32) * 10}px, ${Math.cos(t * 0.27) * 8 + (1 - cardP) * 40}px) scale(${0.96 + cardP * 0.04})`,
          opacity: cardP,
          background: "linear-gradient(155deg, rgba(255,255,255,0.15) 0%, rgba(255,255,255,0.06) 42%, rgba(255,214,170,0.10) 100%)",
          border: "1px solid rgba(255,240,214,0.38)",
          borderRadius: 38,
          boxShadow: "0 44px 120px rgba(5,8,28,0.55), inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -30px 70px rgba(255,190,120,0.10)",
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          padding: "44px 70px",
        }}
      >
        <div style={{ color: "rgba(255,226,180,0.92)", fontSize: 24, fontWeight: 800, letterSpacing: 9, textTransform: "uppercase", marginBottom: 26 }}>
          {line.section ?? "verse"}
        </div>
        {smallLine(prevLine, 2.6, 0.4)}
        <div
          style={{
            fontFamily: "'Noto Serif', serif", fontWeight: 700, fontSize, lineHeight: 1.24,
            textAlign: "center", margin: "30px 0", maxWidth: 1260,
            opacity: 0.25 + entryP * 0.75,
            transform: `translateY(${(1 - entryP) * 26}px) scale(${0.985 + entryP * 0.015})`,
            filter: entryP < 1 ? `blur(${(1 - entryP) * 9}px)` : undefined,
          }}
        >
          {line.words.map((w, wi) => {
            const st = wordState(line, wi, t);
            return (
              <span key={wi}>
                {wi > 0 ? " " : ""}
                <span
                  style={{
                    display: "inline-block",
                    color: st.active ? "#ffe9a8" : st.sung ? "#fff8ea" : "rgba(255,246,228,0.42)",
                    transform: st.active ? "scale(1.1) translateY(-3px)" : "scale(1)",
                    margin: st.active ? "0 6px" : "0",
                    textShadow: st.active
                      ? "0 0 22px rgba(255,205,110,0.95), 0 0 64px rgba(255,180,90,0.65), 0 2px 14px rgba(60,30,0,0.45)"
                      : "0 2px 16px rgba(20,16,50,0.5)",
                  }}
                >
                  {w.text}
                </span>
              </span>
            );
          })}
        </div>
        {smallLine(nextLine, 3.4, 0.32)}
        <div style={{ width: 520, height: 4, borderRadius: 2, background: "rgba(255,240,214,0.22)", marginTop: 34 }}>
          <div style={{ width: `${lineProg * 100}%`, height: "100%", borderRadius: 2, background: "linear-gradient(90deg, #f2a65a, #ffe9a8)", boxShadow: "0 0 14px rgba(255,205,110,0.8)" }} />
        </div>
      </div>

      {/* judul intro sinematik */}
      {introP > 0.01 && (
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", opacity: introP }}>
          <div style={{ color: "rgba(255,226,180,0.95)", fontSize: 27, fontWeight: 800, letterSpacing: 14 }}>NASHEED · VOCALS ONLY</div>
          <div style={{ fontFamily: "'Noto Serif', serif", color: "#fff8ea", fontSize: 112, fontWeight: 700, textAlign: "center", lineHeight: 1.08, padding: "18px 150px 0", letterSpacing: 1 + (1 - introP) * 3, textShadow: "0 8px 54px rgba(10,10,40,0.75), 0 0 70px rgba(255,205,130,0.4)" }}>{titleOf(data)}</div>
          <div style={{ width: 300 * introP, height: 2, background: "linear-gradient(90deg, transparent, #ffe9a8, transparent)", marginTop: 34 }} />
        </div>
      )}
      {/* judul outro */}
      {outroP > 0.01 && (
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", opacity: outroP, transform: `translateY(${(1 - outroP) * 30}px)` }}>
          <div style={{ fontFamily: "'Noto Serif', serif", color: "#fff8ea", fontSize: 104, fontWeight: 700, textAlign: "center", lineHeight: 1.08, padding: "0 150px", textShadow: "0 8px 54px rgba(10,10,40,0.75), 0 0 80px rgba(255,205,130,0.5)" }}>{titleOf(data)}</div>
          <div style={{ color: "rgba(255,226,180,0.95)", fontSize: 26, fontWeight: 800, letterSpacing: 12, marginTop: 26 }}>VOCALS ONLY · NO MUSIC</div>
        </div>
      )}

      <Grain opacity={0.03} />
      <Vignette strength={0.36} />
    </AbsoluteFill>
  );
};
