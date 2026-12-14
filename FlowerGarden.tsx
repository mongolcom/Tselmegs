import { useCanvasScene, type SceneAPI } from "../hooks/useCanvasScene";
import { CONFIG } from "../config";
import { TAU, clamp, rand, pick, easeOutCubic, easeOutBack } from "../utils/math";

type Kind = "cosmos" | "daisy" | "rose" | "sunflower" | "tulip";

interface Flower {
  xr: number; // x relative to width
  hr: number; // stem height relative to canvas height
  bend: number;
  born: number;
  kind: Kind;
  hue: number;
  sat: number;
  petals: number;
  sizeMul: number;
  phase: number;
  rot: number;
  stemHue: number;
  dying?: number;
  // runtime
  headX: number;
  headY: number;
  bloom: number;
}

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  size: number;
  hue: number;
  ph: number;
}

const KINDS: Kind[] = ["cosmos", "daisy", "rose", "sunflower", "tulip", "rose", "cosmos", "tulip"];

function colorFor(kind: Kind) {
  switch (kind) {
    case "cosmos":
      return { hue: pick([325, 335, 345, 285, 270]), sat: 85 };
    case "daisy":
      return { hue: pick([330, 200, 40, 0]), sat: pick([20, 35]) };
    case "rose":
      return { hue: pick([345, 350, 355, 5, 330, 20]), sat: 78 };
    case "sunflower":
      return { hue: 45, sat: 96 };
    case "tulip":
      return { hue: pick([335, 350, 280, 5, 320]), sat: 82 };
  }
}

function petalPath(ctx: CanvasRenderingContext2D, s: number, wid: number) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(s * wid, -s * 0.22, s * wid * 0.95, -s * 0.85, 0, -s);
  ctx.bezierCurveTo(-s * wid * 0.95, -s * 0.85, -s * wid, -s * 0.22, 0, 0);
  ctx.closePath();
}

function makeGlowSprite() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,200,1)");
  grad.addColorStop(0.25, "rgba(200,255,140,0.55)");
  grad.addColorStop(1, "rgba(160,255,120,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hh = (((h % 360) + 360) % 360) / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [Math.round(f(hh + 1 / 3) * 255), Math.round(f(hh) * 255), Math.round(f(hh - 1 / 3) * 255)];
}

function easedGradient(g: CanvasGradient, rgb: string, alpha: number) {
  // gaussian-ish falloff so there is no visible "edge" where the glow ends
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = alpha * Math.pow(1 - t, 3);
    g.addColorStop(t, `rgba(${rgb},${i === n ? 0 : a.toFixed(4)})`);
  }
  return g;
}

