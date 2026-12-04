// src/apps/camera/cameraImageEngine.js
//
// 次元合影相机纯前端 Canvas 图像处理与合成引擎（零外部依赖，手机端流畅运行）：
//   1. removeWhiteBackground：从画布边缘出发的 BFS 泛洪去背 + 柔边羽化 + 自动裁切居中
//   2. renderStickerStyle：将透明底角色图零成本实时渲染为 贴纸 / 邮票 / 涂鸦 / 像素 四种风格
//   3. renderFilmPhoto：将真实照片或摄像头帧按画幅裁切，叠加胶卷色彩矩阵、颗粒、暗角与日期水印
//   4. composeFinalPhoto：高清合成胶片底图与多张角色贴纸图层，导出 JPEG Blob / dataURL

import {
  CAMERA_DEFAULT_RATIO,
  CAMERA_RATIOS,
  getFilmById,
  normalizeCameraRatio,
} from './cameraConstants';
import { CAMERA_DEFAULT_FRAME_ID, getFrameLayout } from './cameraCreativeConstants';

const TAU = Math.PI * 2;
const pad2 = (n) => String(n).padStart(2, '0');
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const createCanvas = (width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return { canvas, ctx: canvas.getContext('2d') };
};

/**
 * 将图片按原始宽高比等比缩放并居中绘入目标矩形区域，防止非正方形图片拉伸变形。
 */
const drawContained = (ctx, img, boxX, boxY, boxW, boxH) => {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) return;
  const scale = Math.min(boxW / srcW, boxH / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  const dx = boxX + (boxW - drawW) / 2;
  const dy = boxY + (boxH - drawH) / 2;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, srcW, srcH, dx, dy, drawW, drawH);
};

export const formatDateStamp = (date = new Date()) => {
  const candidate = date instanceof Date ? date : new Date(date);
  const d = Number.isNaN(candidate.getTime()) ? new Date() : candidate;
  return `'${String(d.getFullYear()).slice(2)} ${pad2(d.getMonth() + 1)} ${pad2(d.getDate())}`;
};

/**
 * 取景器使用同一套胶卷 CSS 参数，并用平均 lift 轻微补偿 Canvas 冲洗中的高光抬升。
 * 颗粒、暗角和日期分别由取景器叠加层绘制，原片模式保持真正的零滤镜预览。
 */
export const getFilmPreviewStyle = (film) => {
  const targetFilm = film || getFilmById('w200');
  if (targetFilm.unfiltered) {
    return {
      filter: 'none',
      '--cam-film-grain': 0,
    };
  }

  const lift = Array.isArray(targetFilm.lift) ? targetFilm.lift : [0, 0, 0];
  const averageLift = lift.reduce((sum, value) => sum + (Number(value) || 0), 0) / 3;
  const liftBrightness = 1 + clamp(averageLift / 255, 0, 0.12);

  return {
    filter: `${targetFilm.css || 'none'} brightness(${liftBrightness.toFixed(3)})`,
    '--cam-film-grain': clamp((Number(targetFilm.grain) || 0) * 1.45, 0, 0.2),
  };
};

export const canvasToBlob = (canvas, type = 'image/png', quality = 0.92) =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('画布导出图片失败'));
        }
      },
      type,
      quality
    );
  });

export const blobToDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('读取本地图片失败'));
    reader.readAsDataURL(blob);
  });

export const loadImageSource = async (source) => {
  if (!source) {
    throw new Error('缺少图片数据');
  }
  if (source instanceof HTMLCanvasElement) {
    return source;
  }
  if (source instanceof HTMLImageElement) {
    if (source.complete && source.naturalWidth > 0) {
      return source;
    }
    return new Promise((resolve, reject) => {
      source.addEventListener('load', () => resolve(source), { once: true });
      source.addEventListener('error', () => reject(new Error('图片解码失败')), { once: true });
    });
  }

  let url = '';
  let shouldRevoke = false;
  let isRemoteHttp = false;

  if (source instanceof Blob) {
    url = URL.createObjectURL(source);
    shouldRevoke = true;
  } else if (typeof source === 'string') {
    url = source;
    isRemoteHttp = /^https?:\/\//i.test(source);
  } else {
    throw new Error('不支持的图片来源格式');
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    if (isRemoteHttp) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (shouldRevoke) URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      if (shouldRevoke) URL.revokeObjectURL(url);
      reject(new Error('图片解码失败'));
    };
    img.src = url;
  });
};

