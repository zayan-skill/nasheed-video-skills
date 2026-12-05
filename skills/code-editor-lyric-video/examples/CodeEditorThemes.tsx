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

/* ============================================================
   MODEL A1–A5 — Code Editor, lima tema editor berbeda.
   Lirik sebagai baris kode, highlight kata aktif mengikuti
   vokal, kamera punch-in zoom ke kata aktif, typing cursor,
   autocomplete popup, reveal akhir zoom-out file penuh.
   ============================================================ */

type Token = { text: string; cls: string };
type Line = SongData["lines"][number];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const smooth = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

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
  const [handle] = useState(() => delayRender("load code theme fonts"));
  useEffect(() => {
    const faces = [
      new FontFace("JetBrains Mono", `url(${staticFile("fonts/JetBrainsMono-Regular.ttf")})`),
      new FontFace("JetBrains Mono", `url(${staticFile("fonts/JetBrainsMono-Bold.ttf")})`, { weight: "700" }),
      new FontFace("JetBrains Mono", `url(${staticFile("fonts/JetBrainsMono-Italic.ttf")})`, { style: "italic" }),
      new FontFace("Noto Sans", `url(${staticFile("fonts/NotoSans-Bold.ttf")})`, { weight: "700" }),
      new FontFace("Noto Sans", `url(${staticFile("fonts/NotoSans-ExtraBold.ttf")})`, { weight: "800" }),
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

function wordState(line: Line, wi: number, t: number) {
  const w = line.words[wi];
  const next = line.words[wi + 1];
  let hlEnd = w.end + 0.1;
  if (next && next.start - w.end < 0.75) hlEnd = next.start;
  return { active: t >= w.start - 0.02 && t <= hlEnd };
}

type Theme = {
  name: string;
  bg: string;
  glow: string;
  frameBg: string;
  frameBorder: string;
  chromeBg: string;
  tabActiveBg: string;
  tabText: string;
  sidebarBg: string;
  sidebarText: string;
  sidebarDim: string;
  sidebarActiveBg: string;
  border: string;
  statusBg: string;
  statusText: string;
  statusDim: string;
  syntax: Record<string, string>;
  accent: string;
  accentText: string;
  accentGlow: string; // rgba prefix, e.g. "rgba(86,156,214,"
  lineActiveBg: string;
  gutter: string;
  gutterActive: string;
  titleColor: string;
  subtitleColor: string;
  popupBg: string;
  popupBorder: string;
  popupActiveBg: string;
  popupText: string;
  popupDim: string;
  particleHue: number;
  particleSat: number;
  light?: boolean;
  terminal?: boolean;
  activityBar?: boolean;
  explorerLabel: string;
  statusRight: string;
};

const THEMES: Record<string, Theme> = {
  // A1 — VS Code Dark+
  vscode: {
    name: "VS Code Dark+",
    bg: "radial-gradient(120% 95% at 50% 40%, #16202e 0%, #0b1119 58%, #05080d 100%)",
    glow: "radial-gradient(circle, rgba(0,122,204,0.20) 0%, rgba(0,122,204,0.05) 48%, transparent 72%)",
    frameBg: "linear-gradient(165deg, #1e1e1e 0%, #1a1a1a 60%, #161616 100%)",
    frameBorder: "#333333",
    chromeBg: "#181818",
    tabActiveBg: "#1e1e1e",
    tabText: "#cccccc",
    sidebarBg: "#181818",
    sidebarText: "#cccccc",
    sidebarDim: "#858585",
    sidebarActiveBg: "rgba(0,122,204,0.28)",
    border: "#2b2b2b",
    statusBg: "#007acc",
    statusText: "#ffffff",
    statusDim: "rgba(255,255,255,0.75)",
    syntax: { comment: "#6a9955", keyword: "#569cd6", funcname: "#dcdcaa", subject: "#9cdcfe", method: "#dcdcaa", string: "#ce9178", punct: "#d4d4d4" },
    accent: "#569cd6",
    accentText: "#0a1622",
    accentGlow: "rgba(86,156,214,",
    lineActiveBg: "linear-gradient(90deg, rgba(86,156,214,0.16), rgba(86,156,214,0.03) 72%, transparent)",
    gutter: "#858585",
    gutterActive: "#c6c6c6",
    titleColor: "#f2f6fb",
    subtitleColor: "#569cd6",
    popupBg: "#252526",
    popupBorder: "#454545",
    popupActiveBg: "rgba(0,122,204,0.45)",
    popupText: "#e8e8e8",
    popupDim: "#9a9a9a",
    particleHue: 205,
    particleSat: 85,
    activityBar: true,
    explorerLabel: "EXPLORER",
    statusRight: "JavaScript",
  },
  // A2 — Dracula
  dracula: {
    name: "Dracula",
    bg: "radial-gradient(120% 95% at 50% 40%, #342a4d 0%, #211c33 58%, #120e20 100%)",
    glow: "radial-gradient(circle, rgba(189,147,249,0.22) 0%, rgba(255,121,198,0.07) 48%, transparent 72%)",
    frameBg: "linear-gradient(165deg, #282a36 0%, #242632 60%, #1e202b 100%)",
    frameBorder: "#44475a",
    chromeBg: "#21222c",
    tabActiveBg: "#282a36",
    tabText: "#f8f8f2",
    sidebarBg: "#21222c",
    sidebarText: "#f8f8f2",
    sidebarDim: "#6272a4",
    sidebarActiveBg: "rgba(189,147,249,0.22)",
    border: "#343746",
    statusBg: "#bd93f9",
    statusText: "#282a36",
    statusDim: "rgba(40,42,54,0.72)",
    syntax: { comment: "#6272a4", keyword: "#ff79c6", funcname: "#50fa7b", subject: "#f8f8f2", method: "#8be9fd", string: "#f1fa8c", punct: "#f8f8f2" },
    accent: "#ff79c6",
    accentText: "#2b1030",
    accentGlow: "rgba(255,121,198,",
    lineActiveBg: "linear-gradient(90deg, rgba(255,121,198,0.15), rgba(189,147,249,0.04) 72%, transparent)",
    gutter: "#6272a4",
    gutterActive: "#bd93f9",
    titleColor: "#f8f8f2",
    subtitleColor: "#bd93f9",
    popupBg: "#282a36",
    popupBorder: "#44475a",
    popupActiveBg: "rgba(189,147,249,0.38)",
    popupText: "#f8f8f2",
    popupDim: "#6272a4",
    particleHue: 320,
    particleSat: 90,
    explorerLabel: "EXPLORER",
    statusRight: "Dracula",
  },
  // A3 — Monokai
  monokai: {
    name: "Monokai",
    bg: "radial-gradient(120% 95% at 50% 40%, #33301f 0%, #1f1d14 58%, #100e08 100%)",
    glow: "radial-gradient(circle, rgba(253,151,31,0.20) 0%, rgba(166,226,46,0.06) 48%, transparent 72%)",
    frameBg: "linear-gradient(165deg, #272822 0%, #23241e 60%, #1d1e19 100%)",
    frameBorder: "#49483e",
    chromeBg: "#1e1f1a",
    tabActiveBg: "#272822",
    tabText: "#f8f8f2",
    sidebarBg: "#1e1f1a",
    sidebarText: "#f8f8f2",
    sidebarDim: "#75715e",
    sidebarActiveBg: "rgba(253,151,31,0.22)",
    border: "#3e3d32",
    statusBg: "#fd971f",
    statusText: "#272822",
    statusDim: "rgba(39,40,34,0.72)",
    syntax: { comment: "#75715e", keyword: "#f92672", funcname: "#a6e22e", subject: "#f8f8f2", method: "#66d9ef", string: "#e6db74", punct: "#f8f8f2" },
    accent: "#a6e22e",
    accentText: "#1c2607",
    accentGlow: "rgba(166,226,46,",
    lineActiveBg: "linear-gradient(90deg, rgba(166,226,46,0.14), rgba(253,151,31,0.04) 72%, transparent)",
    gutter: "#75715e",
    gutterActive: "#e6db74",
    titleColor: "#f8f8f2",
    subtitleColor: "#fd971f",
    popupBg: "#272822",
    popupBorder: "#49483e",
    popupActiveBg: "rgba(253,151,31,0.38)",
    popupText: "#f8f8f2",
    popupDim: "#75715e",
    particleHue: 32,
    particleSat: 95,
    explorerLabel: "EXPLORER",
    statusRight: "Monokai",
  },
  // A4 — GitHub Light
  github: {
    name: "GitHub Light",
    bg: "radial-gradient(120% 95% at 50% 40%, #ffffff 0%, #eef2f7 58%, #dbe4ef 100%)",
    glow: "radial-gradient(circle, rgba(9,105,218,0.16) 0%, rgba(9,105,218,0.04) 48%, transparent 72%)",
    frameBg: "linear-gradient(165deg, #ffffff 0%, #fbfcfd 60%, #f6f8fa 100%)",
    frameBorder: "#d0d7de",
    chromeBg: "#f6f8fa",
    tabActiveBg: "#ffffff",
    tabText: "#1f2328",
    sidebarBg: "#f6f8fa",
    sidebarText: "#1f2328",
    sidebarDim: "#59636e",
    sidebarActiveBg: "rgba(9,105,218,0.13)",
    border: "#d8dee4",
    statusBg: "#0969da",
    statusText: "#ffffff",
    statusDim: "rgba(255,255,255,0.78)",
    syntax: { comment: "#59636e", keyword: "#cf222e", funcname: "#8250df", subject: "#953800", method: "#0550ae", string: "#0a3069", punct: "#1f2328" },
    accent: "#0969da",
    accentText: "#ffffff",
    accentGlow: "rgba(9,105,218,",
    lineActiveBg: "linear-gradient(90deg, rgba(9,105,218,0.13), rgba(9,105,218,0.02) 72%, transparent)",
    gutter: "#8c959f",
    gutterActive: "#0969da",
    titleColor: "#1f2328",
    subtitleColor: "#0969da",
    popupBg: "#ffffff",
    popupBorder: "#d0d7de",
    popupActiveBg: "rgba(9,105,218,0.16)",
    popupText: "#1f2328",
    popupDim: "#59636e",
    particleHue: 212,
    particleSat: 80,
    light: true,
    explorerLabel: "EXPLORER",
    statusRight: "GitHub Light",
  },
  // A5 — Terminal Hijau
  terminal: {
    name: "Terminal Hijau",
    bg: "radial-gradient(120% 95% at 50% 40%, #04140a 0%, #020a05 58%, #000402 100%)",
    glow: "radial-gradient(circle, rgba(51,255,102,0.16) 0%, rgba(51,255,102,0.04) 48%, transparent 72%)",
    frameBg: "linear-gradient(165deg, #031007 0%, #020c05 60%, #010803 100%)",
    frameBorder: "#14532d",
    chromeBg: "#020c05",
    tabActiveBg: "#04140a",
    tabText: "#7dff9e",
    sidebarBg: "#020c05",
    sidebarText: "#7dff9e",
    sidebarDim: "#2f7a45",
    sidebarActiveBg: "rgba(51,255,102,0.16)",
    border: "#0f3d20",
    statusBg: "#052e12",
    statusText: "#33ff66",
    statusDim: "#2f9e57",
    syntax: { comment: "#2f9e57", keyword: "#a6ffb8", funcname: "#33ff66", subject: "#baffc9", method: "#33ff66", string: "#7dff9e", punct: "#2f9e57" },
    accent: "#33ff66",
    accentText: "#02140a",
    accentGlow: "rgba(51,255,102,",
    lineActiveBg: "linear-gradient(90deg, rgba(51,255,102,0.14), rgba(51,255,102,0.02) 72%, transparent)",
    gutter: "#1f6b3a",
    gutterActive: "#33ff66",
    titleColor: "#baffc9",
    subtitleColor: "#33ff66",
    popupBg: "#031007",
    popupBorder: "#14532d",
    popupActiveBg: "rgba(51,255,102,0.30)",
    popupText: "#baffc9",
    popupDim: "#2f7a45",
    particleHue: 135,
    particleSat: 100,
    terminal: true,
    explorerLabel: "SESSIONS",
    statusRight: "bash",
  },
};

const LINE_H = 50;
const FONT = 34;
const CHAR = FONT * 0.6;
const GUTTER = 88;
const CODE_W = 1560;

const tokensLen = (tokens: Token[]) => tokens.reduce((a, x) => a + x.text.length, 0);
function sliceTokens(tokens: Token[], n: number): Token[] {
  const out: Token[] = [];
  let left = n;
  for (const tok of tokens) {
    if (left <= 0) break;
    out.push({ text: tok.text.slice(0, left), cls: tok.cls });
    left -= tok.text.length;
  }
  return out;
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

const ThemedEditor: React.FC<{ data: SongData; theme: Theme }> = ({ data, theme }) => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const lines = data.lines;
  const contentH = lines.length * LINE_H + 90;
  const activityW = theme.activityBar ? 66 : 0;
  const viewW = width - 72 - activityW - 292 - 92;
  const viewH = height - 60 - 64 - 42;
  const C = theme.syntax;

  let activeIdx = 0;
  lines.forEach((l, i) => {
    if (l.start <= t) activeIdx = i;
  });
  const codeOrdinal = useMemo(() => {
    let n = -1;
    return lines.map((l) => (l.words.length ? ++n : -1));
  }, [lines]);

  const targetFor = (i: number) => {
    const line = lines[i];
    const fy = 45 + i * LINE_H + LINE_H / 2;
    if (!line.words.length) return { fx: 600, fy, s: i < 2 ? 0.74 : 0.84 };
    let wi = line.words.findIndex((w) => t <= w.end + 0.1);
    if (wi < 0) wi = line.words.length - 1;
    const prefixLen = tokensLen(line.prefix ?? []);
    const before = line.words.slice(0, wi).reduce((a, w) => a + w.text.length + 1, 0);
    const fx = Math.max(430, Math.min(1130, GUTTER + (prefixLen + before + line.words[wi].text.length / 2) * CHAR));
    const ord = codeOrdinal[i];
    let s = 0.9;
    switch (line.section) {
      case "chorus":
        s = ord % 2 === 0 ? 1.42 : 0.96;
        break;
      case "pre-chorus":
        s = 1.08;
        break;
      case "bridge":
        s = 1.22;
        break;
      case "outro":
        s = 0.82;
        break;
      default:
        s = ord % 4 === 3 ? 1.3 : 0.9;
    }
    return { fx, fy, s };
  };

  const cur = targetFor(activeIdx);
  const prev = targetFor(Math.max(0, activeIdx - 1));
  const blendP = activeIdx === 0 ? 1 : easeOut((t - (lines[activeIdx].start - 0.18)) / 0.58);
  let fx = lerp(prev.fx, cur.fx, blendP);
  let fy = lerp(prev.fy, cur.fy, blendP);
  let scale = lerp(prev.s, cur.s, blendP);
  const punch = Math.sin(Math.PI * clamp01(blendP)) * Math.max(0, cur.s - prev.s) * 0.16;
  scale += punch;
  const lineProg = clamp01((t - lines[activeIdx].start) / Math.max(0.5, lines[activeIdx].end - lines[activeIdx].start));
  scale *= 1 + lineProg * 0.035;
  const zoomSpeed = Math.abs(cur.s - prev.s) * (blendP > 0 && blendP < 1 ? 1 : 0);

  const revealP = smooth((t - data.revealStart) / 2.8);
  const fitS = Math.min(viewW / CODE_W, viewH / contentH) * 0.99;
  fx = lerp(fx, CODE_W / 2, revealP);
  fy = lerp(fy, contentH / 2, revealP);
  scale = lerp(scale, fitS, revealP);

  const tx = viewW * 0.47 - fx * scale;
  const ty = viewH * 0.48 - fy * scale;
  const cursorBlink = t % 1.06 < 0.62 ? 1 : 0.12;
  const introP = smooth(t / 0.8);
  const titleP = smooth(t / 0.7) * (1 - smooth((t - 3.4) / 0.8));
  const outroP = smooth((t - (data.duration - 4.2)) / 1.1);

  const embers = useMemo(() => {
    const rnd = mulberry32(424242);
    return Array.from({ length: 46 }, (_, i) => ({
      x: rnd(), y: rnd(), size: i < 7 ? 16 + rnd() * 22 : 2 + rnd() * 5,
      speed: 0.008 + rnd() * 0.02, sway: 16 + rnd() * 34, phase: rnd() * Math.PI * 2, fg: i < 7,
    }));
  }, []);
  const rain = useMemo(() => {
    const rnd = mulberry32(13579);
    return Array.from({ length: 34 }, () => ({
      x: rnd(), y: rnd(), len: 70 + rnd() * 130, speed: 0.05 + rnd() * 0.06, op: 0.05 + rnd() * 0.09,
    }));
  }, []);

  const popup = data.popups.find((p) => t >= p.from && t <= p.until);
  const popupP = popup ? smooth((t - popup.from) / 0.18) : 0;
  const activeScreenY = 30 + 64 + ty + (45 + activeIdx * LINE_H + LINE_H) * scale;

  const TokenSpans: React.FC<{ tokens: Token[] }> = ({ tokens }) => (
    <>
      {tokens.map((tok, i) => (
        <span key={i} style={{ color: C[tok.cls] ?? C.subject, fontStyle: tok.cls === "comment" ? "italic" : "normal" }}>
          {tok.text}
        </span>
      ))}
    </>
  );

  const renderLine = (line: Line, i: number) => {
    const dist = Math.abs(i - activeIdx);
    const isActive = i === activeIdx && t < data.revealStart + 0.4;
    const typed = t >= line.start;
    const opacity = t >= data.revealStart ? 1 : dist > 12 ? 0.5 : dist > 6 ? 0.78 : 1;
    let ghost: React.ReactNode = null;
    let typedContent: React.ReactNode = null;
    if (line.kind === "code") {
      ghost = (
        <>
          <TokenSpans tokens={line.prefix ?? []} />
          <span style={{ color: C.string }}>{line.words.map((w) => w.text).join(" ")}</span>
          <TokenSpans tokens={line.suffix ?? []} />
        </>
      );
      if (typed) {
        const prefix = line.prefix ?? [];
        const pChars = Math.floor(clamp01((t - line.start) / (line.prefixDur ?? 0.6)) * tokensLen(prefix));
        const wordNodes = line.words.map((w, wi) => {
          const revealDur = Math.min(0.18, Math.max(0.07, (w.end - w.start) * 0.7));
          const p = clamp01((t - (w.start - 0.04)) / revealDur);
          const chars = Math.floor(p * w.text.length);
          if (chars <= 0) return null;
          const st = wordState(line, wi, t);
          return (
            <span key={wi}>
              {wi > 0 ? " " : ""}
              <span
                style={{
                  display: "inline-block",
                  color: st.active ? theme.accentText : C.string,
                  backgroundColor: st.active ? theme.accent : "transparent",
                  borderRadius: theme.terminal ? 0 : 6,
                  padding: "1px 5px",
                  margin: "0 -5px",
                  fontWeight: st.active ? 700 : 400,
                  transform: st.active ? "scale(1.09)" : "scale(1)",
                  boxShadow: st.active
                    ? `0 0 26px ${theme.accentGlow}0.85), 0 0 64px ${theme.accentGlow}0.45)`
                    : "none",
                  textShadow:
                    st.active && zoomSpeed > 0.12 && !theme.light
                      ? "-4px 0 rgba(255,60,80,0.75), 4px 0 rgba(60,220,255,0.75)"
                      : "none",
                }}
              >
                {w.text.slice(0, chars)}
              </span>
            </span>
          );
        });
        const lastEnd = line.words[line.words.length - 1]?.end ?? line.end;
        const suffix = line.suffix ?? [];
        const sChars = Math.floor(clamp01((t - (lastEnd + 0.02)) / 0.27) * tokensLen(suffix));
        typedContent = (
          <>
            <TokenSpans tokens={sliceTokens(prefix, pChars)} />
            {wordNodes}
            <TokenSpans tokens={sliceTokens(suffix, sChars)} />
          </>
        );
      }
    } else {
      const tokens = line.tokens ?? [];
      ghost = <TokenSpans tokens={tokens} />;
      if (typed) {
        const chars = Math.floor(clamp01((t - line.start) / (line.typeDur ?? 0.8)) * tokensLen(tokens));
        typedContent = <TokenSpans tokens={sliceTokens(tokens, chars)} />;
      }
    }
    return (
      <div
        key={i}
        style={{
          height: LINE_H,
          display: "flex",
          alignItems: "center",
          position: "relative",
          background: isActive ? theme.lineActiveBg : "transparent",
          boxShadow: isActive ? `inset 4px 0 0 ${theme.accentGlow}0.65)` : "none",
          opacity,
        }}
      >
        <div style={{ width: GUTTER, textAlign: "right", paddingRight: 28, color: isActive ? theme.gutterActive : theme.gutter, fontSize: FONT * 0.82, flexShrink: 0 }}>
          {i + 1}
        </div>
        <div style={{ position: "relative", whiteSpace: "pre", fontSize: FONT, lineHeight: 1 }}>
          <div style={{ opacity: typed ? 0.05 : 0.06 }}>{ghost}</div>
          {typed && (
            <div style={{ position: "absolute", left: 0, top: 0 }}>
              {typedContent}
              {isActive && t > 0.4 && (
                <span
                  style={{
                    display: "inline-block", width: CHAR * 0.92, height: FONT * 1.08,
                    marginLeft: 3, verticalAlign: "-0.18em", backgroundColor: theme.accent,
                    opacity: cursorBlink, borderRadius: theme.terminal ? 0 : 2,
                    boxShadow: `0 0 18px ${theme.accentGlow}0.8)`,
                  }}
                />
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const files = ["aMothersPrayer.js", "theNightICameHome.js", "lightAfterTheLongNight.js"];
  const sections = ["verse", "pre-chorus", "chorus", "bridge", "outro"];
  const activeSection = lines[activeIdx].section;
  const flicker = theme.terminal ? 0.97 + 0.03 * Math.sin(t * 47) * Math.sin(t * 13.7) : 1;

  return (
    <AbsoluteFill style={{ background: theme.bg, fontFamily: "'JetBrains Mono', monospace", overflow: "hidden" }}>
      <AudioTrack data={data} t={t} />
      <div style={{ position: "absolute", left: "50%", top: "46%", width: 1400, height: 900, transform: "translate(-50%,-50%)", background: theme.glow }} />

      <div
        style={{
          position: "absolute", left: 36, top: 30, right: 36, bottom: 30,
          background: theme.frameBg,
          border: `1px solid ${theme.frameBorder}`, borderRadius: theme.terminal ? 10 : 22, overflow: "hidden",
          boxShadow: theme.light
            ? "0 50px 130px rgba(31,35,40,0.28), inset 0 1px 0 rgba(255,255,255,0.7)"
            : "0 50px 130px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.05)",
          opacity: introP * flicker, transform: `translateY(${(1 - introP) * 34}px)`,
        }}
      >
        {/* chrome / tab bar */}
        <div style={{ height: 64, display: "flex", alignItems: "center", background: theme.chromeBg, borderBottom: `1px solid ${theme.border}`, paddingLeft: 28, gap: 12 }}>
          {theme.terminal ? (
            <span style={{ color: theme.subtitleColor, fontSize: 23 }}>guest@nasheed: ~/lyrics — {data.fileName}</span>
          ) : (
            <>
              {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
                <div key={c} style={{ width: 19, height: 19, borderRadius: "50%", background: c, opacity: 0.92 }} />
              ))}
              {files.map((f) => {
                const on = f === data.fileName;
                return (
                  <div key={f} style={{ marginLeft: 18, height: 52, display: "flex", alignItems: "center", gap: 11, background: on ? theme.tabActiveBg : "transparent", border: on ? `1px solid ${theme.border}` : "1px solid transparent", borderBottom: "none", borderRadius: "10px 10px 0 0", padding: "0 20px", alignSelf: "flex-end", opacity: on ? 1 : 0.45 }}>
                    <div style={{ width: 25, height: 25, borderRadius: 5, background: "#f7df1e", color: "#1a1a1a", fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>JS</div>
                    <span style={{ color: theme.tabText, fontSize: 23 }}>{f}</span>
                    {on && <span style={{ color: theme.sidebarDim, fontSize: 22 }}>×</span>}
                  </div>
                );
              })}
            </>
          )}
          <span style={{ marginLeft: "auto", marginRight: 28, color: theme.sidebarDim, fontSize: 20, letterSpacing: 2 }}>{theme.name}</span>
        </div>

        <div style={{ display: "flex", height: viewH }}>
          {/* activity bar (VS Code) */}
          {theme.activityBar && (
            <div style={{ width: activityW, flexShrink: 0, background: "#181818", borderRight: `1px solid ${theme.border}`, display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 22, gap: 34 }}>
              {["⧉", "⌕", "⎇", "▷", "⬡"].map((g, i) => (
                <div key={g} style={{ fontSize: 30, color: i === 0 ? "#ffffff" : "#858585", borderLeft: i === 0 ? "3px solid #007acc" : "3px solid transparent", width: "100%", textAlign: "center", lineHeight: 1.2 }}>{g}</div>
              ))}
            </div>
          )}

          {/* sidebar */}
          <div style={{ width: 292, flexShrink: 0, background: theme.sidebarBg, borderRight: `1px solid ${theme.border}`, padding: "26px 0", color: theme.sidebarText }}>
            <div style={{ padding: "0 26px", fontSize: 19, letterSpacing: 3, color: theme.sidebarDim }}>{theme.explorerLabel}</div>
            <div style={{ padding: "20px 26px 8px", fontSize: 22, color: theme.sidebarText }}>{theme.terminal ? "$ ls ~/lyrics" : "▾ nasheed"}</div>
            {files.map((f) => (
              <div key={f} style={{ padding: "9px 18px 9px 44px", fontSize: 17.5, whiteSpace: "nowrap", overflow: "hidden", color: f === data.fileName ? theme.sidebarText : theme.sidebarDim, fontWeight: f === data.fileName ? 700 : 400, background: f === data.fileName ? theme.sidebarActiveBg : "transparent", borderLeft: f === data.fileName ? `3px solid ${theme.accent}` : "3px solid transparent" }}>
                {f}
              </div>
            ))}
            <div style={{ padding: "34px 26px 10px", fontSize: 19, letterSpacing: 3, color: theme.sidebarDim }}>OUTLINE</div>
            {sections.map((s) => (
              <div key={s} style={{ padding: "7px 26px 7px 52px", fontSize: 20.5, color: s === activeSection ? theme.accent : theme.sidebarDim, fontWeight: s === activeSection ? 700 : 400, textShadow: s === activeSection && !theme.light ? `0 0 16px ${theme.accentGlow}0.7)` : "none" }}>
                {s === activeSection ? "◆ " : "◇ "}{s}
              </div>
            ))}
          </div>

          {/* viewport kode + kamera */}
          <div style={{ width: viewW, position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", left: 0, top: 0, width: CODE_W, height: contentH, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${scale})`, paddingTop: 45 }}>
              {lines.map((line, i) => renderLine(line, i))}
            </div>
            {zoomSpeed > 0.12 && !theme.light && (
              <div style={{ position: "absolute", inset: 0, boxShadow: "inset 26px 0 44px -22px rgba(255,60,80,0.4), inset -26px 0 44px -22px rgba(60,220,255,0.4)", pointerEvents: "none" }} />
            )}
            {theme.terminal && (
              <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(0deg, rgba(0,0,0,0.28) 0px, rgba(0,0,0,0.28) 2px, transparent 2px, transparent 5px)", pointerEvents: "none" }} />
            )}
          </div>

          {/* minimap */}
          <div style={{ width: 92, flexShrink: 0, background: theme.sidebarBg, borderLeft: `1px solid ${theme.border}`, position: "relative", padding: "18px 14px" }}>
            {lines.map((l, i) => (
              <div key={i} style={{ height: 5, marginBottom: 4.5, borderRadius: 2, width: `${38 + ((i * 37) % 55)}%`, background: i === activeIdx ? theme.accent : l.words.length ? `${theme.accentGlow}0.4)` : `${theme.accentGlow}0.22)`, boxShadow: i === activeIdx ? `0 0 10px ${theme.accentGlow}0.9)` : "none" }} />
            ))}
            <div style={{ position: "absolute", left: 6, right: 6, top: 14 + (fy / contentH) * (viewH - 60) - ((viewH / scale / contentH) * (viewH - 60)) / 2, height: Math.max(46, (viewH / scale / contentH) * (viewH - 60)), border: `1px solid ${theme.accentGlow}0.4)`, background: `${theme.accentGlow}0.06)`, borderRadius: 6 }} />
          </div>
        </div>

        {/* status bar */}
        <div style={{ height: 42, background: theme.statusBg, color: theme.statusText, display: "flex", alignItems: "center", padding: "0 24px", fontSize: 20, gap: 30 }}>
          <span>⎇ main</span>
          <span style={{ color: theme.statusDim }}>{data.fileName}</span>
          <span style={{ fontWeight: 700 }}>{activeSection ?? "intro"}</span>
          <span style={{ marginLeft: "auto" }}>Ln {activeIdx + 1}</span>
          <span>UTF-8</span>
          <span>{theme.statusRight}</span>
        </div>
      </div>

      {/* popup autocomplete */}
      {popup && (
        <div style={{ position: "absolute", left: 640, top: Math.max(120, Math.min(height - 330, activeScreenY + 8)), width: 440, background: theme.popupBg, border: `1px solid ${theme.popupBorder}`, borderRadius: theme.terminal ? 4 : 12, boxShadow: theme.light ? "0 28px 70px rgba(31,35,40,0.3)" : "0 28px 70px rgba(0,0,0,0.7)", opacity: popupP, transform: `translateY(${(1 - popupP) * 12}px) scale(${0.96 + popupP * 0.04})`, transformOrigin: "top left", overflow: "hidden", zIndex: 6 }}>
          {popup.suggestions.map((s, si) => (
            <div key={s} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 18px", background: si === 0 ? theme.popupActiveBg : "transparent" }}>
              <div style={{ width: 27, height: 27, borderRadius: 6, background: si === 0 ? theme.accent : theme.popupBorder, color: si === 0 ? theme.accentText : theme.popupDim, fontSize: 16, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>ƒ</div>
              <span style={{ color: theme.popupText, fontSize: 26, fontWeight: si === 0 ? 700 : 400 }}>{s}</span>
              <span style={{ marginLeft: "auto", color: theme.popupDim, fontSize: 20, fontStyle: "italic" }}>method</span>
            </div>
          ))}
        </div>
      )}

      {/* partikel tema */}
      {rain.map((s, i) => {
        const y = ((s.y + t * s.speed) % 1.25) * height - 170;
        return (
          <div key={i} style={{ position: "absolute", left: s.x * width, top: y, width: 1.7, height: s.len, background: `linear-gradient(180deg, transparent, hsla(${theme.particleHue},${theme.particleSat}%,${theme.light ? 55 : 78}%,0.9), transparent)`, transform: "rotate(14deg)", opacity: theme.light ? s.op * 0.7 : s.op }} />
        );
      })}
      {embers.map((e, i) => {
        const y = (1 - ((e.y + t * e.speed) % 1.15)) * height;
        const x = e.x * width + Math.sin(t * 0.7 + e.phase) * e.sway;
        const flickerE = 0.55 + 0.45 * Math.sin(t * 2.6 + e.phase * 3);
        return (
          <div key={i} style={{ position: "absolute", left: x, top: y, width: e.size, height: e.size, borderRadius: "50%", background: `radial-gradient(circle, hsla(${theme.particleHue},${theme.particleSat}%,${theme.light ? 60 : 72}%,0.95) 0%, hsla(${theme.particleHue},${theme.particleSat}%,55%,0.45) 45%, transparent 72%)`, opacity: (e.fg ? 0.3 : 0.7) * flickerE * (theme.light ? 0.55 : 1), filter: e.fg ? "blur(6px)" : undefined }} />
        );
      })}

      {/* judul intro / outro */}
      {titleP > 0.01 && (
        <div style={{ position: "absolute", left: 90, bottom: 96, opacity: titleP, transform: `translateY(${(1 - titleP) * 26}px)`, zIndex: 7 }}>
          <div style={{ color: theme.subtitleColor, fontSize: 24, letterSpacing: 6, fontWeight: 700 }}>NASHEED · VOCALS ONLY</div>
          <div style={{ color: theme.titleColor, fontSize: 74, fontWeight: 700, textShadow: theme.light ? "0 4px 30px rgba(255,255,255,0.9), 0 2px 18px rgba(9,105,218,0.25)" : `0 6px 40px rgba(0,0,0,0.8), 0 0 34px ${theme.accentGlow}0.35)` }}>{titleOf(data)}</div>
        </div>
      )}
      {outroP > 0.01 && (
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", paddingBottom: 110, opacity: outroP, zIndex: 7 }}>
          <div style={{ color: theme.titleColor, fontSize: 64, fontWeight: 700, textShadow: theme.light ? "0 4px 30px rgba(255,255,255,0.95), 0 2px 18px rgba(9,105,218,0.3)" : `0 6px 40px rgba(0,0,0,0.85), 0 0 34px ${theme.accentGlow}0.4)` }}>{titleOf(data)}</div>
          <div style={{ color: theme.subtitleColor, fontSize: 24, letterSpacing: 5, marginTop: 10, fontWeight: 700 }}>// end of file</div>
        </div>
      )}

      <Grain opacity={theme.light ? 0.02 : 0.045} />
      {!theme.light && (
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(92% 78% at 50% 46%, transparent 54%, rgba(0,0,0,0.52) 100%)", pointerEvents: "none" }} />
      )}
      {theme.terminal && (
        <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(0deg, rgba(0,0,0,0.16) 0px, rgba(0,0,0,0.16) 2px, transparent 2px, transparent 6px)", pointerEvents: "none" }} />
      )}
    </AbsoluteFill>
  );
};

export const CodeVsCodeDark: React.FC<{ data: SongData }> = ({ data }) => <ThemedEditor data={data} theme={THEMES.vscode} />;
export const CodeDracula: React.FC<{ data: SongData }> = ({ data }) => <ThemedEditor data={data} theme={THEMES.dracula} />;
export const CodeMonokai: React.FC<{ data: SongData }> = ({ data }) => <ThemedEditor data={data} theme={THEMES.monokai} />;
export const CodeGithubLight: React.FC<{ data: SongData }> = ({ data }) => <ThemedEditor data={data} theme={THEMES.github} />;
export const CodeTerminalGreen: React.FC<{ data: SongData }> = ({ data }) => <ThemedEditor data={data} theme={THEMES.terminal} />;
