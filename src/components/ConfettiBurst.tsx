import { useEffect, useRef } from "react";

interface ConfettiBurstProps {
  triggerKey: number;
}

const COLORS = ["#C2185B", "#FFC93C", "#2EC4B6", "#8B5CF6", "#FF6B6B", "#3B82F6", "#F5B700"];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vRot: number;
  sway: number;
  color: string;
  kind: "ribbon" | "scrap" | "dot" | "bow";
}

/** Gift-wrap confetti: curling ribbons, paper scraps, dots and tiny bows. */
export function ConfettiBurst({ triggerKey }: ConfettiBurstProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (triggerKey <= 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.offsetWidth || 400;
    const height = canvas.offsetHeight || 520;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const kinds: Particle["kind"][] = ["ribbon", "scrap", "dot", "bow"];
    const particles: Particle[] = Array.from({ length: 70 }, (_, i) => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.25;
      const speed = 5 + Math.random() * 7;
      const kind = kinds[i % kinds.length];
      return {
        x: width / 2 + (Math.random() - 0.5) * 40,
        y: height * 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        w: kind === "ribbon" ? 5 + Math.random() * 3 : 8 + Math.random() * 6,
        h: kind === "ribbon" ? 18 + Math.random() * 14 : 8 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.3,
        sway: Math.random() * Math.PI * 2,
        color: COLORS[i % COLORS.length],
        kind,
      };
    });

    let frame = 0;
    let raf = 0;
    const maxFrames = 120;

    const draw = () => {
      frame += 1;
      ctx.clearRect(0, 0, width, height);
      const alpha = frame > maxFrames - 30 ? Math.max(0, (maxFrames - frame) / 30) : 1;
      for (const p of particles) {
        p.sway += 0.12;
        p.x += p.vx + Math.sin(p.sway) * (p.kind === "ribbon" ? 1.4 : 0.5);
        p.y += p.vy;
        p.vy += 0.2;
        p.vx *= 0.975;
        p.rot += p.vRot;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = "#2B1530";
        ctx.lineWidth = 1.2;
        if (p.kind === "ribbon") {
          // Curling ribbon strip
          const curl = Math.sin(p.sway) * 5;
          ctx.beginPath();
          ctx.moveTo(-p.w / 2, -p.h / 2);
          ctx.quadraticCurveTo(curl, 0, -p.w / 2, p.h / 2);
          ctx.lineTo(p.w / 2, p.h / 2);
          ctx.quadraticCurveTo(curl + p.w, 0, p.w / 2, -p.h / 2);
          ctx.closePath();
          ctx.fill();
        } else if (p.kind === "scrap") {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
        } else if (p.kind === "dot") {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Tiny bow: two loops + knot
          const s = p.w * 0.55;
          ctx.beginPath();
          ctx.ellipse(-s, 0, s, s * 0.7, -0.4, 0, Math.PI * 2);
          ctx.ellipse(s, 0, s, s * 0.7, 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#2B1530";
          ctx.beginPath();
          ctx.arc(0, 0, s * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (frame < maxFrames) raf = requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, width, height);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [triggerKey]);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute -inset-x-6 -inset-y-10 z-30" />;
}