// -------------------- 1. 纯前端边缘泛洪去背 --------------------

/**
 * 采样画布四角的平均背景色；如果四角本身偏暗，则回退为纯白参考，避免误删深色主体。
 */
const sampleEdgeReferenceColor = (data, width, height) => {
  const sampleOffsets = [
    [1, 1],
    [width - 2, 1],
    [1, height - 2],
    [width - 2, height - 2],
    [Math.floor(width / 2), 1],
    [Math.floor(width / 2), height - 2],
  ];

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;

  for (const [sx, sy] of sampleOffsets) {
    const x = clamp(sx, 0, width - 1);
    const y = clamp(sy, 0, height - 1);
    const idx = (y * width + x) * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const a = data[idx + 3];
    if (a > 200 && r >= 210 && g >= 210 && b >= 210) {
      rSum += r;
      gSum += g;
      bSum += b;
      count += 1;
    }
  }

  if (count === 0) {
    return { r: 255, g: 255, b: 255 };
  }

  return {
    r: Math.round(rSum / count),
    g: Math.round(gSum / count),
    b: Math.round(bSum / count),
  };
};

const colorDistance = (r, g, b, ref) => {
  const dr = r - ref.r;
  const dg = g - ref.g;
  const db = b - ref.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
};

/**
 * 纯前端自动去除纯白/近白背景（边缘 BFS 泛洪 + 柔边抗锯齿羽化 + 自动裁切居中）。
 * 只清除与画布四边连通的浅色背景，完整保留角色衣物与眼睛里的白色高光。
 *
 * @param {Blob|HTMLCanvasElement|HTMLImageElement|string} source
 * @param {Object} options
 * @returns {Promise<{ canvas: HTMLCanvasElement, blob: Blob, thumbnail: string, width: number, height: number }>}
 */
export const removeWhiteBackground = async (
  source,
  {
    maxWorkSize = 768,
    outputSize = 640,
    thumbnailSize = 160,
    tolerance = 46,
    feather = 22,
    paddingRatio = 0.08,
  } = {}
) => {
  const img = await loadImageSource(source);
  const srcW = img.naturalWidth || img.width || 0;
  const srcH = img.naturalHeight || img.height || 0;
  if (!srcW || !srcH) {
    throw new Error('输入图片尺寸无效，无法进行去背处理');
  }

  const scale = Math.min(1, maxWorkSize / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  const work = createCanvas(width, height);
  work.ctx.drawImage(img, 0, 0, width, height);

  const imageData = work.ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const ref = sampleEdgeReferenceColor(data, width, height);

  const totalPixels = width * height;
  const visited = new Uint8Array(totalPixels);
  const isBackground = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const hardThreshold = tolerance;
  const softThreshold = tolerance + feather;

  const tryEnqueue = (x, y) => {
    const pos = y * width + x;
    if (visited[pos]) return;
    visited[pos] = 1;

    const idx = pos * 4;
    const alpha = data[idx + 3];
    if (alpha < 15) {
      isBackground[pos] = 1;
      queue[tail++] = pos;
      return;
    }

    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const dist = colorDistance(r, g, b, ref);
    const maxChannel = Math.max(r, g, b);
    const minChannel = Math.min(r, g, b);
    const saturation = maxChannel - minChannel;

    if (dist <= hardThreshold && saturation <= 38) {
      isBackground[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < width; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    tryEnqueue(0, y);
    tryEnqueue(width - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++];
    const x = pos % width;
    const y = (pos - x) / width;

    if (x > 0) tryEnqueue(x - 1, y);
    if (x < width - 1) tryEnqueue(x + 1, y);
    if (y > 0) tryEnqueue(x, y - 1);
    if (y < height - 1) tryEnqueue(x, y + 1);
  }

  for (let pos = 0; pos < totalPixels; pos++) {
    if (isBackground[pos]) {
      data[pos * 4 + 3] = 0;
    }
  }

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const pos = y * width + x;
      if (isBackground[pos]) continue;

      const touchesBg =
        isBackground[pos - 1] ||
        isBackground[pos + 1] ||
        isBackground[pos - width] ||
        isBackground[pos + width];

      if (!touchesBg) continue;

      const idx = pos * 4;
      const dist = colorDistance(data[idx], data[idx + 1], data[idx + 2], ref);
      if (dist < softThreshold) {
        const ratio = clamp(
          (dist - hardThreshold * 0.6) / Math.max(1, softThreshold - hardThreshold * 0.6),
          0,
          1
        );
        data[idx + 3] = Math.round(data[idx + 3] * ratio);
      }
    }
  }

  work.ctx.putImageData(imageData, 0, 0);

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const out = createCanvas(outputSize, outputSize);
  const padPx = outputSize * paddingRatio;
  const innerSize = outputSize - padPx * 2;

  if (maxX >= minX && maxY >= minY) {
    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const fitScale = Math.min(innerSize / cropW, innerSize / cropH);
    const drawW = cropW * fitScale;
    const drawH = cropH * fitScale;
    const dx = (outputSize - drawW) / 2;
    const dy = (outputSize - drawH) / 2;

    out.ctx.imageSmoothingEnabled = true;
    out.ctx.imageSmoothingQuality = 'high';
    out.ctx.drawImage(work.canvas, minX, minY, cropW, cropH, dx, dy, drawW, drawH);
  } else {
    // 极端保护：若全图意外透明，等比居中绘入原图，避免拉伸变形
    drawContained(out.ctx, img, padPx, padPx, innerSize, innerSize);
  }

  const thumb = createCanvas(thumbnailSize, thumbnailSize);
  thumb.ctx.drawImage(out.canvas, 0, 0, thumbnailSize, thumbnailSize);

  const blob = await canvasToBlob(out.canvas, 'image/png');
  const thumbnail = thumb.canvas.toDataURL('image/png');

  return {
    canvas: out.canvas,
    blob,
    thumbnail,
    width: outputSize,
    height: outputSize,
  };
};

// -------------------- 2. 纯前端四种贴纸风格渲染 --------------------

const createSeededRng = (seed) => {
  let s = (Number(seed) >>> 0) || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 1000000) / 1000000;
  };
};

