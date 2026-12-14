import { useEffect, useRef } from "react";

export type SceneAPI = {
  frame: (t: number, dt: number) => void;
  resize?: (w: number, h: number) => void;
  pointer?: (x: number, y: number) => void;
  dispose?: () => void;
};

export type SceneInit = (ctx: CanvasRenderingContext2D, w: number, h: number) => SceneAPI;

/**
 * Handles DPR scaling, resizing, the rAF loop and pointer events for a canvas scene.
 */
export function useCanvasScene(init: SceneInit) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const initRef = useRef(init);
  initRef.current = init;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement!;
    const ctx = canvas.getContext("2d")!;
    let w = 0;
    let h = 0;
    let api: SceneAPI | null = null;
    let raf = 0;
    let last = performance.now();
    let alive = true;

    const fit = () => {
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, Math.floor(rect.width));
      h = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!api) api = initRef.current(ctx, w, h);
      else api.resize?.(w, h);
    };

    fit();
    const ro = new ResizeObserver(() => fit());
    ro.observe(parent);

    const loop = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      api?.frame(now / 1000, dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onDown = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      api?.pointer?.(e.clientX - r.left, e.clientY - r.top);
    };
    canvas.addEventListener("pointerdown", onDown);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      api?.dispose?.();
    };
  }, []);

  return canvasRef;
}
