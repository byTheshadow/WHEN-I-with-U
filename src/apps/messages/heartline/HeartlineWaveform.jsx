import React, { useEffect, useRef } from 'react';
import { getHeartlineMood } from './heartlineEngine';

const bump = (u, c, w) => Math.exp(-(((u - c) / w) ** 2));
const sampleWave = (u) =>
  7 * bump(u, 0.14, 0.04)
  - 8 * bump(u, 0.25, 0.016)
  + 54 * bump(u, 0.29, 0.018)
  - 18 * bump(u, 0.34, 0.018)
  + 13 * bump(u, 0.55, 0.065);

const HeartlineWaveform = ({
  mood,
  rate = 72,
  pulseKey = 0,
  active = true,
  onPulse,
}) => {
  const canvasRef = useRef(null);
  const buttonRef = useRef(null);
  const motion = useRef({
    phase: 0,
    last: 0,
    acc: 0,
    trace: [],
    orbs: [],
    rings: [],
    bits: [],
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = buttonRef.current;
    if (!canvas || !host) return undefined;

    const context = canvas.getContext('2d');
    if (!context) return undefined;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const moodAmp = 0.55 + (getHeartlineMood(mood)?.variation || 0.1) * 0.35;
    let frameId = 0;
    let disposed = false;

    const resize = () => {
      const ratio = window.devicePixelRatio || 1;
      const width = Math.max(host.clientWidth, 1);
      const height = Math.max(host.clientHeight, 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      motion.current.trace = Array.from({ length: Math.ceil(width / 2) }, (_, index) => (
        sampleWave((index * Number(rate || 72) / 3600) % 1)
      ));
    };

    const ribbon = (width, height, amp, shift, lineWidth, alpha, blur) => {
      const { trace } = motion.current;
      const y = height * 0.54;
      const gradient = context.createLinearGradient(0, 0, width, 0);
      gradient.addColorStop(0, 'rgba(255,190,214,0)');
      gradient.addColorStop(0.42, `rgba(243,111,157,${alpha})`);
      gradient.addColorStop(1, `rgba(247,198,216,${alpha * 0.35})`);
      context.beginPath();
      trace.forEach((value, index) => {
        const x = width - (trace.length - 1 - index) * 2;
        context.lineTo(x, y - value * amp + Math.sin(x / 70 + shift) * 3);
      });
      context.strokeStyle = gradient;
      context.lineWidth = lineWidth;
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.shadowColor = 'rgba(243,111,157,.55)';
      context.shadowBlur = blur;
      context.stroke();
    };

    const orb = (x, y, radius, rgb, alpha) => {
      const fill = context.createRadialGradient(x, y, 0, x, y, radius);
      fill.addColorStop(0, `rgba(${rgb},${alpha})`);
      fill.addColorStop(1, `rgba(${rgb},0)`);
      context.fillStyle = fill;
      context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    };

    const heart = (x, y, scale) => {
      context.save();
      context.translate(x, y);
      context.scale(scale, scale);
      context.beginPath();
      context.moveTo(0, 4);
      context.bezierCurveTo(-9, -2, -5, -10, 0, -5);
      context.bezierCurveTo(5, -10, 9, -2, 0, 4);
      context.fillStyle = '#ff9dbe';
      context.fill();
      context.restore();
    };

    const draw = (time) => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      context.clearRect(0, 0, width, height);
      const sway = time / 1100;
      ribbon(width, height, moodAmp * 0.42, sway + 2, 14, 0.1, 18);
      ribbon(width, height, moodAmp * 0.62, -sway, 5, 0.16, 10);
      ribbon(width, height, moodAmp * 0.78, sway, 1.35, 0.95, 6);
      context.shadowBlur = 0;
      const head = motion.current.trace[motion.current.trace.length - 1] || 0;
      const hx = width - 8;
      const hy = height * 0.54 - head * moodAmp * 0.78 + Math.sin(width / 70 + sway) * 3;
      orb(hx, hy, 12, '255,130,175', 0.7);
      orb(hx, hy, 3.2, '255,255,255', 1);
      for (let index = 0; index < 5; index += 1) {
        const x = (index * 83 + 28 + Math.sin(sway / 2 + index) * 18) % width;
        const y = height + 18 - ((index * 97 + time * (0.006 + (index % 3) * 0.002)) % (height + 36));
        orb(x, y, 4 + (index % 3) * 4, '255,168,200', 0.16 + 0.1 * Math.sin(sway + index * 2));
      }
      motion.current.rings = motion.current.rings.filter((item) => item.life > 0);
      motion.current.rings.forEach((item) => {
        item.r += 2.2;
        item.life -= 0.02;
        orb(item.x, item.y, item.r, '255,150,190', Math.max(item.life, 0) * 0.35);
      });
      motion.current.bits = motion.current.bits.filter((item) => item.life > 0);
      motion.current.bits.forEach((item) => {
        item.x += item.vx + Math.sin(item.life * 9) * 0.25;
        item.y += item.vy;
        item.life -= 0.012;
        context.globalAlpha = Math.max(item.life, 0) * 0.8;
        heart(item.x, item.y, item.s);
      });
      context.globalAlpha = 1;
    };

    const step = () => {
      const bpm = Math.max(40, Number(rate) || 72);
      motion.current.phase = (motion.current.phase + bpm / 3600) % 1;
      motion.current.trace.push(sampleWave(motion.current.phase));
      if (motion.current.trace.length > Math.ceil(host.clientWidth / 2)) {
        motion.current.trace.shift();
      }
    };

    const loop = (time) => {
      if (disposed) return;
      motion.current.acc += Math.min(time - motion.current.last, 100);
      motion.current.last = time;
      while (motion.current.acc >= 16.67) {
        step();
        motion.current.acc -= 16.67;
      }
      draw(time);
      frameId = window.requestAnimationFrame(loop);
    };

    resize();
    draw(0);
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    if (active && !reduceMotion) {
      frameId = window.requestAnimationFrame((time) => {
        motion.current.last = time;
        loop(time);
      });
    }

    window.addEventListener('resize', resize);
    return () => {
      disposed = true;
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(frameId);
    };
  }, [active, mood, rate]);

  useEffect(() => {
    if (!pulseKey) return;
    const host = buttonRef.current;
    if (!host) return;
    const x = host.clientWidth * 0.72;
    const y = host.clientHeight * 0.54;
    motion.current.rings.push({ x, y, r: 4, life: 1 });
    for (let index = 0; index < 4; index += 1) {
      motion.current.bits.push({
        x: x + (Math.random() - 0.5) * 36,
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 0.5,
        vy: -0.45 - Math.random(),
        s: 0.42 + Math.random() * 0.45,
        life: 1,
      });
    }
  }, [pulseKey]);

  return (
    <button
      ref={buttonRef}
      type="button"
      className="heartline-wave-button"
      onClick={onPulse}
      aria-label="轻触让心跳加速"
    >
      <canvas ref={canvasRef} className="heartline-wave-canvas" aria-hidden="true" />
    </button>
  );
};

export default HeartlineWaveform;