const drawOutlineRing = (dstCtx, srcCanvas, radius, color, steps = 28) => {
  const size = srcCanvas.width;
  const temp = createCanvas(size, size);
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * TAU;
    temp.ctx.drawImage(srcCanvas, Math.cos(angle) * radius, Math.sin(angle) * radius);
    temp.ctx.drawImage(srcCanvas, Math.cos(angle) * radius * 0.5, Math.sin(angle) * radius * 0.5);
  }
  temp.ctx.globalCompositeOperation = 'source-in';
  temp.ctx.fillStyle = color;
  temp.ctx.fillRect(0, 0, size, size);
  dstCtx.drawImage(temp.canvas, 0, 0);
};

const makeSilhouette = (srcCanvas, color) => {
  const size = srcCanvas.width;
  const temp = createCanvas(size, size);
  temp.ctx.drawImage(srcCanvas, 0, 0);
  temp.ctx.globalCompositeOperation = 'source-in';
  temp.ctx.fillStyle = color;
  temp.ctx.fillRect(0, 0, size, size);
  return temp.canvas;
};

/**
 * 将透明去背角色图渲染成指定风格（零生图开销，实时切换）：
 *   - die：经典贴纸（支持开关白色描边）
 *   - stamp：复古次元邮票（锯齿邮票纸 + 邮戳 + 编号）
 *   - doodle：手绘墨线涂鸦（粗黑描边 + 微错位 + 细斜线纹理 + 手绘星芒）
 *   - pixel：点阵像素贴纸（像素化降采样 + 像素白边 + 硬投影）
 */
