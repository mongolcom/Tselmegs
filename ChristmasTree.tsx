import { useCanvasScene, type SceneAPI } from "../hooks/useCanvasScene";
import { CONFIG } from "../config";
import { TAU, clamp, rand, pick } from "../utils/math";

const GLYPHS = ["{", "}", "<", ">", "/", ";", "=", "(", ")", "[", "]", "#", "$", "&", "*", "+", "0", "1", "0", "1", "~", "!", "?", "%"];
const GREENS = [
  "hsl(135,75%,55%)",
  "hsl(150,80%,62%)",
  "hsl(120,60%,42%)",
  "hsl(160,85%,68%)",
  "hsl(100,70%,50%)",
  "hsl(140,100%,88%)",
];
const BROWNS = ["hsl(28,60%,40%)", "hsl(24,55%,32%)", "hsl(32,65%,50%)"];

const ORNAMENT_COLORS: [number, number, number][] = [
  [255, 60, 80],
  [255, 200, 70],
  [90, 170, 255],
  [255, 120, 200],
  [200, 120, 255],
  [255, 255, 255],
];

function glyphSprite(ch: string, color: string, glow: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 48;
  const g = c.getContext("2d")!;
  g.font = '700 30px "JetBrains Mono", monospace';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = color;
  g.shadowColor = color;
  g.shadowBlur = glow;
  g.fillText(ch, 24, 25);
  return c;
}

function orbSprite([r, gc, b]: [number, number, number]) {
  const c = document.createElement("canvas");
  c.width = c.height = 48;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(18, 17, 1, 24, 24, 20);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, `rgba(${r},${gc},${b},1)`);
  grad.addColorStop(1, `rgba(${Math.floor(r * 0.45)},${Math.floor(gc * 0.45)},${Math.floor(b * 0.45)},1)`);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(24, 24, 18, 0, TAU);
  g.fill();
  return c;
}

