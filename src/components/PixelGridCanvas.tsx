import { useEffect, useRef } from "react";
import { THEME_SYNC_EVENT, useTheme, type Theme } from "../lib/theme";

interface SignalPixel {
  col: number;
  row: number;
  bornAt: number;
  duration: number;
  isAccent: boolean;
}

const GRID_STEP = 16;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function PixelGridCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useTheme();
  const targetMixRef = useRef(theme === "dark" ? 1 : 0);

  useEffect(() => {
    targetMixRef.current = theme === "dark" ? 1 : 0;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let dpr = 1;
    let rafId = 0;
    let lastSpawnAt = 0;
    let currentMix = document.documentElement.classList.contains("dark") ? 1 : 0;
    targetMixRef.current = currentMix;

    const pointer = { x: -9999, y: -9999, active: false };
    const signals: SignalPixel[] = [];

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      cols = Math.ceil(width / GRID_STEP) + 1;
      rows = Math.ceil(height / GRID_STEP) + 1;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const spawnSignal = (now: number) => {
      if (cols <= 2 || rows <= 2) return;
      signals.push({
        col: Math.floor(Math.random() * cols),
        row: Math.floor(Math.random() * rows),
        bornAt: now,
        duration: 2800 + Math.random() * 2400,
        isAccent: Math.random() < 0.35,
      });
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const drawFrame = (now: number) => {
      // Smoothly converge toward target theme in fallback browsers without View Transitions
      const target = targetMixRef.current;
      if (Math.abs(target - currentMix) > 0.005) {
        currentMix += (target - currentMix) * 0.16;
      } else {
        currentMix = target;
      }

      const bgR = Math.round(lerp(246, 17, currentMix));
      const bgG = Math.round(lerp(244, 17, currentMix));
      const bgB = Math.round(lerp(239, 16, currentMix));

      const inkR = Math.round(lerp(26, 242, currentMix));
      const inkG = Math.round(lerp(25, 239, currentMix));
      const inkB = Math.round(lerp(23, 233, currentMix));

      const accR = Math.round(lerp(37, 96, currentMix));
      const accG = Math.round(lerp(99, 165, currentMix));
      const accB = Math.round(lerp(235, 250, currentMix));

      const inkRgb = `${inkR}, ${inkG}, ${inkB}`;
      const accentRgb = `${accR}, ${accG}, ${accB}`;

      ctx.fillStyle = `rgb(${bgR}, ${bgG}, ${bgB})`;
      ctx.fillRect(0, 0, width, height);

      const t = now * 0.00045;
      const pointerRadius = 116;
      const pointerRadiusSq = pointerRadius * pointerRadius;

      const baseAlphaMin = lerp(0.07, 0.06, currentMix);
      const baseAlphaAmp = lerp(0.1, 0.09, currentMix);
      const cursorBoost = lerp(0.22, 0.24, currentMix);

      for (let r = 0; r < rows; r++) {
        const baseY = r * GRID_STEP;
        for (let c = 0; c < cols; c++) {
          const baseX = c * GRID_STEP;

          const wave1 = Math.sin(c * 0.14 + r * 0.09 - t * 1.4);
          const wave2 = Math.cos(c * 0.07 - r * 0.12 + t * 0.85);
          const waveNorm = (wave1 * 0.6 + wave2 * 0.4 + 1) * 0.5;

          let alpha = baseAlphaMin + waveNorm * baseAlphaAmp;
          let size = waveNorm > 0.78 ? 2 : 1.5;
          let offsetX = 0;
          let offsetY = 0;

          if (pointer.active) {
            const dx = baseX - pointer.x;
            const dy = baseY - pointer.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < pointerRadiusSq && distSq > 0.01) {
              const dist = Math.sqrt(distSq);
              const influence = 1 - dist / pointerRadius;
              const smooth = influence * influence;
              alpha += smooth * cursorBoost;
              size = Math.max(size, 1.5 + smooth * 1.2);
              offsetX = (dx / dist) * smooth * 2.2;
              offsetY = (dy / dist) * smooth * 2.2;
            }
          }

          ctx.fillStyle = `rgba(${inkRgb}, ${alpha.toFixed(3)})`;
          ctx.fillRect(Math.round(baseX + offsetX), Math.round(baseY + offsetY), size, size);
        }
      }

      if (now - lastSpawnAt > 700 && signals.length < 7) {
        spawnSignal(now);
        lastSpawnAt = now;
      }

      const accentPeak = lerp(0.45, 0.55, currentMix);
      const inkPeak = lerp(0.28, 0.34, currentMix);

      for (let i = signals.length - 1; i >= 0; i--) {
        const s = signals[i];
        const progress = (now - s.bornAt) / s.duration;
        if (progress >= 1) {
          signals.splice(i, 1);
          continue;
        }
        const envelope = Math.sin(progress * Math.PI);
        const x = s.col * GRID_STEP - 1;
        const y = s.row * GRID_STEP - 1;

        if (s.isAccent) {
          ctx.fillStyle = `rgba(${accentRgb}, ${(envelope * accentPeak).toFixed(3)})`;
          ctx.fillRect(x, y, 3, 3);
        } else {
          ctx.fillStyle = `rgba(${inkRgb}, ${(envelope * inkPeak).toFixed(3)})`;
          ctx.fillRect(x, y, 3, 3);
        }
      }
    };

    const tick = (now: number) => {
      if (!document.hidden) {
        drawFrame(now);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    // Synchronous repaint inside document.startViewTransition so the GPU snapshot has zero 1-frame flash
    const onThemeSync = (event: Event) => {
      const nextTheme = (event as CustomEvent<Theme>).detail;
      const nextMix = nextTheme === "dark" ? 1 : 0;
      targetMixRef.current = nextMix;
      currentMix = nextMix;
      drawFrame(performance.now());
    };

    resize();
    const startNow = performance.now();
    for (let i = 0; i < 3; i++) {
      spawnSignal(startNow - i * 900);
    }
    drawFrame(startNow);

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener(THEME_SYNC_EVENT, onThemeSync);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener(THEME_SYNC_EVENT, onThemeSync);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 block"
    />
  );
}
