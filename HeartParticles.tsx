import { useCanvasScene, type SceneAPI } from "../hooks/useCanvasScene";
import { CONFIG } from "../config";
import { TAU, clamp, rand } from "../utils/math";

function makeDot(r: number, g: number, b: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const x = c.getContext("2d")!;
  const grad = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, `rgba(255,255,255,1)`);
  grad.addColorStop(0.25, `rgba(${r},${g},${b},0.95)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = grad;
  x.fillRect(0, 0, 32, 32);
  return c;
}

interface P {
  hx: number; // heart x (units)
  hy: number;
  hz: number;
  k: number; // 0 core .. 1 rim
  size: number;
  ph: number;
  sp: number;
  sprite: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  hue: number;
}

function heartPoint(t: number) {
  return {
    x: 16 * Math.pow(Math.sin(t), 3),
    y: -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)),
  };
}

function createHeart(ctx: CanvasRenderingContext2D, W: number, H: number): SceneAPI {
  let w = W;
  let h = H;
  const sprites = [makeDot(255, 60, 120), makeDot(255, 110, 170), makeDot(255, 170, 210), makeDot(190, 90, 255)];
  const parts: P[] = [];
  const COUNT = 2800;
  for (let i = 0; i < COUNT; i++) {
    const t = rand(0, TAU);
    const hp = heartPoint(t);
    const rim = Math.random() < 0.4;
    const k = rim ? rand(0.96, 1.02) : Math.sqrt(Math.random());
    const thick = 8.5 * Math.sqrt(Math.max(0, 1 - k * k * 0.92));
    parts.push({
      hx: hp.x * k,
      hy: hp.y * k + 1,
      hz: rand(-1, 1) * thick,
      k,
      size: rand(0.7, 1.9),
      ph: rand(0, TAU),
      sp: rand(1, 3),
      sprite: rim ? (Math.random() < 0.5 ? 2 : 1) : k > 0.7 ? 1 : Math.random() < 0.08 ? 3 : 0,
    });
  }

  const word = CONFIG.name.toUpperCase();
  let ringText = "";
  while (ringText.length < 30) ringText += word + " ♥ ";
  const ring = ringText.split("");

  const bg = Array.from({ length: 22 }, () => ({
    xr: Math.random(),
    y: Math.random(),
    sp: rand(0.012, 0.03),
    sz: rand(10, 24),
    ph: rand(0, TAU),
  }));
  const sparks: Spark[] = [];
  let boost = 0;

  const unitFn = () => Math.min(w * 0.62, h * 0.46) / 34;

  return {
    frame(t, dt) {
      // background
      const g = ctx.createRadialGradient(w / 2, h * 0.46, 0, w / 2, h * 0.46, Math.max(w, h) * 0.75);
      g.addColorStop(0, "#2b0a3d");
      g.addColorStop(0.55, "#12051f");
      g.addColorStop(1, "#05020a");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // floating tiny hearts
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const b of bg) {
        b.y -= b.sp * dt;
        if (b.y < -0.05) b.y = 1.05;
        ctx.globalAlpha = 0.16 + 0.12 * Math.sin(t + b.ph);
        ctx.fillStyle = "#ff7eb6";
        ctx.font = `${b.sz}px sans-serif`;
        ctx.fillText("♥", b.xr * w + Math.sin(t * 0.6 + b.ph) * 14, b.y * h);
      }
      ctx.globalAlpha = 1;

      boost *= Math.pow(0.02, dt);
      const beatPh = Math.max(0, Math.sin(t * 3.4));
      const beat = 1 + 0.055 * Math.pow(beatPh, 10) + 0.03 * Math.pow(Math.max(0, Math.sin(t * 3.4 - 1)), 10) + boost * 0.12;

      const unit = unitFn();
      const cx = w / 2;
      const cy = h * 0.41;
      const theta = Math.sin(t * 0.45) * 0.78;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);
      const CAM = 900;

      // ring items
      const tilt = 0.38;
      const R = 23.5;
      const items: { x: number; y: number; z: number; ch: string; s: number }[] = [];
      const n = ring.length;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + t * 0.45;
        const x = R * Math.cos(a) * unit;
        const z0 = R * Math.sin(a) * unit;
        const y = -z0 * Math.sin(tilt);
        const z = z0 * Math.cos(tilt);
        const ps = CAM / (CAM - z);
        items.push({ x: cx + x * ps * beat, y: cy + y * ps * beat, z, ch: ring[i], s: ps });
      }
      const fontPx = clamp(unit * 1.5, 13, 30);
      const drawRing = (front: boolean) => {
        ctx.font = `700 ${fontPx}px "JetBrains Mono", monospace`;
        for (const it of items) {
          if (front !== it.z >= 0) continue;
          const depth = clamp((it.z / (R * unit) + 1) / 2);
          ctx.globalAlpha = 0.25 + depth * 0.75;
          ctx.fillStyle = it.ch === "♥" ? "#ff4d8d" : "#ffe3f1";
          ctx.save();
          ctx.translate(it.x, it.y);
          ctx.scale(it.s, it.s);
          ctx.shadowColor = "rgba(255,90,160,0.9)";
          ctx.shadowBlur = 10;
          ctx.fillText(it.ch, 0, 0);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      };

      drawRing(false);

      // heart particles
      ctx.globalCompositeOperation = "lighter";
      for (const p of parts) {
        const wob = 0.16;
        const x = p.hx + Math.sin(t * p.sp + p.ph) * wob;
        const y = p.hy + Math.cos(t * p.sp * 0.8 + p.ph) * wob;
        const z = p.hz + Math.sin(t * p.sp * 0.6 + p.ph) * wob;
        const xr = x * ct + z * st;
        const zr = -x * st + z * ct;
        const ps = CAM / (CAM - zr * unit);
        const sx = cx + xr * unit * ps * beat;
        const sy = cy + y * unit * ps * beat;
        const sz = p.size * ps * (unit / 10) * 2.4;
        const tw = 0.55 + 0.45 * Math.sin(t * 3 * p.sp + p.ph);
        ctx.globalAlpha = clamp(0.35 + 0.65 * tw) * (p.k > 0.95 ? 1 : 0.85);
        ctx.drawImage(sprites[p.sprite], sx - sz, sy - sz, sz * 2, sz * 2);
      }
      ctx.globalAlpha = 1;

      // sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 160 * dt;
        s.life -= dt;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = clamp(s.life);
        const sz = 7;
        ctx.drawImage(sprites[s.hue], s.x - sz, s.y - sz, sz * 2, sz * 2);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      drawRing(true);
    },
    resize(nw, nh) {
      w = nw;
      h = nh;
    },
    pointer(x, y) {
      boost = 1;
      for (let i = 0; i < 26; i++) {
        const a = rand(0, TAU);
        const sp = rand(60, 260);
        sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, life: rand(0.6, 1.4), hue: Math.floor(rand(0, 4)) });
      }
    },
  };
}

export default function HeartParticles() {
  const ref = useCanvasScene(createHeart);
  return (
    <div className="absolute inset-0">
      <canvas ref={ref} className="cursor-pointer" />
      <div className="pointer-events-none absolute inset-x-0 top-[9%] flex justify-center px-4 md:top-[6%]">
        <span className="glass animate-fade-up rounded-full px-4 py-1.5 font-mono text-[11px] tracking-widest text-pink-200/90">
          <span className="text-pink-400">while</span>(<span className="text-amber-200">true</span>) heart.beat();
        </span>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-28 flex flex-col items-center px-4 text-center md:bottom-32">
        <h2 className="name-glow animate-fade-up font-script text-5xl text-pink-100 sm:text-6xl">{CONFIG.name}</h2>
        <p className="animate-fade-up mt-1 text-sm text-purple-100/75" style={{ animationDelay: "0.3s" }}>
          2,800 particles, 1 big smile — yours 💗 <span className="opacity-60">(tap the heart!)</span>
        </p>
      </div>
    </div>
  );
}
