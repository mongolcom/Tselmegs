import { useEffect, useState } from "react";
import { useCanvasScene, type SceneAPI } from "../hooks/useCanvasScene";
import { CONFIG } from "../config";
import { rand } from "../utils/math";

const CH = Array.from("01<>{}[]/;=+*#$ｱｲｳｴｵｶｷｸ♥");

function createBackdrop(ctx: CanvasRenderingContext2D, W: number, H: number): SceneAPI {
  let w = W;
  let h = H;
  const size = 16;
  let cols = Math.ceil(w / size);
  let ys = Array.from({ length: cols }, () => rand(-h, h));
  let vs = Array.from({ length: cols }, () => rand(30, 90));
  return {
    frame(_t, dt) {
      ctx.fillStyle = "rgba(10,6,20,0.14)";
      ctx.fillRect(0, 0, w, h);
      ctx.font = `${size - 2}px "JetBrains Mono", monospace`;
      ctx.textAlign = "center";
      for (let c = 0; c < cols; c++) {
        ys[c] += vs[c] * dt;
        if (ys[c] > h + 40) {
          ys[c] = rand(-200, 0);
          vs[c] = rand(30, 90);
        }
        ctx.fillStyle = Math.random() < 0.06 ? "rgba(255,170,215,0.55)" : "rgba(170,120,255,0.3)";
        ctx.fillText(CH[Math.floor(Math.random() * CH.length)], c * size + size / 2, ys[c]);
      }
    },
    resize(nw, nh) {
      w = nw;
      h = nh;
      cols = Math.ceil(w / size);
      ys = Array.from({ length: cols }, () => rand(-h, h));
      vs = Array.from({ length: cols }, () => rand(30, 90));
    },
  };
}

type Step = { text: React.ReactNode; wait: number };

export default function Intro({ onOpen, leaving }: { onOpen: () => void; leaving: boolean }) {
  const ref = useCanvasScene(createBackdrop);
  const [shown, setShown] = useState(0);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);

  const steps: Step[] = [
    {
      wait: 600,
      text: (
        <>
          <span className="text-pink-400">$</span> npm install <span className="text-emerald-300">happiness</span>
        </>
      ),
    },
    { wait: 900, text: <span className="text-emerald-300">✔ added 1 smile, 3 flowers, ∞ good vibes</span> },
    {
      wait: 800,
      text: (
        <>
          <span className="text-pink-400">$</span> node gift.js --for <span className="text-amber-200">&quot;{CONFIG.name}&quot;</span>
        </>
      ),
    },
    { wait: 700, text: <span className="text-slate-300">compiling feelings…</span> },
  ];

  useEffect(() => {
    let i = 0;
    let timer: number;
    const next = () => {
      i += 1;
      setShown(i);
      if (i < steps.length) timer = window.setTimeout(next, steps[i].wait);
    };
    timer = window.setTimeout(next, steps[0].wait);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // progress bar after all lines are visible
  useEffect(() => {
    if (shown < steps.length) return;
    let p = 0;
    const id = window.setInterval(() => {
      p += 2 + Math.random() * 5;
      if (p >= 100) {
        p = 100;
        clearInterval(id);
        setTimeout(() => setReady(true), 350);
      }
      setProgress(p);
    }, 55);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  const bar = Math.round(progress / 5);

  return (
    <div
      className={
        "absolute inset-0 z-50 overflow-hidden bg-night transition-all duration-700 " +
        (leaving ? "scale-125 opacity-0 blur-md" : "scale-100 opacity-100")
      }
    >
      <canvas ref={ref} className="absolute inset-0 opacity-70" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(10,6,20,0.2)_0%,rgba(10,6,20,0.85)_75%)]" />

      <div className="relative z-10 flex h-full flex-col items-center justify-center px-4">
        <div className="glass w-full max-w-md rounded-2xl shadow-2xl shadow-fuchsia-900/40">
          <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5">
            <span className="h-3 w-3 rounded-full bg-red-400/90" />
            <span className="h-3 w-3 rounded-full bg-amber-300/90" />
            <span className="h-3 w-3 rounded-full bg-emerald-400/90" />
            <span className="ml-3 font-mono text-xs text-slate-300/70">terminal — gift.sh</span>
          </div>
          <div className="min-h-[170px] space-y-1.5 px-4 py-4 font-mono text-[12.5px] leading-relaxed text-slate-100 sm:text-sm">
            {steps.slice(0, shown).map((s, i) => (
              <div key={i} className="animate-fade-up" style={{ animationDuration: "0.4s" }}>
                {s.text}
              </div>
            ))}
            {shown >= steps.length && (
              <div className="animate-fade-up text-pink-200" style={{ animationDuration: "0.3s" }}>
                [{"█".repeat(bar)}
                <span className="text-slate-600">{"░".repeat(20 - bar)}</span>] {Math.round(progress)}%
              </div>
            )}
            {ready && (
              <div className="animate-fade-up text-emerald-300">
                ✔ gift ready — 1 surprise waiting<span className="caret" />
              </div>
            )}
            {!ready && <span className="caret" />}
          </div>
        </div>

        <div
          className={
            "mt-8 flex flex-col items-center text-center transition-all duration-1000 " +
            (ready ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0")
          }
        >
          <p className="font-mono text-[11px] tracking-[0.4em] text-pink-200/70 uppercase">a gift for</p>
          <h1 className="name-glow mt-1 font-script text-7xl text-pink-100 sm:text-8xl">{CONFIG.name}</h1>
          <p className="font-mono text-xs text-purple-200/60">{CONFIG.nameMn}</p>
          <button
            onClick={onOpen}
            className="animate-pulse-ring mt-7 rounded-full bg-gradient-to-r from-pink-500 via-fuchsia-500 to-violet-500 px-8 py-3.5 text-base font-bold text-white shadow-xl shadow-pink-500/30 transition hover:scale-105 active:scale-95"
          >
            Open your gift 🎁
          </button>
        </div>
      </div>
    </div>
  );
}