export const renderStickerStyle = async (
  transparentSource,
  {
    style = 'die',
    whiteBorder = true,
    frameNo = 1,
    seed = 1024,
    size = 384,
  } = {}
) => {
  const img = await loadImageSource(transparentSource);
  const base = createCanvas(size, size);
  const pad = Math.round(size * 0.08);
  const inner = size - pad * 2;
  drawContained(base.ctx, img, pad, pad, inner, inner);

  const out = createCanvas(size, size);
  const o = out.ctx;
  const rng = createSeededRng(seed);
  const safeFrameNo = Math.max(1, Math.round(Number(frameNo) || 1));

  if (style === 'die') {
    if (whiteBorder) {
      const borderRadius = Math.max(6, Math.round(size * 0.036));
      const shadow = createCanvas(size, size);
      drawOutlineRing(shadow.ctx, base.canvas, borderRadius + 2, 'rgba(0, 0, 0, 0.16)');
      o.drawImage(shadow.canvas, 0, Math.round(size * 0.01));
      drawOutlineRing(o, base.canvas, borderRadius, '#ffffff');
    }
    o.drawImage(base.canvas, 0, 0);
  } else if (style === 'doodle') {
    const inkRadius = Math.max(4, Math.round(size * 0.019));
    drawOutlineRing(o, base.canvas, inkRadius, '#1f1a16');
    o.drawImage(base.canvas, Math.round(size * 0.015), -Math.round(size * 0.012));

    o.save();
    o.globalCompositeOperation = 'source-atop';
    o.strokeStyle = 'rgba(20, 16, 12, 0.13)';
    o.lineWidth = Math.max(2, Math.round(size * 0.008));
    const step = Math.max(10, Math.round(size * 0.04));
    for (let i = -size; i < size; i += step) {
      o.beginPath();
      o.moveTo(i, size);
      o.lineTo(i + size, 0);
      o.stroke();
    }
    o.restore();

    o.strokeStyle = '#1f1a16';
    o.lineWidth = Math.max(2.5, size * 0.011);
    o.lineCap = 'round';
    const starSize = size * 0.025;
    for (let i = 0; i < 3; i++) {
      const angle = rng() * TAU;
      const sx = size * 0.5 + Math.cos(angle) * (size * 0.43);
      const sy = size * 0.5 + Math.sin(angle) * (size * 0.43);
      o.beginPath();
      o.moveTo(sx - starSize, sy);
      o.lineTo(sx + starSize, sy);
      o.moveTo(sx, sy - starSize);
      o.lineTo(sx, sy + starSize);
      o.stroke();
    }
  } else if (style === 'stamp') {
    const inks = ['#b23a2b', '#2e4a7d', '#2f6a4a', '#6b3b8a'];
    const ink = inks[Math.floor(rng() * inks.length)];
    const mx = Math.round(size * 0.09);
    const my = Math.round(size * 0.075);
    const sw = size - mx * 2;
    const sh = size - my * 2;

    o.fillStyle = '#f3ead4';
    o.fillRect(mx, my, sw, sh);

    // 锯齿邮票齿孔（每个圆孔独立路径，防止连线伪影）
    o.globalCompositeOperation = 'destination-out';
    const toothStep = Math.max(12, Math.round(size * 0.05));
    const toothR = Math.max(4, Math.round(size * 0.018));
    for (let x = mx; x <= mx + sw; x += toothStep) {
      o.beginPath();
      o.arc(x, my, toothR, 0, TAU);
      o.fill();
      o.beginPath();
      o.arc(x, my + sh, toothR, 0, TAU);
      o.fill();
    }
    for (let y = my; y <= my + sh; y += toothStep) {
      o.beginPath();
      o.arc(mx, y, toothR, 0, TAU);
      o.fill();
      o.beginPath();
      o.arc(mx + sw, y, toothR, 0, TAU);
      o.fill();
    }

    o.globalCompositeOperation = 'source-over';
    const inset = Math.round(size * 0.055);
    o.strokeStyle = ink;
    o.lineWidth = Math.max(2, Math.round(size * 0.009));
    o.strokeRect(mx + inset, my + inset, sw - inset * 2, sh - inset * 2);

    const artSize = Math.round(sw * 0.72);
    const artX = Math.round((size - artSize) / 2);
    const artY = Math.round(my + inset + size * 0.025);
    o.save();
    o.globalAlpha = 0.94;
    o.drawImage(base.canvas, artX, artY, artSize, artSize);
    o.restore();

    o.fillStyle = ink;
    o.font = `700 ${Math.round(size * 0.058)}px "Noto Sans SC", system-ui, sans-serif`;
    o.textAlign = 'left';
    o.fillText('次元邮政', mx + inset + size * 0.03, my + sh - inset - size * 0.035);
    o.textAlign = 'right';
    o.font = `${Math.round(size * 0.062)}px "Share Tech Mono", monospace`;
    o.fillText(`${pad2(safeFrameNo)}分`, mx + sw - inset - size * 0.03, my + sh - inset - size * 0.03);

    o.save();
    o.globalAlpha = 0.48;
    o.strokeStyle = '#3b3430';
    o.lineWidth = Math.max(2, Math.round(size * 0.008));
    o.beginPath();
    o.arc(size * 0.76, size * 0.22, size * 0.11, 0, TAU);
    o.stroke();
    for (let k = 0; k < 3; k++) {
      const ly = size * (0.19 + k * 0.036);
      o.beginPath();
      o.moveTo(size * 0.46, ly);
      o.bezierCurveTo(size * 0.56, ly - size * 0.03, size * 0.62, ly + size * 0.03, size * 0.71, ly);
      o.stroke();
    }
    o.restore();
  } else if (style === 'pixel') {
    const grid = 60;
    const sm = createCanvas(grid, grid);
    sm.ctx.drawImage(base.canvas, 0, 0, grid, grid);

    const sm2 = createCanvas(grid, grid);
    if (whiteBorder) {
      drawOutlineRing(sm2.ctx, sm.canvas, 2, '#ffffff', 8);
    }
    sm2.ctx.drawImage(sm.canvas, 0, 0);

    const q = sm2.ctx.getImageData(0, 0, grid, grid);
    const d = q.data;
    // 步长 51 恰好整除 255，既能产生复古像素色阶又保持纯白描边不变灰
    for (let i = 0; i < d.length; i += 4) {
      d[i + 3] = d[i + 3] > 110 ? 255 : 0;
      for (let k = 0; k < 3; k++) {
        d[i + k] = Math.min(255, Math.round(d[i + k] / 51) * 51);
      }
    }
    sm2.ctx.putImageData(q, 0, 0);

    const shadow = createCanvas(grid, grid);
    shadow.ctx.drawImage(makeSilhouette(sm2.canvas, 'rgba(0, 0, 0, 0.25)'), 1, 1);

    o.imageSmoothingEnabled = false;
    o.drawImage(shadow.canvas, 0, 0, size, size);
    o.drawImage(sm2.canvas, 0, 0, size, size);
  } else {
    o.drawImage(base.canvas, 0, 0);
  }

  return out.canvas.toDataURL('image/png');
};

