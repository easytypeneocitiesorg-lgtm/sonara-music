/**
 * SONORA demo media generator.
 * Synthesizes original instrumental demo tracks (no third-party audio) and
 * renders grayscale SVG cover artwork. Output is written into server/uploads.
 *
 * Usage: node scripts/generate-media.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const AUDIO_DIR = path.join(ROOT, 'server/uploads/audio');
const ART_DIR = path.join(ROOT, 'server/uploads/artwork');
fs.mkdirSync(AUDIO_DIR, { recursive: true });
fs.mkdirSync(ART_DIR, { recursive: true });

const SR = 44100;

/* ---------------------------------- audio --------------------------------- */

const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Chord voicings as midi note arrays.
const CHORDS = {
  Am9: [57, 60, 64, 67, 71],
  Fmaj7: [53, 57, 60, 64],
  Cmaj9: [48, 55, 59, 62, 64],
  G6: [55, 59, 62, 64],
  Dm9: [50, 57, 60, 64, 65],
  Em7: [52, 55, 59, 62],
  Bbmaj7: [58, 62, 65, 69],
  Gm9: [55, 58, 62, 65, 69],
  Ebmaj7: [51, 55, 58, 62],
  Abmaj7: [56, 60, 63, 67],
  Dbadd9: [49, 56, 60, 63],
  Fm9: [53, 56, 60, 63, 67],
  Cm7: [48, 55, 58, 63],
  Bm7b5: [59, 62, 65, 69],
  E7sus: [52, 57, 59, 62],
};

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Render one track to a stereo Float32 buffer pair.
 * style: 'ambient' | 'downtempo' | 'piano' | 'cinematic'
 */
