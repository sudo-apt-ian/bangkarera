import * as THREE from "three";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat: [number, number] = [1, 1],
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, count: number, alpha = 0.1) {
  const rnd = mulberry32(seed);
  ctx.save();
  for (let i = 0; i < count; i++) {
    const y = rnd() * h;
    const amp = 2 + rnd() * 8;
    const freq = 0.004 + rnd() * 0.012;
    const phase = rnd() * Math.PI * 2;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 16) {
      const yy = y + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 3.1 + phase) * amp * 0.25;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.strokeStyle = rnd() > 0.5 ? `rgba(60,35,18,${alpha * (0.5 + rnd())})` : `rgba(255,235,200,${alpha * 0.6})`;
    ctx.lineWidth = 0.6 + rnd() * 2.2;
    ctx.stroke();
  }
  ctx.restore();
}

const textureCache = new Map<string, THREE.CanvasTexture>();

export function cachedTexture(key: string, make: () => THREE.CanvasTexture): THREE.CanvasTexture {
  const existing = textureCache.get(key);
  if (existing) return existing;
  const tex = make();
  if (textureCache.size > 64) textureCache.clear();
  textureCache.set(key, tex);
  return tex;
}

export function hullTexture(
  hullColor: string,
  accentColor: string,
  pattern: "none" | "stripes" | "diamonds" | "waves",
): THREE.CanvasTexture {
  return makeTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = hullColor;
    ctx.fillRect(0, 0, w, h);
    // subtle light wash so the wood reads as painted timber
    const wash = ctx.createLinearGradient(0, 0, w, h);
    wash.addColorStop(0, "rgba(255,245,220,0.16)");
    wash.addColorStop(0.45, "rgba(255,255,255,0)");
    wash.addColorStop(1, "rgba(40,20,10,0.18)");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 17, 240, 0.1);

    ctx.save();
    ctx.strokeStyle = accentColor;
    if (pattern === "stripes") {
      for (let i = 0; i < 7; i++) {
        const y = h * (0.08 + i * 0.125) + Math.sin(i) * 7;
        ctx.globalAlpha = 0.34;
        ctx.fillRect(0, y, w, 5 + (i % 3) * 2);
        ctx.globalAlpha = 0.16;
        ctx.fillRect(0, y + 7, w, 2);
      }
      ctx.globalAlpha = 0.5;
      ctx.fillRect(0, h * 0.045, w, 9);
      ctx.fillRect(0, h * 0.945, w, 9);
    } else if (pattern === "diamonds") {
      ctx.globalAlpha = 0.3;
      ctx.lineWidth = 5;
      const step = 58;
      for (let y = -h; y < h * 2; y += step) {
        for (let x = -w; x < w * 2; x += step) {
          ctx.beginPath();
          ctx.moveTo(x + step / 2, y);
          ctx.lineTo(x + step, y + step / 2);
          ctx.lineTo(x + step / 2, y + step);
          ctx.lineTo(x, y + step / 2);
          ctx.closePath();
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 0.5;
      ctx.fillRect(0, h * 0.04, w, 8);
      ctx.fillRect(0, h * 0.955, w, 8);
    } else if (pattern === "waves") {
      ctx.globalAlpha = 0.32;
      ctx.lineWidth = 5;
      for (let row = 0; row < 6; row++) {
        const y0 = h * (0.12 + row * 0.14);
        ctx.beginPath();
        for (let x = 0; x <= w; x += 12) {
          const y = y0 + Math.sin((x / w) * Math.PI * 5 + row) * 13;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 0.45;
      ctx.fillRect(0, h * 0.04, w, 8);
      ctx.fillRect(0, h * 0.955, w, 8);
    }
    ctx.restore();

    // painted caps at bow and stern
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, w * 0.035, h);
    ctx.fillRect(w * 0.965, 0, w * 0.035, h);
    ctx.restore();
  }, [1, 1]);
}

export function bambooTexture(): THREE.CanvasTexture {
  return makeTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = "#b3a05f";
    ctx.fillRect(0, 0, w, h);
    const rnd = mulberry32(7);
    for (let i = 0; i < 90; i++) {
      const x = rnd() * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + (rnd() - 0.5) * 18, h);
      ctx.strokeStyle = rnd() > 0.5 ? "rgba(90,70,30,0.12)" : "rgba(255,245,205,0.1)";
      ctx.lineWidth = 1 + rnd() * 3;
      ctx.stroke();
    }
    for (let y = 18; y < h; y += 46) {
      ctx.fillStyle = "rgba(70,52,24,0.55)";
      ctx.fillRect(0, y, w, 5);
      ctx.fillStyle = "rgba(255,245,210,0.25)";
      ctx.fillRect(0, y + 6, w, 2);
    }
  }, [1, 1]);
}

export function woodTexture(): THREE.CanvasTexture {
  return makeTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#a97c4e";
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 31, 110, 0.14);
    ctx.strokeStyle = "rgba(60,35,18,0.5)";
    ctx.lineWidth = 3;
    for (let y = 0; y < h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }, [2, 2]);
}

export function sailTexture(accentColor: string): THREE.CanvasTexture {
  return makeTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#e9dcc2";
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = "#efe2c6";
    for (let i = -h; i < w * 2; i += 92) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 120, 0);
      ctx.lineTo(i + 120 - h, h);
      ctx.lineTo(i - h, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = "#2b2118";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(w * 0.18, h * 0.78);
    ctx.quadraticCurveTo(w * 0.5, h * 0.62, w * 0.86, h * 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w * 0.24, h * 0.86);
    ctx.quadraticCurveTo(w * 0.5, h * 0.74, w * 0.82, h * 0.86);
    ctx.stroke();
    ctx.restore();
  }, [1, 1]);
}

export function plaqueTexture(
  name: string,
  number: string,
  accent: string,
): THREE.CanvasTexture {
  return makeTexture(512, 160, (ctx, w, h) => {
    ctx.fillStyle = "rgba(8,22,28,0.92)";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = "#f4ead7";
    ctx.font = "700 44px 'Segoe UI', Arial, sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText(name.slice(0, 22).toUpperCase(), 34, h / 2 + 4);
    ctx.textAlign = "right";
    ctx.fillStyle = accent;
    ctx.font = "800 78px 'Bahnschrift', 'Arial Narrow', sans-serif";
    ctx.fillText(number, w - 34, h / 2 + 6);
  }, [1, 1]);
}

export function numberTexture(number: string, accent: string): THREE.CanvasTexture {
  return makeTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#102028";
    ctx.font = "800 132px 'Bahnschrift', 'Arial Narrow', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(number, w / 2, h / 2 + 6);
  }, [1, 1]);
}

export function particleTexture(): THREE.CanvasTexture {
  return makeTexture(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.7)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, [1, 1]);
}
