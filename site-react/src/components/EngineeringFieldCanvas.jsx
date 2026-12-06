import React, { useEffect, useRef } from 'react';

/**
 * Subtle interactive engineering drafting field for TMV Labs.
 * Precision grid + calibration ticks + soft parametric flow lines that
 * respond quietly to pointer position and scroll, keeping copy 100% legible.
 */
export function EngineeringFieldCanvas({ onPointerCoord }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isCoarsePointer = window.matchMedia('(hover: none)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let rafId = 0;
    let running = true;
    let lastCoordEmit = 0;

    const pointer = {
      tx: width * 0.68,
      ty: height * 0.34,
      x: width * 0.68,
      y: height * 0.34,
      active: false,
      strength: 0,
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const onPointerMove = (e) => {
      if (isCoarsePointer) return;
      pointer.tx = e.clientX;
      pointer.ty = e.clientY;
      pointer.active = true;
      const now = performance.now();
      if (onPointerCoord && now - lastCoordEmit > 70) {
        lastCoordEmit = now;
        onPointerCoord(Math.round(e.clientX), Math.round(e.clientY + window.scrollY));
      }
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onVisibilityChange = () => {
      running = !document.hidden;
      if (running && !reducedMotion && !rafId) {
        rafId = requestAnimationFrame(draw);
      }
    };

    const draw = (time) => {
      rafId = 0;
      const t = (time || 0) * 0.00028;
      const scrollY = window.scrollY || 0;

      // Smooth cursor inertia
      pointer.x += (pointer.tx - pointer.x) * 0.085;
      pointer.y += (pointer.ty - pointer.y) * 0.085;
      const targetStrength = pointer.active ? 1 : 0;
      pointer.strength += (targetStrength - pointer.strength) * 0.06;

      ctx.clearRect(0, 0, width, height);

      // 1. Subtle architectural grid + intersection calibration crosses
      const cell = width < 640 ? 64 : 84;
      const offsetY = -(scrollY * 0.14) % cell;
      const cols = Math.ceil(width / cell) + 1;
      const rows = Math.ceil(height / cell) + 2;

      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(16, 25, 23, 0.036)';
      ctx.beginPath();
      for (let c = 0; c <= cols; c += 1) {
        const x = Math.round(c * cell) + 0.5;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let r = 0; r <= rows; r += 1) {
        const y = Math.round(r * cell + offsetY) + 0.5;
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // 2. Parametric engineering flow lines (smooth precision curves, subtly deflected near cursor)
      const bandCount = 5;
      for (let b = 0; b < bandCount; b += 1) {
        const baseY = height * (0.16 + b * 0.18) - ((scrollY * 0.06) % 140);
        ctx.beginPath();
        const step = 48;
        for (let x = -step; x <= width + step; x += step) {
          const wave =
            Math.sin(x * 0.0024 + t + b * 1.15) * 24 +
            Math.cos(x * 0.0012 - t * 0.7 + b * 0.6) * 14;
          let y = baseY + wave;

          if (!isCoarsePointer && pointer.strength > 0.01) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const distSq = dx * dx + dy * dy;
            const radius = 260;
            if (distSq < radius * radius) {
              const influence = (1 - Math.sqrt(distSq) / radius) * pointer.strength;
              y += (dy >= 0 ? 1 : -1) * influence * influence * 22;
            }
          }

          if (x === -step) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.strokeStyle = b % 2 === 0
          ? 'rgba(23, 89, 110, 0.085)'
          : 'rgba(16, 25, 23, 0.05)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // 3. Calibration crosshairs at grid intersections (quietly illuminate near cursor)
      const radius = 230;
      for (let c = 1; c < cols; c += 2) {
        const gx = c * cell;
        for (let r = 0; r <= rows; r += 2) {
          const gy = r * cell + offsetY;
          let boost = 0;
          let shiftX = 0;
          let shiftY = 0;

          if (!isCoarsePointer && pointer.strength > 0.01) {
            const dx = gx - pointer.x;
            const dy = gy - pointer.y;
            const dist = Math.hypot(dx, dy);
            if (dist < radius && dist > 0.1) {
              const factor = (1 - dist / radius) * pointer.strength;
              boost = factor * factor;
              shiftX = (dx / dist) * boost * 6;
              shiftY = (dy / dist) * boost * 6;
            }
          }

          const px = gx + shiftX;
          const py = gy + shiftY;
          const arm = 3.5 + boost * 3;
          ctx.strokeStyle = boost > 0.08
            ? `rgba(23, 89, 110, ${(0.14 + boost * 0.44).toFixed(3)})`
            : 'rgba(16, 25, 23, 0.11)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px - arm, py);
          ctx.lineTo(px + arm, py);
          ctx.moveTo(px, py - arm);
          ctx.lineTo(px, py + arm);
          ctx.stroke();
        }
      }

      // 4. Soft magnetic reticle ring following cursor on desktop
      if (!isCoarsePointer && pointer.strength > 0.02) {
        ctx.save();
        ctx.strokeStyle = `rgba(200, 62, 43, ${(0.18 * pointer.strength).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(pointer.x, pointer.y, 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (!reducedMotion && running) {
        rafId = requestAnimationFrame(draw);
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (reducedMotion) {
      draw(0);
    } else {
      rafId = requestAnimationFrame(draw);
    }

    return () => {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [onPointerCoord]);

  return (
    <div className="carto-topo-layer" aria-hidden="true">
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}