function renderTrack({ bpm, progression, style, seconds, seed }) {
  const rand = makeRng(seed);
  const n = Math.floor(SR * seconds);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const beat = 60 / bpm;
  const barLen = beat * 4;
  const totalBars = Math.ceil(seconds / barLen);

  const add = (i, v, pan = 0) => {
    if (i < 0 || i >= n) return;
    const l = Math.cos(((pan + 1) * Math.PI) / 4);
    const r = Math.sin(((pan + 1) * Math.PI) / 4);
    L[i] += v * l;
    R[i] += v * r;
  };

  const env = (t, a, d, s, r, dur) => {
    if (t < 0 || t > dur + r) return 0;
    if (t < a) return t / a;
    if (t < a + d) return 1 - (1 - s) * ((t - a) / d);
    if (t < dur) return s;
    return s * Math.max(0, 1 - (t - dur) / r);
  };

  const padGain = style === 'cinematic' ? 0.14 : style === 'ambient' ? 0.16 : 0.1;
  const arpGain = style === 'piano' ? 0.2 : 0.09;
  const hasDrums = style === 'downtempo';

  for (let bar = 0; bar < totalBars; bar++) {
    const chordName = progression[bar % progression.length];
    const chord = CHORDS[chordName];
    const barStart = bar * barLen;
    const chordDur = barLen * 1.05;

    // ---- pad: detuned triangle/sine stack with slow swell
    chord.forEach((note, idx) => {
      const f = midiToFreq(note);
      const pan = (idx / Math.max(1, chord.length - 1)) * 1.2 - 0.6;
      const detune = 1 + (rand() - 0.5) * 0.004;
      const dur = chordDur;
      const startIdx = Math.floor(barStart * SR);
      const attack = style === 'cinematic' ? 0.5 : 0.28;
      for (let t = 0; t < dur + 1.2; t += 1 / SR) {
        const e = env(t, attack, 0.4, 0.75, 1.2, dur);
        if (e <= 0) continue;
        const ph = 2 * Math.PI * f * detune * t;
        const v =
          Math.sin(ph) * 0.62 +
          Math.sin(ph * 2) * 0.1 +
          Math.sin(ph * 0.5) * 0.06 +
          Math.sin(ph * 1.003) * 0.22;
        add(startIdx + Math.floor(t * SR), v * e * padGain * (0.7 + rand() * 0.3), pan);
      }
    });

    // ---- bass: root on 1 and 3 (or sustained in ambient)
    const root = chord[0] - 24;
    const bassFreq = midiToFreq(root);
    if (style !== 'ambient') {
      const hits = style === 'downtempo' ? [0, 1.5, 2.5] : [0, 2];
      for (const h of hits) {
        const start = Math.floor((barStart + h * beat) * SR);
        const dur = beat * (style === 'cinematic' ? 1.8 : 1.2);
        for (let t = 0; t < dur; t += 1 / SR) {
          const e = env(t, 0.012, 0.35, 0.45, 0.25, dur);
          const ph = 2 * Math.PI * bassFreq * t;
          const v = Math.sin(ph) * 0.9 + Math.sin(ph * 2) * 0.16;
          add(start + Math.floor(t * SR), v * e * 0.16, -0.05);
        }
      }
    }

    // ---- arpeggio / melody motif
    const step = style === 'downtempo' ? beat / 2 : beat / 2;
    const stepsPerBar = Math.round(barLen / step);
    for (let s = 0; s < stepsPerBar; s++) {
      if (style === 'ambient' && s % 4 !== 0) continue;
      if (rand() < (style === 'cinematic' ? 0.45 : 0.18)) continue;
      const note = chord[(s * 2 + bar) % chord.length] + 12;
      const f = midiToFreq(note);
      const start = Math.floor((barStart + s * step) * SR);
      const dur = style === 'piano' ? 0.9 : 0.32;
      const pan = ((s % 5) / 4) * 1.1 - 0.55;
      const vel = 0.55 + rand() * 0.45;
      for (let t = 0; t < dur + 0.5; t += 1 / SR) {
        const e = Math.exp(-t * (style === 'piano' ? 3.2 : 7)) * Math.min(1, t / 0.004);
        const ph = 2 * Math.PI * f * t;
        const v =
          Math.sin(ph) * 0.7 +
          Math.sin(ph * 2) * 0.18 +
          Math.sin(ph * 3) * 0.06 +
          Math.sin(ph * 4.01) * 0.03;
        add(start + Math.floor(t * SR), v * e * arpGain * vel, pan);
      }
    }

    // ---- soft drums for downtempo
    if (hasDrums) {
      for (let b = 0; b < 4; b++) {
        const t0 = barStart + b * beat;
        if (b === 0 || b === 2) {
          const start = Math.floor(t0 * SR);
          for (let t = 0; t < 0.32; t += 1 / SR) {
            const e = Math.exp(-t * 16);
            const f = 48 + 70 * Math.exp(-t * 24);
            add(start + Math.floor(t * SR), Math.sin(2 * Math.PI * f * t) * e * 0.3, 0);
          }
        }
        for (const off of [0.5, 1.0, 1.5]) {
          const start = Math.floor((t0 + off * beat) * SR);
          for (let t = 0; t < 0.08; t += 1 / SR) {
            const e = Math.exp(-t * 55);
            add(start + Math.floor(t * SR), (rand() * 2 - 1) * e * 0.05, 0.35);
          }
        }
      }
    }

    // ---- air / texture swell at phrase boundaries
    if (bar % 4 === 3) {
      const start = Math.floor(barStart * SR);
      for (let t = 0; t < barLen; t += 1 / SR) {
        const e = Math.sin((t / barLen) * Math.PI) * 0.012;
        add(start + Math.floor(t * SR), (rand() * 2 - 1) * e, (rand() - 0.5));
      }
    }
  }

  // ---- simple stereo feedback delay for depth
  const delaySamples = Math.floor(beat * 0.75 * SR);
  for (let i = delaySamples; i < n; i++) {
    L[i] += R[i - delaySamples] * 0.16;
    R[i] += L[i - delaySamples] * 0.16;
  }

  // ---- fade in/out + soft limiter
  const fadeIn = Math.floor(1.5 * SR);
  const fadeOut = Math.floor(3 * SR);
  for (let i = 0; i < n; i++) {
    let g = 1;
    if (i < fadeIn) g = i / fadeIn;
    if (i > n - fadeOut) g = Math.min(g, (n - i) / fadeOut);
    const l = Math.tanh(L[i] * g * 1.15) * 0.82;
    const r = Math.tanh(R[i] * g * 1.15) * 0.82;
    L[i] = l;
    R[i] = r;
  }
  return { L, R };
}