function haloSprite([r, gc, b]: [number, number, number]) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, `rgba(${r},${gc},${b},0.95)`);
  grad.addColorStop(0.3, `rgba(${r},${gc},${b},0.35)`);
  grad.addColorStop(1, `rgba(${r},${gc},${b},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

interface Pt {
  a: number;
  y: number;
  r: number;
  spr: HTMLCanvasElement;
  size: number;
  ph: number;
}

const T = 5; // tiers
const RMAX = 12;
const Y_TOP = -14;
const Y_BOT = 14;

function surfaceR(yn: number) {
  const tier = Math.min(T - 1, Math.floor(yn * T));
  const local = yn * T - tier;
  const end = RMAX * (0.35 + (0.65 * (tier + 1)) / T);
  const start = end * 0.52;
  return start + (end - start) * Math.pow(local, 0.92);
}

function createTree(ctx: CanvasRenderingContext2D, W: number, H: number): SceneAPI {
  let w = W;
  let h = H;

  // sprites
  const greenSprites: HTMLCanvasElement[][] = GREENS.map((col) => GLYPHS.map((g) => glyphSprite(g, col, 8)));
  const brownSprites = BROWNS.map((col) => ["#", "|", "H", "I", "0", "1"].map((g) => glyphSprite(g, col, 3))).flat();
  const orbs = ORNAMENT_COLORS.map(orbSprite);
  const halos = ORNAMENT_COLORS.map(haloSprite);
  const starHalo = haloSprite([255, 220, 110]);
  const snowGlow = haloSprite([255, 255, 255]);

  // foliage
  const foliage: Pt[] = [];
  for (let i = 0; i < 1100; i++) {
    const yn = Math.pow(Math.random(), 0.85);
    const rs = surfaceR(yn);
    const r = rs * (Math.random() < 0.6 ? rand(0.92, 1.02) : Math.sqrt(Math.random()));
    const ci = Math.random() < 0.08 ? 5 : Math.floor(rand(0, 5));
    foliage.push({
      a: rand(0, TAU),
      y: Y_TOP + yn * (Y_BOT - Y_TOP),
      r,
      spr: pick(greenSprites[ci]),
      size: rand(0.8, 1.25),
      ph: rand(0, TAU),
    });
  }
  // trunk
  const trunk: Pt[] = [];
  for (let i = 0; i < 80; i++) {
    trunk.push({
      a: rand(0, TAU),
      y: rand(Y_BOT - 1, Y_BOT + 4.5),
      r: rand(0, 1.9),
      spr: pick(brownSprites),
      size: rand(0.9, 1.2),
      ph: rand(0, TAU),
    });
  }
  // ornaments
  const ornaments = Array.from({ length: 30 }, () => {
    const yn = rand(0.12, 0.97);
    return {
      a: rand(0, TAU),
      y: Y_TOP + yn * (Y_BOT - Y_TOP),
      r: surfaceR(yn) * 1.04,
      c: Math.floor(rand(0, 6)),
      ph: rand(0, TAU),
      size: rand(0.9, 1.35),
    };
  });
  // garland lights
  const L = 150;
  const lights = Array.from({ length: L }, (_, j) => {
    const yn = 0.04 + (j / L) * 0.94;
    return {
      a: yn * TAU * 6.5,
      y: Y_TOP + yn * (Y_BOT - Y_TOP),
      r: surfaceR(yn) * 1.06,
      c: j % 4 === 0 ? 1 : j % 4 === 1 ? 5 : j % 4 === 2 ? 3 : 2,
    };
  });

  // snow & stars
  const flakes = Array.from({ length: 150 }, () => ({
    xr: Math.random(),
    yr: Math.random(),
    r: rand(0.8, 2.6),
    vy: rand(18, 55),
    ph: rand(0, TAU),
    dr: rand(8, 26),
  }));
  const stars = Array.from({ length: 90 }, () => ({
    xr: Math.random(),
    yr: Math.random() * 0.7,
    r: rand(0.4, 1.4),
    ph: rand(0, TAU),
  }));
  const sparks: { x: number; y: number; vx: number; vy: number; life: number; c: number }[] = [];
  let flash = 0;

  const unitFn = () => Math.min((h * 0.6) / 36, (w * 0.86) / 27);

  function drawStar(cx: number, cy: number, R: number, rot: number, t: number) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = "lighter";
    const pulse = 0.8 + 0.2 * Math.sin(t * 3) + flash * 0.6;
    const hs = R * 7 * pulse;
    ctx.drawImage(starHalo, -hs, -hs, hs * 2, hs * 2);
    ctx.globalCompositeOperation = "source-over";
    // rays
    ctx.save();
    ctx.rotate(rot);
    ctx.strokeStyle = "rgba(255,240,170,0.55)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const len = R * (i % 2 ? 2.2 : 3.2) * pulse;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.restore();
    // star body
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 === 0 ? R : R * 0.45;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, "#fffbe0");
    g.addColorStop(1, "#ffc83a");
    ctx.fillStyle = g;
    ctx.shadowColor = "#ffd34d";
    ctx.shadowBlur = 18;
    ctx.fill();
    ctx.restore();
  }

  return {
    frame(t, dt) {
      // ---------- sky
      const sg = ctx.createLinearGradient(0, 0, 0, h);
      sg.addColorStop(0, "#050816");
      sg.addColorStop(0.55, "#0c1634");
      sg.addColorStop(1, "#1d2a55");
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, w, h);
      for (const s of stars) {
        ctx.fillStyle = `rgba(255,255,255,${0.3 + 0.7 * Math.abs(Math.sin(t * 1.3 + s.ph))})`;
        ctx.beginPath();
        ctx.arc(s.xr * w, s.yr * h, s.r, 0, TAU);
        ctx.fill();
      }

      const unit = unitFn();
      const cx = w / 2;
      const cy = h > w * 1.3 ? h * 0.5 : h * 0.455;
      const groundY = cy + (Y_BOT + 4.5) * unit;
      flash *= Math.pow(0.05, dt);

      // distant snowy hills
      ctx.fillStyle = "#16224a";
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 10; x += 10) {
        ctx.lineTo(x, groundY - unit * 1.2 + Math.sin(x * 0.006 + 1) * unit * 1.6 + Math.sin(x * 0.017) * unit * 0.5);
      }
      ctx.lineTo(w, h);
      ctx.fill();
      // snow ground
      const gg = ctx.createLinearGradient(0, groundY - unit * 2, 0, h);
      gg.addColorStop(0, "#9db4ea");
      gg.addColorStop(0.3, "#5f78bd");
      gg.addColorStop(1, "#243063");
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 10; x += 10) {
        ctx.lineTo(x, groundY - unit * 0.1 + Math.sin(x * 0.012 + 0.6) * unit * 0.6 + Math.sin(x * 0.03) * unit * 0.2);
      }
      ctx.lineTo(w, h);
      ctx.fill();

      // ---------- tree
      const theta = t * 0.55;
      const CAM = 900;

      ctx.textAlign = "center";
      // soft glow behind tree
      ctx.globalCompositeOperation = "lighter";
      const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, unit * 20);
      bg.addColorStop(0, "rgba(60,255,140,0.14)");
      bg.addColorStop(1, "rgba(60,255,140,0)");
      ctx.fillStyle = bg;
      ctx.fillRect(cx - unit * 20, cy - unit * 20, unit * 40, unit * 40);
      ctx.globalCompositeOperation = "source-over";

      const project = (a: number, y: number, r: number) => {
        const x0 = Math.cos(a + theta) * r;
        const z0 = Math.sin(a + theta) * r;
        const ps = CAM / (CAM - z0 * unit);
        return { x: cx + x0 * unit * ps, y: cy + y * unit * ps, z: z0, ps };
      };

      // trunk
      for (const p of trunk) {
        const q = project(p.a, p.y, p.r);
        const sz = 13 * p.size * (unit / 12) * q.ps;
        ctx.globalAlpha = 0.9;
        ctx.drawImage(p.spr, q.x - sz / 2, q.y - sz / 2, sz, sz);
      }

      // foliage (back first)
      type Item = { x: number; y: number; z: number; ps: number; p: Pt };
      const items: Item[] = [];
      for (const p of foliage) {
        const q = project(p.a, p.y, p.r);
        items.push({ ...q, p });
      }
      items.sort((a, b) => a.z - b.z);
      for (const it of items) {
        const depth = clamp((it.z / RMAX + 1) / 2);
        const tw = 0.82 + 0.18 * Math.sin(t * 2 + it.p.ph);
        ctx.globalAlpha = (0.28 + 0.72 * depth) * tw;
        const sz = 15 * it.p.size * (unit / 12) * it.ps;
        ctx.drawImage(it.p.spr, it.x - sz / 2, it.y - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;

      // ornaments
      for (const o of ornaments) {
        const q = project(o.a, o.y, o.r);
        const depth = clamp((q.z / RMAX + 1) / 2);
        const tw = 0.6 + 0.4 * Math.sin(t * 2.4 + o.ph);
        const sz = 9 * o.size * (unit / 12) * q.ps;
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = (0.25 + 0.55 * tw + flash * 0.4) * (0.4 + 0.6 * depth);
        ctx.drawImage(halos[o.c], q.x - sz * 2, q.y - sz * 2, sz * 4, sz * 4);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 0.45 + 0.55 * depth;
        ctx.drawImage(orbs[o.c], q.x - sz, q.y - sz, sz * 2, sz * 2);
      }

      // garland lights (chasing twinkle)
      ctx.globalCompositeOperation = "lighter";
      for (let j = 0; j < lights.length; j++) {
        const l = lights[j];
        const q = project(l.a, l.y, l.r);
        const depth = clamp((q.z / RMAX + 1) / 2);
        const chase = Math.pow(0.5 + 0.5 * Math.sin(t * 3.2 - j * 0.28), 3);
        const sz = 7 * (unit / 12) * q.ps;
        ctx.globalAlpha = (0.12 + 0.88 * chase + flash * 0.3) * (0.35 + 0.65 * depth);
        ctx.drawImage(halos[l.c], q.x - sz, q.y - sz, sz * 2, sz * 2);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      // star
      const sy = cy + (Y_TOP - 1.7) * unit;
      drawStar(cx, sy, unit * 1.9, t * 0.4, t);

      // sparkle sparks
      ctx.globalCompositeOperation = "lighter";
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 120 * dt;
        s.life -= dt;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = clamp(s.life);
        ctx.drawImage(halos[s.c], s.x - 8, s.y - 8, 16, 16);
      }
      ctx.globalAlpha = 1;

      // snow
      for (const f of flakes) {
        f.yr += (f.vy * dt) / h;
        f.xr += (Math.sin(t * 0.8 + f.ph) * f.dr * dt) / w;
        if (f.yr > 1.02) {
          f.yr = -0.02;
          f.xr = Math.random();
        }
        ctx.globalAlpha = 0.45 + 0.4 * f.r / 2.6;
        const s = f.r * 3.4;
        ctx.drawImage(snowGlow, f.xr * w - s, f.yr * h - s, s * 2, s * 2);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    },
    resize(nw, nh) {
      w = nw;
      h = nh;
    },
    pointer(x, y) {
      flash = 1;
      for (let i = 0; i < 28; i++) {
        const a = rand(0, TAU);
        const sp = rand(50, 220);
        sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: rand(0.7, 1.5), c: Math.floor(rand(0, 6)) });
      }
    },
  };
}

export default function ChristmasTree() {
  const ref = useCanvasScene(createTree);
  return (
    <div className="absolute inset-0">
      <canvas ref={ref} className="cursor-pointer" />
      <div className="pointer-events-none absolute inset-x-0 top-[8%] flex flex-col items-center px-4 text-center md:top-[6%]">
        <span className="glass animate-fade-up hidden rounded-full px-4 py-1.5 font-mono text-[11px] tracking-widest text-emerald-200/90 md:inline-flex">
          &lt;<span className="text-emerald-300">ChristmasTree</span> glyphs={"{1100}"} /&gt;
        </span>
        <h2
          className="animate-fade-up font-script text-5xl leading-none text-emerald-50 sm:text-6xl md:mt-3"
          style={{ animationDelay: "0.2s", textShadow: "0 0 18px rgba(80,255,170,.55), 0 0 40px rgba(255,220,120,.35)" }}
        >
          {CONFIG.treeCaption}
        </h2>
        <p
          className="animate-fade-up mt-1 font-script text-2xl text-amber-100 sm:text-3xl"
          style={{ animationDelay: "0.4s", textShadow: "0 0 14px rgba(255,210,120,.5)" }}
        >
          {CONFIG.treeSub}
        </p>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-24 flex flex-col items-center px-4 text-center md:bottom-28">
        <p
          className="animate-fade-up font-script text-5xl text-white sm:text-6xl"
          style={{ textShadow: "0 0 14px rgba(255,200,230,.7), 0 2px 10px rgba(10,10,40,.9)" }}
        >
          {CONFIG.name}
        </p>
        <p className="mt-0.5 font-mono text-[11px] text-indigo-100/80">tap the tree for magic ✨</p>
      </div>
    </div>
  );
}
