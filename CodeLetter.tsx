import { useEffect, useMemo, useRef, useState } from "react";
import { CONFIG } from "../config";

type Tok = { t: string; c: string };

const TOKEN_RE =
  /(\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\b(const|let|var|function|return|while|if|else|for|of|new|class|true|false|null|import|from|export|default|async|await)\b|\b(\d+(?:\.\d+)?|Infinity)\b|([A-Za-z_$][\w$]*)(?=\()|([A-Za-z_$][\w$]*)|(\s+)|(.)/g;

const CLASSES = ["", "text-slate-500 italic", "text-emerald-300", "text-pink-400", "text-amber-300", "text-sky-300", "text-violet-100", "", "text-fuchsia-200/80"];

function tokenize(line: string): Tok[] {
  const out: Tok[] = [];
  TOKEN_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TOKEN_RE.exec(line))) {
    if (m[0] === "") {
      TOKEN_RE.lastIndex++;
      continue;
    }
    let idx = 1;
    for (; idx <= 8; idx++) if (m[idx] !== undefined) break;
    out.push({ t: m[0], c: CLASSES[idx] });
  }
  return out;
}

function buildLines() {
  const id = CONFIG.name.toLowerCase();
  return [
    `// 🎁 gift.js — handcrafted for ${CONFIG.name}`,
    `import { sunshine, laughter } from "good-vibes";`,
    ``,
    `const ${id} = {`,
    `  name: "${CONFIG.name}",`,
    `  heart: "pure gold",`,
    `  smile: Infinity,`,
    `  powers: ["kindness", "bright mind", "good vibes"],`,
    `};`,
    ``,
    `function makeDayBetter(person) {`,
    `  while (person.isAwesome) {`,
    `    person.days.push(sunshine(), laughter());`,
    `    person.dreams.forEach((d) => d.comeTrue());`,
    `  }`,
    `  return "never stop being you 🌸";`,
    `}`,
    ``,
    `console.log(makeDayBetter(${id}));`,
    `// ✔ Compiled successfully. 0 errors, 1 amazing person.`,
  ].map(tokenize);
}

const RISERS = Array.from({ length: 16 }, (_, i) => ({
  left: 4 + ((i * 97) % 92),
  delay: (i % 8) * 0.35,
  dur: 4 + (i % 5) * 0.8,
  ch: ["💗", "🌸", "✨", "💖", "🌷"][i % 5],
  size: 16 + ((i * 7) % 16),
}));

export default function CodeLetter() {
  const lines = useMemo(buildLines, []);
  const total = useMemo(() => lines.reduce((a, l) => a + l.reduce((b, t) => b + t.t.length, 0) + 1, 0), [lines]);
  const [count, setCount] = useState(0);
  const [run, setRun] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const done = count >= total;

  useEffect(() => {
    setCount(0);
    let n = 0;
    let timer: number;
    const tick = () => {
      n += 1 + (Math.random() < 0.35 ? 1 : 0);
      setCount(Math.min(n, total));
      if (n < total) timer = window.setTimeout(tick, 16 + Math.random() * 30);
    };
    timer = window.setTimeout(tick, 500);
    return () => clearTimeout(timer);
  }, [run, total]);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count]);

  let remaining = count;
  const rendered = lines.map((toks, li) => {
    if (remaining <= 0) return null;
    const parts: React.ReactNode[] = [];
    for (let ti = 0; ti < toks.length && remaining > 0; ti++) {
      const tk = toks[ti];
      const shown = tk.t.slice(0, remaining);
      remaining -= shown.length;
      parts.push(
        <span key={ti} className={tk.c}>
          {shown}
        </span>,
      );
    }
    const isLast = remaining <= 0;
    remaining -= 1; // newline
    return (
      <div key={li} className="flex gap-3">
        <span className="w-5 shrink-0 text-right text-slate-600 select-none">{li + 1}</span>
        <span className={"min-w-0 break-words whitespace-pre-wrap " + (isLast && !done ? "caret" : "")}>{parts}</span>
      </div>
    );
  });

  return (
    <div className="absolute inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_top,#2a0f4a_0%,#0e0620_55%,#05020c_100%)]">
      {/* glowing orbs */}
      <div className="pointer-events-none absolute -top-24 -left-20 h-72 w-72 rounded-full bg-pink-500/25 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-10 h-80 w-80 rounded-full bg-violet-500/25 blur-3xl" />

      {/* rising emojis when done */}
      {done && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {RISERS.map((r, i) => (
            <span
              key={i}
              className="absolute bottom-0 opacity-0"
              style={{
                left: `${r.left}%`,
                fontSize: r.size,
                animation: `rise ${r.dur}s ${r.delay}s ease-out infinite`,
              }}
            >
              {r.ch}
            </span>
          ))}
        </div>
      )}

      <div className="relative mx-auto flex h-full max-w-2xl flex-col px-3 pt-[8vh] pb-24 sm:px-6 md:pb-28">
        <div className="glass animate-fade-up flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl shadow-2xl shadow-fuchsia-900/40">
          <div className="flex items-center gap-2 border-b border-white/10 bg-black/30 px-4 py-2.5">
            <span className="h-3 w-3 rounded-full bg-red-400/90" />
            <span className="h-3 w-3 rounded-full bg-amber-300/90" />
            <span className="h-3 w-3 rounded-full bg-emerald-400/90" />
            <span className="ml-3 truncate font-mono text-xs text-slate-300/80">gift.js — {CONFIG.name.toLowerCase()}-project</span>
            <button
              onClick={() => (done ? setRun((r) => r + 1) : setCount(total))}
              className="ml-auto shrink-0 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[11px] text-pink-100 transition hover:bg-white/15 active:scale-95"
            >
              {done ? "↻ replay" : "skip ⏭"}
            </button>
          </div>
          <div
            ref={scroller}
            className="thin-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3 font-mono text-[12px] leading-[1.7] text-slate-200 sm:px-4 sm:text-[14px]"
          >
            {rendered}
          </div>
        </div>

        {/* output */}
        <div
          className={
            "glass mt-3 rounded-2xl p-4 text-center transition-all duration-700 " +
            (done ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0")
          }
        >
          <p className="font-mono text-[11px] tracking-wider text-emerald-300">✔ Compiled successfully · 0 errors · 1 amazing person</p>
          <p className="name-glow mt-1 font-script text-4xl text-pink-100 sm:text-5xl">{CONFIG.name}, you&apos;re awesome 🌸</p>
          <p className="mt-1 text-sm text-purple-100/80">Never stop being you. Wishing you endless smiles &amp; all your dreams coming true.</p>
          <p className="mt-2 font-mono text-[11px] text-pink-200/70">— {CONFIG.from}</p>
        </div>
      </div>
    </div>
  );
}
