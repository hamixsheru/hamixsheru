import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#4e7a3a';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const shade = Math.random();
    ctx.fillStyle = shade < 0.35 ? '#436c30' : shade < 0.7 ? '#5a8943' : '#6c984e';
    ctx.fillRect(x, y, 2 + Math.random() * 2, 3 + Math.random() * 4);
  }
  return finalizeTexture(c, maxAnisotropy, 44, 44);
}

export function createAsphaltTexture(maxAnisotropy: number, dashed = true): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#2d3138';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const v = 35 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Curb edge stripes
  ctx.fillStyle = '#d9dce0';
  ctx.fillRect(6, 0, 5, 256);
  ctx.fillRect(245, 0, 5, 256);
  if (dashed) {
    ctx.fillStyle = '#e5b94c';
    ctx.fillRect(124, 18, 8, 92);
    ctx.fillRect(124, 146, 8, 92);
  }
  return finalizeTexture(c, maxAnisotropy, 1, 10);
}

export function createMarbleTexture(maxAnisotropy: number, repeatX = 6, repeatY = 6): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#f3ede0';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle marble veins
  ctx.strokeStyle = 'rgba(195, 174, 132, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    let x = Math.random() * 256;
    let y = Math.random() * 256;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (Math.random() - 0.5) * 80;
      y += Math.random() * 55;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Tile grid
  ctx.strokeStyle = 'rgba(176, 152, 108, 0.48)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 128, 128);
  ctx.strokeRect(128, 0, 128, 128);
  ctx.strokeRect(0, 128, 128, 128);
  ctx.strokeRect(128, 128, 128, 128);
  return finalizeTexture(c, maxAnisotropy, repeatX, repeatY);
}

export function createBrickStuccoTexture(
  maxAnisotropy: number,
  baseHex: string,
  accentHex: string
): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 6, 2 + Math.random() * 4);
  }
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 256, 16);
  ctx.fillRect(0, 232, 256, 24);
  return finalizeTexture(c, maxAnisotropy, 1, 1);
}

export function createTigerFurTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#e07b28';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#1f1612';
  for (let y = 12; y < 256; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(64, y + 14, 128, y - 4);
    ctx.quadraticCurveTo(192, y + 12, 256, y);
    ctx.lineTo(256, y + 10);
    ctx.quadraticCurveTo(192, y + 22, 128, y + 6);
    ctx.quadraticCurveTo(64, y + 24, 0, y + 10);
    ctx.closePath();
    ctx.fill();
  }
  return finalizeTexture(c, maxAnisotropy, 1, 1);
}

export function createSignTexture(
  title: string,
  subtitle: string,
  bgColor: string,
  borderColor: string,
  textColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(512, 160);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, 468, 116);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 40px "Outfit", sans-serif';
  ctx.fillText(title, 256, subtitle ? 64 : 82);

  if (subtitle) {
    ctx.font = '600 28px "Outfit", sans-serif';
    ctx.fillStyle = borderColor;
    ctx.fillText(subtitle, 256, 118);
  }
  return finalizeTexture(c, maxAnisotropy, 1, 1);
}

export function createPlateTexture(text: string, isGold: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 72);
  ctx.fillStyle = isGold ? '#f5d26a' : '#f4f6f8';
  ctx.fillRect(0, 0, 256, 72);
  ctx.fillStyle = isGold ? '#1b1d24' : '#0b5d3b';
  ctx.fillRect(0, 0, 28, 72);
  ctx.strokeStyle = '#14171d';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 66);
  ctx.fillStyle = '#111419';
  ctx.font = 'bold 38px "Outfit", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 140, 38);
  return finalizeTexture(c, maxAnisotropy, 1, 1);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(0,0,0,0.52)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyDomeTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#2864b8');
  grad.addColorStop(0.38, '#62a1e2');
  grad.addColorStop(0.62, '#c8def2');
  grad.addColorStop(0.76, '#f6e1c2');
  grad.addColorStop(1, '#d8d5c0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle warm sun halo on horizon
  const sunGrad = ctx.createRadialGradient(340, 162, 6, 340, 162, 110);
  sunGrad.addColorStop(0, 'rgba(255, 248, 220, 0.92)');
  sunGrad.addColorStop(0.25, 'rgba(255, 222, 155, 0.48)');
  sunGrad.addColorStop(1, 'rgba(255, 222, 155, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, 512, 256);

  // Soft high clouds
  ctx.fillStyle = 'rgba(255, 252, 244, 0.35)';
  const clouds = [
    [70, 88, 60, 12],
    [110, 84, 42, 10],
    [220, 68, 72, 13],
    [420, 96, 56, 11],
    [300, 110, 48, 9],
  ];
  for (const [cx, cy, rx, ry] of clouds) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
