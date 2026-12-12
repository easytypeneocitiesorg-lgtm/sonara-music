import { useEffect, useRef, useState } from 'react';
import { BarChart2, Activity, Circle, Minus } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

const MODES = [
  { id: 'bars', label: 'Bars', icon: BarChart2 },
  { id: 'waveform', label: 'Waveform', icon: Activity },
  { id: 'circular', label: 'Circular', icon: Circle },
  { id: 'minimal', label: 'Minimal', icon: Minus },
];

const lerp = (a, b, t) => a + (b - a) * t;

export default function Visualizer() {
  const { analyser, analyserReady, isPlaying } = usePlayer();
  const [mode, setMode] = useState('bars');
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const g = canvas.getContext('2d');
    const freq = analyser ? new Uint8Array(analyser.frequencyBinCount) : new Uint8Array(128);
    const wave = analyser ? new Uint8Array(analyser.fftSize) : new Uint8Array(256);
    let raf = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const idle = (i, n, t) => {
      const a = Math.sin((i / n) * Math.PI * 3 + t * 0.0009) * 0.5 + 0.5;
      const b = Math.sin((i / n) * Math.PI * 7 - t * 0.0006) * 0.5 + 0.5;
      return (a * 0.6 + b * 0.4) * 34 + 8;
    };

    const draw = (now) => {
      if (!width || !height) { raf = requestAnimationFrame(draw); return; }
      g.clearRect(0, 0, width, height);
      if (analyser) {
        analyser.getByteFrequencyData(freq);
        analyser.getByteTimeDomainData(wave);
      }
      const hasSignal = !!analyser;

      // subtle horizontal guide lines
      g.strokeStyle = 'rgba(255,255,255,0.035)';
      g.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const y = (height / 4) * i;
        g.beginPath(); g.moveTo(28, y); g.lineTo(width - 28, y); g.stroke();
      }

      if (mode === 'bars') {
        const count = Math.max(28, Math.floor(width / 11));
        const gap = 4;
        const bw = Math.max(2, (width - 56 - gap * (count - 1)) / count);
        for (let i = 0; i < count; i++) {
          const idx = Math.floor(Math.pow(i / count, 1.6) * (freq.length * 0.72));
          const raw = hasSignal ? freq[idx] : idle(i, count, now);
          const v = Math.max(2, (raw / 255) * height * 0.72);
          const x = 28 + i * (bw + gap);
          const y = height * 0.82 - v;
          const grad = g.createLinearGradient(0, y, 0, height * 0.82);
          const bright = 0.28 + (v / (height * 0.72)) * 0.72;
          grad.addColorStop(0, `rgba(255,255,255,${0.5 + bright * 0.5})`);
          grad.addColorStop(1, `rgba(255,255,255,${0.08 + bright * 0.12})`);
          g.fillStyle = grad;
          g.beginPath();
          const r = Math.min(2, bw / 2);
          g.roundRect(x, y, bw, v, [r, r, 0, 0]);
          g.fill();
        }
      } else if (mode === 'waveform') {
        g.lineWidth = 1.6;
        g.strokeStyle = 'rgba(255,255,255,0.88)';
        g.shadowColor = 'rgba(255,255,255,0.35)';
        g.shadowBlur = 12;
        g.beginPath();
        const n = 220;
        for (let i = 0; i < n; i++) {
          const idx = Math.floor((i / n) * wave.length);
          const val = hasSignal ? (wave[idx] - 128) / 128 : Math.sin(i / 9 + now * 0.0012) * 0.18;
          const x = 24 + (i / (n - 1)) * (width - 48);
          const y = height / 2 + val * height * 0.34;
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
        g.shadowBlur = 0;
        g.strokeStyle = 'rgba(255,255,255,0.14)';
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(24, height / 2); g.lineTo(width - 24, height / 2); g.stroke();
      } else if (mode === 'circular') {
        const cx = width / 2;
        const cy = height / 2;
        const radius = Math.min(width, height) * 0.26;
        const count = 96;
        g.save();
        g.translate(cx, cy);
        g.rotate(now * 0.00008);
        for (let i = 0; i < count; i++) {
          const angle = (i / count) * Math.PI * 2;
          const idx = Math.floor(Math.abs(Math.sin((i / count) * Math.PI)) * freq.length * 0.55);
          const raw = hasSignal ? freq[idx] : idle(i, count, now);
          const len = 6 + (raw / 255) * Math.min(width, height) * 0.2;
          const alpha = 0.18 + (raw / 255) * 0.72;
          g.strokeStyle = `rgba(255,255,255,${alpha})`;
          g.lineWidth = 1.6;
          g.beginPath();
          g.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
          g.lineTo(Math.cos(angle) * (radius + len), Math.sin(angle) * (radius + len));
          g.stroke();
        }
        g.restore();
        g.strokeStyle = 'rgba(255,255,255,0.22)';
        g.lineWidth = 1;
        g.beginPath(); g.arc(cx, cy, radius - 4, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.arc(cx, cy, radius * 0.55, 0, Math.PI * 2); g.strokeStyle = 'rgba(255,255,255,0.08)'; g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.85)';
        g.beginPath(); g.arc(cx, cy, 2.4, 0, Math.PI * 2); g.fill();
      } else {
        // minimal: single smooth amplitude line
        g.lineWidth = 1.2;
        const pts = 140;
        g.beginPath();
        for (let i = 0; i <= pts; i++) {
          const idx = Math.floor((i / pts) * wave.length);
          const val = hasSignal ? Math.abs(wave[idx] - 128) / 128 : Math.abs(Math.sin(i / 14 + now * 0.001)) * 0.2;
          const x = 30 + (i / pts) * (width - 60);
          const y = height / 2 - val * height * 0.32;
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.strokeStyle = 'rgba(255,255,255,0.75)';
        g.stroke();
        g.lineTo(width - 30, height / 2 + 30);
        g.lineTo(30, height / 2 + 30);
        g.closePath();
        const fill = g.createLinearGradient(0, height / 2 - 40, 0, height / 2 + 30);
        fill.addColorStop(0, 'rgba(255,255,255,0.06)');
        fill.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = fill;
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.08)';
        g.beginPath(); g.moveTo(30, height / 2 + 30); g.lineTo(width - 30, height / 2 + 30); g.stroke();
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [mode, analyser, analyserReady]);

  return (
    <div className="visualizer">
      <div className="visualizer__stage">
        <canvas ref={canvasRef} />
        {!analyser ? (
          <div className="visualizer__empty">
            {isPlaying ? 'Preparing the audio analyser…' : 'Press play to bring the visualizer to life.'}
          </div>
        ) : null}
      </div>
      <div className="visualizer__modes">
        {MODES.map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.id}
              type="button"
              className={`chip${mode === m.id ? ' active' : ''}`}
              onClick={() => setMode(m.id)}
            >
              <Icon size={12} /> {m.label}
            </button>
          );
        })}
      </div>
      <div className="visualizer__caption">
        <span>Web Audio · real-time analysis</span>
        <span>{mode === 'circular' ? 'Radial' : mode} view</span>
      </div>
    </div>
  );
}