function writeWav(file, L, R) {
  const n = L.length;
  const data = Buffer.alloc(44 + n * 4);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + n * 4, 4);
  data.write('WAVE', 8);
  data.write('fmt ', 12);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(2, 22);
  data.writeUInt32LE(SR, 24);
  data.writeUInt32LE(SR * 4, 28);
  data.writeUInt16LE(4, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(n * 4, 40);
  let o = 44;
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, L[i]));
    const r = Math.max(-1, Math.min(1, R[i]));
    data.writeInt16LE(Math.round(l * 32767), o);
    data.writeInt16LE(Math.round(r * 32767), o + 2);
    o += 4;
  }
  fs.writeFileSync(file, data);
}

/* -------------------------------- artwork --------------------------------- */

const artThemes = [
  { bg: '#070707', fg: '#D8D8D8', accent: '#4A4A4A', kind: 'arcs' },
  { bg: '#0B0B0B', fg: '#B8B8B8', accent: '#2E2E2E', kind: 'grid' },
  { bg: '#050505', fg: '#E4E4E4', accent: '#3A3A3A', kind: 'orb' },
  { bg: '#0D0D0D', fg: '#9E9E9E', accent: '#292929', kind: 'lines' },
  { bg: '#080808', fg: '#CFCFCF', accent: '#454545', kind: 'blocks' },
  { bg: '#0A0A0A', fg: '#AAAAAA', accent: '#333333', kind: 'rings' },
  { bg: '#060606', fg: '#DEDEDE', accent: '#3F3F3F', kind: 'topo' },
  { bg: '#0C0C0C', fg: '#BDBDBD', accent: '#2B2B2B', kind: 'bars' },
  { bg: '#090909', fg: '#C8C8C8', accent: '#383838', kind: 'wave' },
  { bg: '#040404', fg: '#F0F0F0', accent: '#4E4E4E', kind: 'mono' },
  { bg: '#0E0E0E', fg: '#A6A6A6', accent: '#303030', kind: 'arcs' },
  { bg: '#070707', fg: '#D2D2D2', accent: '#3C3C3C', kind: 'rings' },
];

