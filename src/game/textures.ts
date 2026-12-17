import * as THREE from 'three';
import {
  CENTER_CIRCLE_R,
  PENALTY_BOX_L,
  PENALTY_BOX_W,
  PENALTY_SPOT_DIST,
  PITCH_LENGTH,
  PITCH_WIDTH,
  SIX_YARD_L,
  SIX_YARD_W,
} from './constants';

export function createPitchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 1536;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base deep rich turf green
  ctx.fillStyle = '#1b6b36';
  ctx.fillRect(0, 0, w, h);

  // Mowed turf stripes along Z (length)
  const stripeCount = 16;
  const stripeH = h / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1f7a3e' : '#196633';
    ctx.fillRect(0, i * stripeH, w, stripeH);
  }

  // Subtle organic grass grain noise
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let i = 0; i < 6000; i++) {
    const gx = Math.random() * w;
    const gy = Math.random() * h;
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Map pitch meters to canvas pixels (with small outer grass margin)
  const marginX = 48;
  const marginY = 56;
  const fieldW = w - marginX * 2;
  const fieldH = h - marginY * 2;

  const toPxX = (xMeters: number) => marginX + ((xMeters + PITCH_WIDTH / 2) / PITCH_WIDTH) * fieldW;
  const toPxY = (zMeters: number) => marginY + ((zMeters + PITCH_LENGTH / 2) / PITCH_LENGTH) * fieldH;
  const scaleX = fieldW / PITCH_WIDTH;
  const scaleY = fieldH / PITCH_LENGTH;

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.lineWidth = 4.5;

  // Outer touchlines & goal lines
  ctx.strokeRect(marginX, marginY, fieldW, fieldH);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(marginX, toPxY(0));
  ctx.lineTo(marginX + fieldW, toPxY(0));
  ctx.stroke();

  // Center circle & spot
  ctx.beginPath();
  ctx.ellipse(
    toPxX(0),
    toPxY(0),
    CENTER_CIRCLE_R * scaleX,
    CENTER_CIRCLE_R * scaleY,
    0,
    0,
    Math.PI * 2
  );
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(toPxX(0), toPxY(0), 6, 0, Math.PI * 2);
  ctx.fill();

  // Both penalty areas, 6-yard boxes, penalty spots, and arcs
  const drawEnd = (dir: -1 | 1) => {
    const goalLineZ = dir * (PITCH_LENGTH / 2);
    const boxEdgeZ = goalLineZ - dir * PENALTY_BOX_L;
    const sixEdgeZ = goalLineZ - dir * SIX_YARD_L;
    const penSpotZ = goalLineZ - dir * PENALTY_SPOT_DIST;

    // 18-yard penalty box
    const boxLeft = toPxX(-PENALTY_BOX_W / 2);
    const boxRight = toPxX(PENALTY_BOX_W / 2);
    const boxTop = Math.min(toPxY(goalLineZ), toPxY(boxEdgeZ));
    const boxHeight = Math.abs(toPxY(goalLineZ) - toPxY(boxEdgeZ));
    ctx.strokeRect(boxLeft, boxTop, boxRight - boxLeft, boxHeight);

    // 6-yard goal box
    const sixLeft = toPxX(-SIX_YARD_W / 2);
    const sixRight = toPxX(SIX_YARD_W / 2);
    const sixTop = Math.min(toPxY(goalLineZ), toPxY(sixEdgeZ));
    const sixHeight = Math.abs(toPxY(goalLineZ) - toPxY(sixEdgeZ));
    ctx.strokeRect(sixLeft, sixTop, sixRight - sixLeft, sixHeight);

    // Penalty spot
    ctx.beginPath();
    ctx.arc(toPxX(0), toPxY(penSpotZ), 5, 0, Math.PI * 2);
    ctx.fill();

    // Penalty arc (the D)
    ctx.beginPath();
    const arcStart = dir === -1 ? 0.21 * Math.PI : 1.21 * Math.PI;
    const arcEnd = dir === -1 ? 0.79 * Math.PI : 1.79 * Math.PI;
    ctx.ellipse(
      toPxX(0),
      toPxY(penSpotZ),
      8.2 * scaleX,
      8.2 * scaleY,
      0,
      arcStart,
      arcEnd
    );
    ctx.stroke();

    // Corner arcs
    const r = 1.4 * scaleX;
    const yGoal = toPxY(goalLineZ);
    ctx.beginPath();
    ctx.arc(
      marginX,
      yGoal,
      r,
      dir === -1 ? 0 : 1.5 * Math.PI,
      dir === -1 ? 0.5 * Math.PI : 2 * Math.PI
    );
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(
      marginX + fieldW,
      yGoal,
      r,
      dir === -1 ? 0.5 * Math.PI : Math.PI,
      dir === -1 ? Math.PI : 1.5 * Math.PI
    );
    ctx.stroke();
  };

  drawEnd(-1);
  drawEnd(1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSoccerBallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, size, size);

  // Classic bold geometric pentagon pattern
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;

  const drawPentagon = (cx: number, cy: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  const cols = 4;
  const rows = 3;
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= cols; col++) {
      const offset = row % 2 === 0 ? 0 : size / (cols * 2);
      const cx = (col * size) / cols + offset;
      const cy = (row * size) / rows;
      drawPentagon(cx, cy, 34);
    }
  }

  // Subtle emerald championship accent rings
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createAdBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#09111f';
  ctx.fillRect(0, 0, w, h);

  const panels = [
    { bg: '#0b1628', fg: '#10b981', text: 'ULTIMATE CHAMPIONSHIP' },
    { bg: '#064e3b', fg: '#ffffff', text: 'APEX SPORTS ARENA' },
    { bg: '#0f172a', fg: '#38bdf8', text: 'GLOBAL FOOTBALL SERIES' },
    { bg: '#1e293b', fg: '#fbbf24', text: 'CHAMPIONS CUP' },
  ];

  const pw = w / panels.length;
  panels.forEach((p, idx) => {
    ctx.fillStyle = p.bg;
    ctx.fillRect(idx * pw, 0, pw, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 4;
    ctx.strokeRect(idx * pw + 2, 4, pw - 4, h - 8);
    ctx.fillStyle = p.fg;
    ctx.font = '700 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.text, idx * pw + pw / 2, h / 2);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