// -------------------- 3. 胶卷色彩矩阵与底片冲洗 --------------------

const parseCssFilterMatrix = (css) => {
  let M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  const re = /([a-z-]+)\(([-\d.]+)(?:deg)?\)/g;
  let match;
  while ((match = re.exec(css))) {
    const fn = match[1];
    const v = parseFloat(match[2]);
    let A = null;

    if (fn === 'brightness') {
      A = [v, 0, 0, 0, 0, v, 0, 0, 0, 0, v, 0];
    } else if (fn === 'contrast') {
      const o = 0.5 - 0.5 * v;
      A = [v, 0, 0, o, 0, v, 0, o, 0, 0, v, o];
    } else if (fn === 'saturate') {
      const s = v;
      A = [
        0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0,
        0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0,
        0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s, 0,
      ];
    } else if (fn === 'grayscale') {
      const s = 1 - Math.min(1, v);
      A = [
        0.2126 + 0.7874 * s, 0.7152 - 0.7152 * s, 0.0722 - 0.0722 * s, 0,
        0.2126 - 0.2126 * s, 0.7152 + 0.2848 * s, 0.0722 - 0.0722 * s, 0,
        0.2126 - 0.2126 * s, 0.7152 - 0.7152 * s, 0.0722 + 0.9278 * s, 0,
      ];
    } else if (fn === 'sepia') {
      const s = 1 - Math.min(1, v);
      A = [
        0.393 + 0.607 * s, 0.769 - 0.769 * s, 0.189 - 0.189 * s, 0,
        0.349 - 0.349 * s, 0.686 + 0.314 * s, 0.168 - 0.168 * s, 0,
        0.272 - 0.272 * s, 0.534 - 0.534 * s, 0.131 + 0.869 * s, 0,
      ];
    } else if (fn === 'hue-rotate') {
      const rad = (v * Math.PI) / 180;
      const c = Math.cos(rad);
      const s = Math.sin(rad);
      A = [
        0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0,
        0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283, 0,
        0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072, 0,
      ];
    }

    if (A) {
      const next = new Array(12);
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          next[i * 4 + j] =
            A[i * 4] * M[j] + A[i * 4 + 1] * M[4 + j] + A[i * 4 + 2] * M[8 + j];
        }
        next[i * 4 + 3] =
          A[i * 4] * M[3] + A[i * 4 + 1] * M[7] + A[i * 4 + 2] * M[11] + A[i * 4 + 3];
      }
      M = next;
    }
  }
  return M;
};