function svgCover({ bg, fg, accent, kind }, seed = 1, label = '') {
  const rand = makeRng(seed * 7919 + 13);
  let inner = '';
  const cx = 300;
  const cy = 300;
  if (kind === 'arcs') {
    for (let i = 0; i < 26; i++) {
      const r = 40 + i * 11;
      inner += `<circle cx="${cx + (rand() - 0.5) * 40}" cy="${cy}" r="${r}" fill="none" stroke="${i % 4 ? accent : fg}" stroke-opacity="${i % 4 ? 0.5 : 0.85}" stroke-width="${i % 7 === 0 ? 1.6 : 0.8}"/>`;
    }
  } else if (kind === 'grid') {
    for (let i = 0; i <= 24; i++) {
      const p = 40 + i * 22;
      inner += `<line x1="${p}" y1="40" x2="${p}" y2="560" stroke="${accent}" stroke-width="0.7"/>`;
      inner += `<line x1="40" y1="${p}" x2="560" y2="${p}" stroke="${accent}" stroke-width="0.7"/>`;
    }
    for (let i = 0; i < 9; i++) {
      const s = 20 + rand() * 90;
      inner += `<rect x="${60 + rand() * 440}" y="${60 + rand() * 440}" width="${s}" height="${s}" fill="${fg}" fill-opacity="${0.06 + rand() * 0.12}" stroke="${fg}" stroke-opacity="0.4" stroke-width="1"/>`;
    }
  } else if (kind === 'orb') {
    inner += `<defs><radialGradient id="g${seed}" cx="50%" cy="40%" r="55%"><stop offset="0%" stop-color="${fg}" stop-opacity="0.95"/><stop offset="55%" stop-color="${accent}" stop-opacity="0.35"/><stop offset="100%" stop-color="${bg}" stop-opacity="0"/></radialGradient></defs>`;
    inner += `<circle cx="300" cy="270" r="190" fill="url(#g${seed})"/>`;
    for (let i = 0; i < 40; i++) {
      inner += `<line x1="0" y1="${i * 15}" x2="600" y2="${i * 15}" stroke="${bg}" stroke-opacity="${0.05 + rand() * 0.15}" stroke-width="1"/>`;
    }
  } else if (kind === 'lines') {
    for (let i = 0; i < 70; i++) {
      const y = 40 + i * 7.6;
      const len = 120 + rand() * 420;
      inner += `<line x1="${(600 - len) / 2}" y1="${y}" x2="${(600 + len) / 2}" y2="${y}" stroke="${i % 5 ? accent : fg}" stroke-opacity="${i % 5 ? 0.55 : 0.9}" stroke-width="${i % 9 === 0 ? 2 : 0.9}"/>`;
    }
  } else if (kind === 'blocks') {
    for (let i = 0; i < 14; i++) {
      const w = 30 + rand() * 200;
      const h = 30 + rand() * 200;
      inner += `<rect x="${30 + rand() * (540 - w)}" y="${30 + rand() * (540 - h)}" width="${w}" height="${h}" fill="none" stroke="${i % 3 ? accent : fg}" stroke-opacity="${i % 3 ? 0.6 : 0.85}" stroke-width="${i % 4 === 0 ? 1.8 : 0.8}"/>`;
    }
    inner += `<rect x="150" y="150" width="300" height="300" fill="none" stroke="${fg}" stroke-opacity="0.5"/>`;
  } else if (kind === 'rings') {
    for (let i = 0; i < 16; i++) {
      const r = 18 + i * 18;
      inner += `<circle cx="300" cy="300" r="${r}" fill="none" stroke="${i % 3 ? accent : fg}" stroke-opacity="${i % 3 ? 0.45 : 0.8}" stroke-width="1"/>`;
    }
    inner += `<circle cx="300" cy="300" r="96" fill="${fg}" fill-opacity="0.9"/>`;
    inner += `<circle cx="300" cy="300" r="96" fill="none" stroke="${bg}" stroke-opacity="0.4" stroke-width="2"/>`;
  } else if (kind === 'topo') {
    for (let i = 0; i < 34; i++) {
      const y = 80 + i * 13;
      let d = `M 30 ${y}`;
      for (let x = 30; x <= 570; x += 30) {
        d += ` Q ${x + 15} ${y + Math.sin((x + i * 30) / 60) * 22} ${x + 30} ${y}`;
      }
      inner += `<path d="${d}" fill="none" stroke="${i % 6 ? accent : fg}" stroke-opacity="${i % 6 ? 0.5 : 0.85}" stroke-width="${i % 6 ? 0.8 : 1.4}"/>`;
    }
  } else if (kind === 'bars') {
    for (let i = 0; i < 30; i++) {
      const w = 8;
      const h = 40 + rand() * 380;
      inner += `<rect x="${40 + i * 17.5}" y="${540 - h}" width="${w}" height="${h}" fill="${i % 4 ? accent : fg}" fill-opacity="${i % 4 ? 0.5 : 0.85}"/>`;
    }
  } else if (kind === 'wave') {
    for (let i = 0; i < 60; i++) {
      const y = 60 + i * 8;
      inner += `<path d="M 40 ${y} Q 300 ${y + Math.sin(i / 4) * 90} 560 ${y}" fill="none" stroke="${i % 5 ? accent : fg}" stroke-opacity="${i % 5 ? 0.4 : 0.8}" stroke-width="${i % 5 ? 0.7 : 1.2}"/>`;
    }
  } else {
    // mono — large refined typographic mark
    inner += `<circle cx="300" cy="300" r="150" fill="none" stroke="${fg}" stroke-opacity="0.9" stroke-width="1.2"/>`;
    inner += `<circle cx="300" cy="300" r="4" fill="${fg}"/>`;
    inner += `<text x="300" y="318" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="64" letter-spacing="10" fill="${fg}" fill-opacity="0.92">S</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
<defs>
  <radialGradient id="bgv${seed}" cx="30%" cy="20%" r="90%">
    <stop offset="0%" stop-color="#1a1a1a"/><stop offset="100%" stop-color="${bg}"/>
  </radialGradient>
  <filter id="grain${seed}"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope="0.055"/></feComponentTransfer></filter>
</defs>
<rect width="600" height="600" fill="url(#bgv${seed})"/>
${inner}
<rect width="600" height="600" filter="url(#grain${seed})" opacity="0.55"/>
${label ? `<text x="40" y="570" font-family="Helvetica,Arial,sans-serif" font-size="11" letter-spacing="4" fill="${fg}" fill-opacity="0.55">${label}</text>` : ''}
</svg>`;
}

/* ----------------------------------- run ---------------------------------- */

// 16 original demo compositions. Values are intentionally distinct so the
// catalog feels varied: key, tempo, texture and length all differ.
const TRACKS = [
  { file: 'midnight-static', title: 'Midnight Static', artist: 'Aurelian', album: 'Low Light', bpm: 76, style: 'downtempo', prog: ['Am9', 'Fmaj7', 'Cmaj9', 'G6'], secs: 96, seed: 11 },
  { file: 'glass-corridor', title: 'Glass Corridor', artist: 'Aurelian', album: 'Low Light', bpm: 82, style: 'downtempo', prog: ['Dm9', 'Bbmaj7', 'Fmaj7', 'Cmaj9'], secs: 88, seed: 12 },
  { file: 'northbound', title: 'Northbound', artist: 'Aurelian', album: 'Low Light', bpm: 72, style: 'cinematic', prog: ['Gm9', 'Ebmaj7', 'Bbmaj7', 'Fmaj7'], secs: 104, seed: 13 },
  { file: 'paper-moon', title: 'Paper Moon', artist: 'Elise Varenne', album: 'Interior Weather', bpm: 68, style: 'piano', prog: ['Cmai9'.replace('i', 'j') === 'Cmaj9' ? 'Cmaj9' : 'Cmaj9', 'Am9', 'Fmaj7', 'G6'], secs: 92, seed: 21 },
  { file: 'soft-focus', title: 'Soft Focus', artist: 'Elise Varenne', album: 'Interior Weather', bpm: 64, style: 'piano', prog: ['Fmaj7', 'Dm9', 'Bbmaj7', 'Cmaj9'], secs: 86, seed: 22 },
  { file: 'afterglow', title: 'Afterglow', artist: 'Nocturne Assembly', album: 'Signal / Noise', bpm: 88, style: 'downtempo', prog: ['Cm7', 'Abmaj7', 'Ebmaj7', 'Bbmaj7'], secs: 98, seed: 31 },
  { file: 'low-tide', title: 'Low Tide', artist: 'Nocturne Assembly', album: 'Signal / Noise', bpm: 84, style: 'downtempo', prog: ['Bm7b5', 'E7sus', 'Am9', 'Dm9'], secs: 90, seed: 32 },
  { file: 'silver-rain', title: 'Silver Rain', artist: 'Mira Kestrel', album: 'Silver Rain', bpm: 70, style: 'ambient', prog: ['Abmaj7', 'Dbadd9', 'Fm9', 'Ebmaj7'], secs: 110, seed: 41 },
  { file: 'the-quiet-hours', title: 'The Quiet Hours', artist: 'Mira Kestrel', album: 'Silver Rain', bpm: 62, style: 'ambient', prog: ['Fm9', 'Dbadd9', 'Abmaj7', 'Ebmaj7'], secs: 118, seed: 42 },
  { file: 'concrete-garden', title: 'Concrete Garden', artist: 'Halden', album: 'Monolith', bpm: 92, style: 'downtempo', prog: ['Em7', 'Cmaj9', 'G6', 'Dm9'], secs: 94, seed: 51 },
  { file: 'monolith', title: 'Monolith', artist: 'Halden', album: 'Monolith', bpm: 86, style: 'cinematic', prog: ['Dm9', 'Am9', 'Bbmaj7', 'Fmaj7'], secs: 102, seed: 52 },
  { file: 'parallel-lines', title: 'Parallel Lines', artist: 'Sable Court', album: 'Parallel Lines', bpm: 96, style: 'downtempo', prog: ['Am9', 'G6', 'Fmaj7', 'Em7'], secs: 88, seed: 61 },
  { file: 'velvet-hours', title: 'Velvet Hours', artist: 'Sable Court', album: 'Parallel Lines', bpm: 78, style: 'downtempo', prog: ['Cmaj9', 'Am9', 'Dm9', 'G6'], secs: 92, seed: 62 },
  { file: 'first-light', title: 'First Light', artist: 'Jonas Reeve', album: 'Field Notes', bpm: 66, style: 'piano', prog: ['Cmaj9', 'Fmaj7', 'Am9', 'G6'], secs: 84, seed: 71 },
  { file: 'field-notes', title: 'Field Notes', artist: 'Jonas Reeve', album: 'Field Notes', bpm: 60, style: 'ambient', prog: ['Fmaj7', 'Cmaj9', 'Dm9', 'Am9'], secs: 108, seed: 72 },
  { file: 'harbor-lights', title: 'Harbor Lights', artist: 'Vela', album: 'Harbor Lights', bpm: 74, style: 'cinematic', prog: ['Gm9', 'Bbmaj7', 'Ebmaj7', 'Fmaj7'], secs: 100, seed: 81 },
];

const manifest = [];
const TMP = path.join(AUDIO_DIR, '.tmp');
fs.mkdirSync(TMP, { recursive: true });

for (const [i, t] of TRACKS.entries()) {
  const mp3 = path.join(AUDIO_DIR, `${t.file}.mp3`);
  if (!fs.existsSync(mp3)) {
    console.log(`rendering ${t.title}...`);
    const { L, R } = renderTrack({
      bpm: t.bpm,
      progression: t.prog,
      style: t.style,
      seconds: t.secs,
      seed: t.seed,
    });
    const wav = path.join(TMP, `${t.file}.wav`);
    writeWav(wav, L, R);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '160k', '-metadata', `title=${t.title}`, '-metadata', `artist=${t.artist}`, '-metadata', `album=${t.album}`, mp3]);
    fs.unlinkSync(wav);
  }
  const theme = artThemes[i % artThemes.length];
  const coverFile = `${t.file}.svg`;
  fs.writeFileSync(path.join(ART_DIR, coverFile), svgCover(theme, i + 1, t.artist.toUpperCase()));
  manifest.push({ ...t, duration: t.secs, audio: `/media/audio/${t.file}.mp3`, cover: `/media/artwork/${coverFile}` });
}

fs.rmSync(TMP, { recursive: true, force: true });
fs.writeFileSync(path.join(ROOT, 'scripts/media-manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`done: ${manifest.length} tracks`);