function createGarden(ctx: CanvasRenderingContext2D, W: number, H: number): SceneAPI {
  let w = W;
  let h = H;
  let now = 0;
  const flowers: Flower[] = [];
  const petals: Petal[] = [];
  const glow = makeGlowSprite();
  const stars = Array.from({ length: 110 }, () => ({
    xr: Math.random(),
    yr: Math.random() * 0.62,
    r: rand(0.4, 1.5),
    ph: rand(0, TAU),
    sp: rand(0.8, 2.6),
  }));
  const flies = Array.from({ length: 34 }, () => ({
    xr: Math.random(),
    yr: rand(0.45, 0.92),
    a: rand(0, TAU),
    sp: rand(8, 22),
    ph: rand(0, TAU),
  }));
  let shoot: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
  let nextShoot = 3;
  let nextAuto = 0;
  let nextDrop = 0;

  const scale = () => clamp(Math.min(w, h * 0.95) / 520, 0.7, 1.4);
  const groundY = (x: number) => h * 0.87 + Math.sin(x * 0.008 + 1) * 9 + Math.sin(x * 0.021) * 4;
  const maxFlowers = () => clamp(Math.floor(w / 42), 12, 34);

  function plant(xr: number, headY: number | undefined, delay = 0) {
    const kind = pick(KINDS);
    const { hue, sat } = colorFor(kind);
    const x = xr * w;
    const baseY = groundY(x) + 6;
    const hr =
      headY !== undefined ? clamp((baseY - headY) / h, 0.14, 0.78) : rand(0.2, 0.56);
    flowers.push({
      xr,
      hr,
      bend: rand(-26, 26),
      born: now + delay,
      kind,
      hue,
      sat,
      petals: kind === "daisy" ? 14 : kind === "sunflower" ? 24 : 8,
      sizeMul: kind === "sunflower" ? rand(1.05, 1.3) : rand(0.8, 1.15),
      phase: rand(0, TAU),
      rot: rand(-0.25, 0.25),
      stemHue: rand(128, 156),
      headX: x,
      headY: baseY,
      bloom: 0,
    });
    // cap
    const alive = flowers.filter((f) => f.dying === undefined);
    if (alive.length > maxFlowers()) alive[0].dying = now;
  }

  function seed() {
    const n = clamp(Math.floor(w / 110), 4, 11);
    for (let i = 0; i < n; i++) {
      plant((i + 0.5 + rand(-0.3, 0.3)) / n, undefined, 0.3 + i * 0.42);
    }
  }
  seed();

  function drawSky(t: number) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#06020f");
    g.addColorStop(0.45, "#190a38");
    g.addColorStop(0.78, "#4b1a5e");
    g.addColorStop(1, "#7a2a6a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    for (const s of stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(t * s.sp + s.ph));
      ctx.fillStyle = `rgba(255,240,255,${a})`;
      ctx.beginPath();
      ctx.arc(s.xr * w, s.yr * h, s.r, 0, TAU);
      ctx.fill();
    }

    // moon
    const mr = Math.min(w, h) * 0.065;
    const mx = w * 0.84;
    const my = h * 0.16;
    const mg = easedGradient(ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 5), "255,230,255", 0.4);
    ctx.fillStyle = mg;
    ctx.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
    ctx.fillStyle = "#fff4e0";
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(220,190,200,0.35)";
    for (const [dx, dy, r] of [
      [-0.3, -0.2, 0.2],
      [0.25, 0.15, 0.28],
      [-0.1, 0.4, 0.13],
    ]) {
      ctx.beginPath();
      ctx.arc(mx + dx * mr, my + dy * mr, r * mr, 0, TAU);
      ctx.fill();
    }
  }

  function drawHills() {
    // far hills
    ctx.fillStyle = "#2a1040";
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 8; x += 8) {
      ctx.lineTo(x, h * 0.8 + Math.sin(x * 0.006 + 2) * 22 + Math.sin(x * 0.015) * 8);
    }
    ctx.lineTo(w, h);
    ctx.fill();
    // near ground
    const g = ctx.createLinearGradient(0, h * 0.84, 0, h);
    g.addColorStop(0, "#1a0b2e");
    g.addColorStop(1, "#08030f");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, groundY(x));
    ctx.lineTo(w, h);
    ctx.fill();
  }

  function drawLeaf(x: number, y: number, ang: number, len: number, hue: number, light: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = `hsl(${hue},52%,${light}%)`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.45, -len * 0.38, len, 0);
    ctx.quadraticCurveTo(len * 0.45, len * 0.38, 0, 0);
    ctx.fill();
    ctx.strokeStyle = `hsla(${hue},55%,${light + 14}%,0.7)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len * 0.85, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawHead(f: Flower, size: number) {
    const { hue, sat } = f;
    switch (f.kind) {
      case "cosmos": {
        const n = f.petals;
        for (let layer = 0; layer < 2; layer++) {
          const s = size * (layer === 0 ? 1 : 0.78);
          const g = ctx.createLinearGradient(0, 0, 0, -s);
          g.addColorStop(0, `hsl(${hue + 20},${sat}%,${layer ? 48 : 38}%)`);
          g.addColorStop(0.6, `hsl(${hue},${sat}%,${layer ? 70 : 62}%)`);
          g.addColorStop(1, `hsl(${hue - 10},${sat}%,${layer ? 88 : 80}%)`);
          ctx.fillStyle = g;
          for (let i = 0; i < n; i++) {
            ctx.save();
            ctx.rotate((i * TAU) / n + layer * (TAU / n / 2));
            petalPath(ctx, s, 0.46);
            ctx.fill();
            ctx.restore();
          }
        }
        ctx.fillStyle = "#ffd447";
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.14, 0, TAU);
        ctx.fill();
        break;
      }
      case "daisy": {
        const n = f.petals;
        for (let layer = 0; layer < 2; layer++) {
          const s = size * (layer === 0 ? 1 : 0.85);
          const g = ctx.createLinearGradient(0, 0, 0, -s);
          g.addColorStop(0, `hsl(${hue},${sat}%,${layer ? 86 : 80}%)`);
          g.addColorStop(1, `hsl(${hue},${sat + 10}%,${layer ? 98 : 94}%)`);
          ctx.fillStyle = g;
          for (let i = 0; i < n; i++) {
            ctx.save();
            ctx.rotate((i * TAU) / n + layer * (TAU / n / 2));
            petalPath(ctx, s, 0.2);
            ctx.fill();
            ctx.restore();
          }
        }
        ctx.fillStyle = "#ffc933";
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.24, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#e08a00";
        for (let i = 0; i < 18; i++) {
          const a = i * 2.39996;
          const r = size * 0.2 * Math.sqrt(i / 18);
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r, Math.sin(a) * r, size * 0.022, 0, TAU);
          ctx.fill();
        }
        break;
      }
      case "rose": {
        const k = 5;
        const layers = 6;
        for (let i = 0; i < layers; i++) {
          const r = size * (0.95 - i * 0.14);
          const L = 34 + i * 6.5;
          ctx.fillStyle = `hsl(${hue},${sat}%,${L}%)`;
          ctx.strokeStyle = `hsla(${hue},${sat}%,${L - 14}%,0.9)`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          const off = i * 0.55;
          for (let a = 0; a <= TAU + 0.05; a += 0.08) {
            const rr = r * (0.8 + 0.2 * Math.cos(k * a + off));
            const px = Math.cos(a + off * 0.4) * rr;
            const py = Math.sin(a + off * 0.4) * rr;
            if (a === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        // centre spiral
        ctx.strokeStyle = `hsla(${hue},${sat}%,25%,0.85)`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let a = 0; a < TAU * 2.2; a += 0.15) {
          const r = (a / (TAU * 2.2)) * size * 0.24;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        break;
      }
      case "sunflower": {
        const n = f.petals;
        for (let layer = 0; layer < 2; layer++) {
          const s = size * (layer === 0 ? 1 : 0.88);
          ctx.fillStyle = `hsl(${hue - (layer ? 0 : 6)},${sat}%,${layer ? 58 : 48}%)`;
          for (let i = 0; i < n; i++) {
            ctx.save();
            ctx.rotate((i * TAU) / n + layer * (TAU / n / 2));
            petalPath(ctx, s, 0.2);
            ctx.fill();
            ctx.restore();
          }
        }
        ctx.fillStyle = "#3b1f0e";
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.42, 0, TAU);
        ctx.fill();
        const seeds = 120;
        for (let i = 0; i < seeds; i++) {
          const a = i * 2.39996;
          const r = size * 0.4 * Math.sqrt(i / seeds);
          ctx.fillStyle = i % 3 === 0 ? "#8a5a22" : i % 3 === 1 ? "#5a3414" : "#2a1408";
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r, Math.sin(a) * r, size * 0.024, 0, TAU);
          ctx.fill();
        }
        break;
      }
      case "tulip": {
        const drawPetal = (rot: number, L: number, wid: number) => {
          ctx.save();
          ctx.rotate(rot);
          const g = ctx.createLinearGradient(0, 0, 0, -size * 1.2);
          g.addColorStop(0, `hsl(${hue},${sat}%,${L - 12}%)`);
          g.addColorStop(1, `hsl(${hue},${sat}%,${L + 12}%)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(-size * wid, -size * 0.1, -size * wid * 0.95, -size * 0.85, 0, -size * 1.15);
          ctx.bezierCurveTo(size * wid * 0.95, -size * 0.85, size * wid, -size * 0.1, 0, 0);
          ctx.fill();
          ctx.restore();
        };
        ctx.translate(0, size * 0.45);
        drawPetal(-0.42, 46, 0.5);
        drawPetal(0.42, 46, 0.5);
        drawPetal(0, 58, 0.5);
        break;
      }
    }
  }

  function drawFlower(f: Flower, t: number, s: number) {
    const age = t - f.born;
    if (age < 0) return;
    let alpha = 1;
    if (f.dying !== undefined) alpha = 1 - clamp((t - f.dying) / 1.3);
    if (alpha <= 0) return;

    const x = f.xr * w;
    const baseY = groundY(x) + 6;
    const hgt = f.hr * h;
    const p = easeOutCubic(clamp(age / 2.4));
    const sway = Math.sin(t * 1.1 + f.phase) * 6 * s * p;

    const p0 = { x, y: baseY };
    const p1 = { x: x + f.bend * s * 0.3 + sway * 0.3, y: baseY - hgt * 0.55 };
    const p2 = { x: x + f.bend * s + sway, y: baseY - hgt };
    const pt = (u: number) => {
      const a = (1 - u) * (1 - u);
      const b = 2 * (1 - u) * u;
      const c = u * u;
      return { x: a * p0.x + b * p1.x + c * p2.x, y: a * p0.y + b * p1.y + c * p2.y };
    };
    const tang = (u: number) => {
      const dx = 2 * (1 - u) * (p1.x - p0.x) + 2 * u * (p2.x - p1.x);
      const dy = 2 * (1 - u) * (p1.y - p0.y) + 2 * u * (p2.y - p1.y);
      return Math.atan2(dy, dx);
    };

    ctx.save();
    ctx.globalAlpha = alpha;

    // stem
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3.4 * s;
    ctx.strokeStyle = `hsl(${f.stemHue},50%,30%)`;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    const steps = 24;
    for (let i = 1; i <= steps; i++) {
      const q = pt((p * i) / steps);
      ctx.lineTo(q.x, q.y);
    }
    ctx.stroke();

    // leaves
    const leafDefs: [number, number][] = [
      [0.26, -1],
      [0.44, 1],
      [0.6, -1],
    ];
    for (const [u, side] of leafDefs) {
      if (p <= u) continue;
      const lp = easeOutCubic(clamp((p - u) / 0.3));
      const q = pt(u);
      drawLeaf(q.x, q.y, tang(u) + side * 0.95, 38 * s * lp * (1 - u * 0.45), f.stemHue, 30 + u * 14);
    }

    // head
    const b = clamp((age - 1.5) / 2.6);
    f.bloom = b;
    const head = pt(p);
    f.headX = head.x;
    f.headY = head.y;
    if (b > 0) {
      const grow = easeOutBack(b);
      const size = 38 * s * f.sizeMul * Math.max(0.001, grow);
      // soft glow
      ctx.globalCompositeOperation = "lighter";
      const gl = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, size * 2.6);
      const [gr, gg, gb] = hslToRgb(f.hue, 0.9, 0.65);
      easedGradient(gl, `${gr},${gg},${gb}`, 0.3 * b);
      ctx.fillStyle = gl;
      ctx.fillRect(head.x - size * 2.6, head.y - size * 2.6, size * 5.2, size * 5.2);
      ctx.globalCompositeOperation = "source-over";

      ctx.translate(head.x, head.y);
      ctx.rotate(f.rot + Math.sin(t * 0.7 + f.phase) * 0.07 + (f.kind === "tulip" ? 0 : b * 0.6 * Math.sin(f.phase)));
      drawHead(f, size);
    }
    ctx.restore();
  }

  function spawnPetal(x: number, y: number, hue: number) {
    petals.push({
      x,
      y,
      vx: rand(-14, 14),
      vy: rand(14, 34),
      rot: rand(0, TAU),
      vr: rand(-2.5, 2.5),
      size: rand(3.5, 7),
      hue,
      ph: rand(0, TAU),
    });
  }

  return {
    frame(t, dt) {
      now = t;
      drawSky(t);

      // shooting star
      if (t > nextShoot && !shoot) {
        shoot = { x: rand(w * 0.1, w * 0.7), y: rand(0, h * 0.25), vx: rand(380, 520), vy: rand(140, 220), life: 0 };
        nextShoot = t + rand(6, 11);
      }
      if (shoot) {
        shoot.x += shoot.vx * dt;
        shoot.y += shoot.vy * dt;
        shoot.life += dt;
        const a = clamp(1 - shoot.life / 1.1);
        const g = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx * 0.18, shoot.y - shoot.vy * 0.18);
        g.addColorStop(0, `rgba(255,255,255,${a})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(shoot.x, shoot.y);
        ctx.lineTo(shoot.x - shoot.vx * 0.18, shoot.y - shoot.vy * 0.18);
        ctx.stroke();
        if (shoot.life > 1.1) shoot = null;
      }

      drawHills();

      const s = scale();
      for (const f of flowers) drawFlower(f, t, s);
      // cleanup dead
      for (let i = flowers.length - 1; i >= 0; i--) {
        const f = flowers[i];
        if (f.dying !== undefined && t - f.dying > 1.3) flowers.splice(i, 1);
      }

      // auto planting
      if (t > nextAuto) {
        plant(rand(0.04, 0.96), undefined);
        nextAuto = t + rand(1.6, 2.8);
      }

      // falling petals
      if (t > nextDrop) {
        const mature = flowers.filter((f) => f.bloom > 0.95 && f.dying === undefined);
        if (mature.length) {
          const f = pick(mature);
          spawnPetal(f.headX, f.headY, f.hue);
        }
        nextDrop = t + rand(0.18, 0.45);
      }
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        p.x += (p.vx + Math.sin(t * 2 + p.ph) * 22) * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.y > groundY(p.x) || p.x < -20 || p.x > w + 20) {
          petals.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = `hsla(${p.hue},85%,78%,0.85)`;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      // fireflies
      ctx.globalCompositeOperation = "lighter";
      for (const fl of flies) {
        fl.a += Math.sin(t * 0.6 + fl.ph) * dt * 1.4;
        fl.xr += (Math.cos(fl.a) * fl.sp * dt) / w;
        fl.yr += (Math.sin(fl.a) * fl.sp * dt) / h;
        if (fl.xr < -0.05) fl.xr = 1.05;
        if (fl.xr > 1.05) fl.xr = -0.05;
        fl.yr = clamp(fl.yr, 0.35, 0.95);
        const a = 0.25 + 0.75 * Math.max(0, Math.sin(t * 1.8 + fl.ph));
        ctx.globalAlpha = a;
        const sz = 22 * clamp(scale(), 0.8, 1.2);
        ctx.drawImage(glow, fl.xr * w - sz / 2, fl.yr * h - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    },
    resize(nw, nh) {
      w = nw;
      h = nh;
    },
    pointer(x, y) {
      const baseY = groundY(x);
      plant(clamp(x / w, 0.02, 0.98), y < baseY - 50 ? y : undefined);
      const last = flowers[flowers.length - 1];
      for (let i = 0; i < 7; i++) spawnPetal(x + rand(-10, 10), y + rand(-10, 10), last.hue);
    },
  };
}

export default function FlowerGarden() {
  const ref = useCanvasScene(createGarden);
  return (
    <div className="absolute inset-0">
      <canvas ref={ref} className="cursor-pointer" />
      <div className="pointer-events-none absolute inset-x-0 top-[10%] flex flex-col items-center px-4 text-center md:top-[7%]">
        <p className="animate-fade-up font-mono text-[11px] tracking-[0.35em] text-pink-200/70 uppercase">
          &lt;garden bloom=&quot;true&quot; /&gt;
        </p>
        <h1
          className="name-glow animate-fade-up mt-1 font-script text-6xl text-pink-100 sm:text-7xl md:text-8xl"
          style={{ animationDelay: "0.2s" }}
        >
          {CONFIG.name}
        </h1>
        <p
          className="animate-fade-up mt-1 font-sans text-sm text-purple-100/80 sm:text-base"
          style={{ animationDelay: "0.5s" }}
        >
          these flowers never wilt — they run on pure code 🌸
        </p>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-24 flex justify-center px-4 md:bottom-28">
        <span className="glass animate-floaty rounded-full px-4 py-2 font-mono text-xs text-pink-100/90">
          tap anywhere to plant a flower ✿
        </span>
      </div>
    </div>
  );
}