export const applyFilmEffect = (ctx, width, height, film, intensity = 1) => {
  const targetFilm = film || getFilmById('w200');
  const amount = clamp(Number(intensity), 0, 1);
  if (targetFilm.unfiltered || amount <= 0) return;
  const M = parseCssFilterMatrix(targetFilm.css);
  const lift = targetFilm.lift || [0, 0, 0];
  const grainStrength = (targetFilm.grain || 0.07) * 180;

  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;
  const original = new Uint8ClampedArray(d);

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255;
    const g = d[i + 1] / 255;
    const b = d[i + 2] / 255;
    const noise = (Math.random() - 0.5) * grainStrength * amount;

    let R = clamp((M[0] * r + M[1] * g + M[2] * b + M[3]) * 255, 0, 255);
    let G = clamp((M[4] * r + M[5] * g + M[6] * b + M[7]) * 255, 0, 255);
    let B = clamp((M[8] * r + M[9] * g + M[10] * b + M[11]) * 255, 0, 255);

    R += lift[0] * (1 - R / 255) + noise;
    G += lift[1] * (1 - G / 255) + noise;
    B += lift[2] * (1 - B / 255) + noise;

    d[i] = clamp(original[i] + (R - original[i]) * amount, 0, 255);
    d[i + 1] = clamp(original[i + 1] + (G - original[i + 1]) * amount, 0, 255);
    d[i + 2] = clamp(original[i + 2] + (B - original[i + 2]) * amount, 0, 255);
  }

  ctx.putImageData(imgData, 0, 0);

  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = amount;
  const vignette = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.3,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.72
  );
  vignette.addColorStop(0, '#ffffff');
  vignette.addColorStop(1, '#857668');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
};

/**
 * 将用户上传的照片或摄像头视频帧，按目标画幅居中裁切并冲洗成胶片底片。
 */
