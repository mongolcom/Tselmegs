import { useCanvasScene, type SceneAPI } from "../hooks/useCanvasScene";
import { CONFIG } from "../config";
import { TAU, clamp, rand } from "../utils/math";

const CHARSET = Array.from("ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾅﾆﾇﾈﾉ0123456789<>{}[]/*+=;:#$%&♥");

function createRain(ctx: CanvasRenderingContext2D, W: number, H: number): SceneAPI {
  let w = W;
  let h = H;
  let cw = 14;
  let chh = 18;
  let cols = 0;
  let rows = 0;
  let mask = new Uint8Array(0);
  let bright = new Float32Array(0);
  let hit = new Uint8Array(0);
  let chars = new Uint8Array(0);
  let drops: { y: number; v: number; wait: number }[] = [];
  let glow: HTMLCanvasElement | null = null;
  let maskCount = 1;
  let hitCount = 0;

  const rc = () => Math.floor(Math.random() * CHARSET.length);

  function build() {
    cw = w < 600 ? 8 : 14;
    chh = Math.round(cw * (w < 600 ? 1.4 : 1.35));
    cols = Math.ceil(w / cw);
    rows = Math.ceil(h / chh);

    // --- draw the shape (heart + name) to an offscreen mask
    const m = document.createElement("canvas");
    m.width = Math.ceil(w);
    m.height = Math.ceil(h);
    const g = m.getContext("2d", { willReadFrequently: true })!;
    const hs = Math.min(w * 0.56, h * 0.34);
    const u = hs / 34;
    const hcx = w / 2;
    const hcy = h * 0.3;
    g.fillStyle = "#fff";
    g.beginPath();
    for (let a = 0; a <= TAU + 0.03; a += 0.03) {
      const x = 16 * Math.pow(Math.sin(a), 3);
      const y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
      const px = hcx + x * u;
      const py = hcy + (y + 1) * u;
      if (a === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.fill();

    const text = CONFIG.name.toUpperCase();
    const face = '"Arial Black", Impact, "Helvetica Neue", sans-serif';
    g.font = `900 100px ${face}`;
    const tw = g.measureText(text).width || 400;
    const fs = Math.min((100 * Math.min(w * 0.84, 900)) / tw, h * 0.2);
    g.font = `900 ${fs}px ${face}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.save();
    g.translate(w / 2, h * 0.64);
    g.scale(1, w < 600 ? 1.7 : 1); // taller letters on phones so the grid can resolve them
    g.fillText(text, 0, 0);
    g.strokeStyle = "#fff";
    g.lineJoin = "round";
    g.lineWidth = fs * 0.09;
    g.strokeText(text, 0, 0);
    g.restore();

    const data = g.getImageData(0, 0, m.width, m.height).data;
    const alphaAt = (px: number, py: number) => {
      const x = Math.min(m.width - 1, Math.max(0, Math.floor(px)));
      const y = Math.min(m.height - 1, Math.max(0, Math.floor(py)));
      return data[(y * m.width + x) * 4 + 3] > 128 ? 1 : 0;
    };
    mask = new Uint8Array(cols * rows);
    maskCount = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const y = r * chh;
        const s =
          alphaAt(x + cw / 2, y + chh / 2) +
          alphaAt(x + cw * 0.25, y + chh * 0.25) +
          alphaAt(x + cw * 0.75, y + chh * 0.25) +
          alphaAt(x + cw * 0.25, y + chh * 0.75) +
          alphaAt(x + cw * 0.75, y + chh * 0.75);
        if (s >= 2) {
          mask[r * cols + c] = 1;
          maskCount++;
        }
      }
    }

    // --- soft glow (cheap blur: downscale -> tint -> upscale)
    const gl = document.createElement("canvas");
    gl.width = Math.max(8, Math.ceil(w / 7));
    gl.height = Math.max(8, Math.ceil(h / 7));
    const gx = gl.getContext("2d")!;
    gx.imageSmoothingQuality = "high";
    gx.drawImage(m, 0, 0, gl.width, gl.height);
    gx.globalCompositeOperation = "source-in";
    gx.fillStyle = "#ff4d9d";
    gx.fillRect(0, 0, gl.width, gl.height);
    glow = gl;

    bright = new Float32Array(cols * rows);
    hit = new Uint8Array(cols * rows);
    hitCount = 0;
    chars = new Uint8Array(cols * rows);
    for (let i = 0; i < chars.length; i++) chars[i] = rc();
    drops = Array.from({ length: cols }, () => ({ y: -rand(0, rows * 0.9), v: rand(14, 28), wait: rand(0, 0.8) }));
  }
  build();

  return {
    frame(t, dt) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#04010a";
      ctx.fillRect(0, 0, w, h);

      // revealed shape glow
      if (glow) {
        const frac = clamp(hitCount / maskCount);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.34 * frac * (0.8 + 0.2 * Math.sin(t * 2.2));
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(glow, 0, 0, w, h);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
      }

      // advance drops
      for (let c = 0; c < cols; c++) {
        const d = drops[c];
        if (d.wait > 0) {
          d.wait -= dt;
          continue;
        }
        const prev = Math.floor(d.y);
        d.y += d.v * dt;
        const now = Math.floor(d.y);
        for (let r = Math.max(0, prev + 1); r <= Math.min(rows - 1, now); r++) {
          const i = r * cols + c;
          bright[i] = 1;
          chars[i] = rc();
          if (mask[i] && !hit[i]) {
            hit[i] = 1;
            hitCount++;
          }
        }
        if (d.y > rows + 2) {
          d.y = -rand(1, rows * 0.4);
          d.wait = rand(0, 1.2);
          d.v = rand(14, 28);
        }
      }

      ctx.font = `${chh - 3}px "JetBrains Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      let cur = "";
      const setColor = (col: string) => {
        if (col !== cur) {
          ctx.fillStyle = col;
          cur = col;
        }
      };

      const n = cols * rows;
      for (let i = 0; i < n; i++) {
        let b = bright[i];
        if (b > 0) {
          b -= dt * 1.5;
          if (b < 0) b = 0;
          bright[i] = b;
        }
        const lit = mask[i] === 1 && hit[i] === 1;
        if (!lit && b < 0.04) continue;
        const r = (i / cols) | 0;
        const c = i - r * cols;
        if (Math.random() < 0.012) chars[i] = rc();
        if (lit) {
          const shimmer = 0.5 + 0.5 * Math.sin(t * 2.2 + c * 0.35 + r * 0.22);
          ctx.globalAlpha = clamp(0.6 + 0.4 * shimmer + b * 0.4);
          setColor(b > 0.55 ? "#fff1f8" : "#ff5fa8");
        } else {
          ctx.globalAlpha = clamp(b * 0.85);
          setColor(b > 0.8 ? "#c9fff1" : "#2fe3b4");
        }
        ctx.fillText(CHARSET[chars[i]], c * cw + cw / 2, r * chh + chh / 2);
      }

      // bright white heads
      ctx.globalAlpha = 1;
      setColor("#ffffff");
      for (let c = 0; c < cols; c++) {
        const d = drops[c];
        if (d.wait > 0) continue;
        const r = Math.floor(d.y);
        if (r >= 0 && r < rows) ctx.fillText(CHARSET[chars[r * cols + c]], c * cw + cw / 2, r * chh + chh / 2);
      }
      ctx.globalAlpha = 1;
    },
    resize(nw, nh) {
      if (Math.abs(nw - w) < 2 && Math.abs(nh - h) < 60) {
        h = nh;
        return;
      }
      w = nw;
      h = nh;
      build();
    },
    pointer() {
      // replay the reveal
      hit.fill(0);
      hitCount = 0;
      for (const d of drops) {
        d.y = -rand(0, rows * 0.5);
        d.wait = rand(0, 0.8);
        d.v = rand(12, 26);
      }
    },
  };
}

export default function CodeRain() {
  const ref = useCanvasScene(createRain);
  return (
    <div className="absolute inset-0">
      <canvas ref={ref} className="cursor-pointer" />
      <div className="pointer-events-none absolute inset-x-0 top-[9%] flex justify-center px-4 md:top-[6%]">
        <span className="glass animate-fade-up rounded-full px-4 py-1.5 font-mono text-[11px] tracking-widest text-emerald-200/90">
          <span className="text-pink-300">matrix</span>.reveal(<span className="text-amber-200">&quot;{CONFIG.name}&quot;</span>)
        </span>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-24 flex justify-center px-4 md:bottom-28">
        <span className="glass animate-floaty rounded-full px-4 py-2 font-mono text-xs text-emerald-100/90">
          tap to replay the rain ↻
        </span>
      </div>
    </div>
  );
}