export const renderFilmPhoto = async (
  source,
  {
    filmId = 'w200',
    ratio = CAMERA_DEFAULT_RATIO,
    flash = false,
    showDate = true,
    dateText = formatDateStamp(),
    mirrorX = false,
    filmIntensity = 1,
  } = {}
) => {
  const safeRatio = normalizeCameraRatio(ratio);
  const spec = CAMERA_RATIOS[safeRatio];
  const { width, height } = spec;
  const film = getFilmById(filmId);

  const media =
    source instanceof HTMLVideoElement ? source : await loadImageSource(source);
  const srcW = media.videoWidth || media.naturalWidth || media.width || width;
  const srcH = media.videoHeight || media.naturalHeight || media.height || height;

  const { canvas, ctx } = createCanvas(width, height);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  const targetRatio = width / height;
  const srcRatio = srcW / srcH;
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (srcRatio > targetRatio) {
    sw = srcH * targetRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / targetRatio;
    sy = (srcH - sh) / 2;
  }

  ctx.save();
  if (mirrorX) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(media, sx, sy, sw, sh, 0, 0, width, height);
  ctx.restore();

  // 保存未叠加闪光、胶卷、日期的原始裁切底片，供编辑台对比与重新冲洗。
  const originalCanvas = createCanvas(width, height);
  originalCanvas.ctx.drawImage(canvas, 0, 0);

  if (flash) {
    const grad = ctx.createRadialGradient(
      width / 2,
      height * 0.6,
      0,
      width / 2,
      height * 0.6,
      width * 0.8
    );
    grad.addColorStop(0, 'rgba(255, 252, 244, 0.35)');
    grad.addColorStop(1, 'rgba(255, 252, 244, 0.06)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  applyFilmEffect(ctx, width, height, film, filmIntensity);

  if (showDate && dateText) {
    ctx.save();
    ctx.font = `${Math.round(width * 0.045)}px "Share Tech Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff8a2c';
    ctx.shadowColor = 'rgba(255, 110, 20, 0.9)';
    ctx.shadowBlur = width * 0.012;
    ctx.fillText(dateText, width * 0.93, height * 0.95);
    ctx.restore();
  }

  const thumbW = 240;
  const thumbH = Math.round((thumbW * height) / width);
  const thumb = createCanvas(thumbW, thumbH);
  thumb.ctx.drawImage(canvas, 0, 0, thumbW, thumbH);

  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
  const originalBlob = await canvasToBlob(originalCanvas.canvas, 'image/jpeg', 0.92);
  const thumbnail = thumb.canvas.toDataURL('image/jpeg', 0.82);

  return {
    canvas,
    blob,
    originalBlob,
    thumbnail,
    width,
    height,
    dateText,
    ratio: safeRatio,
  };
};

// -------------------- 4. 高清合影合成导出 --------------------

const drawFramePaper = (ctx, layout) => {
  const { frame, width, height } = layout;
  ctx.fillStyle = frame.paper;
  ctx.fillRect(0, 0, width, height);
  if (frame.texture === 'none') return;

  ctx.save();
  if (frame.texture === 'warm-paper') {
    ctx.globalAlpha = 0.1;
    for (let y = 0; y < height; y += 9) {
      ctx.fillStyle = y % 18 === 0 ? '#9d805d' : '#fff8e9';
      ctx.fillRect(0, y, width, 1);
    }
    ctx.globalAlpha = 0.07;
    for (let x = 7; x < width; x += 13) ctx.fillRect(x, 0, 1, height);
  } else if (frame.texture === 'darkroom') {
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = frame.edge;
    ctx.fillRect(0, 0, width, 2);
    ctx.fillRect(0, height - 2, width, 2);
  } else {
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = frame.edge;
    ctx.lineWidth = 1;
    for (let y = 4; y < height; y += 12) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y + 2);
      ctx.stroke();
    }
  }
  ctx.restore();
};

/**
 * 将胶片底图与全部角色贴纸图层合成为高清成品图。
 *
 * @param {Object} params
 * @param {Blob|HTMLCanvasElement|string} params.baseSource 底片原图
 * @param {Array} params.stickers 图层数组，每项包含：
 *   - renderedSrc / src: 渲染后的贴纸图片
 *   - x, y: 归一化中心坐标（0~1，支持 0）
 *   - s: 缩放倍率（默认 1）
 *   - r: 旋转角度，单位为弧度（radian，默认 0）
 *   - flipX: 是否水平翻转
 * @param {boolean} [params.includeDataUrl=true] 是否同步生成 dataUrl（冲印页预览/长按保存使用）
 * @returns {Promise<{ blob: Blob, dataUrl: string, thumbnail: string, width: number, height: number }>}
 */
export const composeFinalPhoto = async ({
  baseSource,
  stickers = [],
  includeDataUrl = true,
  frameId = CAMERA_DEFAULT_FRAME_ID,
}) => {
  const baseImg = await loadImageSource(baseSource);
  const imageWidth = baseImg.naturalWidth || baseImg.width || 960;
  const imageHeight = baseImg.naturalHeight || baseImg.height || 1280;
  const layout = getFrameLayout(frameId, imageWidth, imageHeight);
  const { width, height } = layout;

  const { canvas, ctx } = createCanvas(width, height);
  drawFramePaper(ctx, layout);
  ctx.drawImage(baseImg, layout.left, layout.top, imageWidth, imageHeight);

  for (const item of stickers) {
    const src = item.renderedSrc || item.src;
    if (!src) continue;
    try {
      const stickerImg = await loadImageSource(src);
      const scaleVal =
        Number.isFinite(Number(item.s)) && Number(item.s) > 0 ? Number(item.s) : 1;
      const posX = Number.isFinite(Number(item.x)) ? Number(item.x) : 0.5;
      const posY = Number.isFinite(Number(item.y)) ? Number(item.y) : 0.5;
      const rad = Number.isFinite(Number(item.r)) ? Number(item.r) : 0;
      const drawSize = imageWidth * 0.36 * scaleVal;

      ctx.save();
      ctx.translate(layout.left + posX * imageWidth, layout.top + posY * imageHeight);
      ctx.rotate(rad);
      if (item.flipX) {
        ctx.scale(-1, 1);
      }
      ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
      ctx.shadowBlur = imageWidth * 0.012;
      ctx.shadowOffsetY = imageWidth * 0.006;
      ctx.drawImage(stickerImg, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();
    } catch (error) {
      console.warn('[CameraEngine] 合成单张贴纸跳过：', error);
    }
  }

  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
  const dataUrl = includeDataUrl ? canvas.toDataURL('image/jpeg', 0.92) : '';

  const thumbW = 240;
  const thumbH = Math.round((thumbW * height) / width);
  const thumb = createCanvas(thumbW, thumbH);
  thumb.ctx.drawImage(canvas, 0, 0, thumbW, thumbH);
  const thumbnail = thumb.canvas.toDataURL('image/jpeg', 0.84);

  return {
    blob,
    dataUrl,
    thumbnail,
    width,
    height,
  };
};
