import { PRESET_SHAPES } from './shapes';
import type { Point, ShapeId } from './shapes';

export { HEART_POINTS, PI_POINTS, PRESET_SHAPES, STAR_POINTS } from './shapes';
export type { Point, ShapeId } from './shapes';

export const SAMPLE_COUNT = 256;
export const MIN_DRAWING_POINTS = 20;
export const MIN_DRAWING_STAGE_FRACTION = 0.1;

export const SHARE_VERSION = 'v1';
export const SHARE_POINT_COUNT = 128;
export const MIN_SHARE_POINTS = 16;
export const MAX_SHARE_POINTS = 128;
export const MAX_SHARE_LENGTH = 2000;

export interface ShapeBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly width: number;
  readonly height: number;
  readonly size: number;
}

export interface Epicycle {
  readonly freq: number;
  readonly re: number;
  readonly im: number;
  readonly amp: number;
  readonly phase: number;
}

export interface EpicycleState {
  readonly centers: readonly Point[];
  readonly tip: Point;
}

export interface GuessRange {
  readonly label: string;
  readonly min: number;
  readonly max: number;
}

export function shapeBounds(points: readonly Point[]): ShapeBounds {
  if (points.length === 0) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0, width: 0, height: 0, size: 0 };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const width = maxX - minX;
  const height = maxY - minY;
  return {
    minX,
    maxX,
    minY,
    maxY,
    width,
    height,
    size: Math.max(width, height),
  };
}

/**
 * Centres a shape around the origin and scales it uniformly so its larger
 * dimension spans [-1, 1].
 */
export function centerAndScale(points: readonly Point[]): Point[] {
  if (points.length === 0) {
    return [];
  }

  const bounds = shapeBounds(points);
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  const halfSize = bounds.size / 2;

  if (halfSize === 0) {
    return points.map(() => ({ x: 0, y: 0 }));
  }

  return points.map((p) => ({
    x: (p.x - cx) / halfSize,
    y: (p.y - cy) / halfSize,
  }));
}

/**
 * Resamples a closed polyline to `count` points equally spaced along its
 * perimeter.
 */
export function resample(points: readonly Point[], count: number): Point[] {
  if (points.length === 0 || count <= 0) {
    return [];
  }

  const n = points.length;
  const segLengths = new Float64Array(n);
  let total = 0;

  for (let i = 0; i < n; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    segLengths[i] = d;
    total += d;
  }

  if (total === 0) {
    const first = points[0];
    return Array.from({ length: count }, () => ({ x: first.x, y: first.y }));
  }

  const out: Point[] = [];
  let segIndex = 0;
  let accumulated = 0;

  for (let j = 0; j < count; j += 1) {
    const target = (j * total) / count;
    while (segIndex < n - 1 && accumulated + segLengths[segIndex] <= target) {
      accumulated += segLengths[segIndex];
      segIndex += 1;
    }

    const segLen = segLengths[segIndex];
    const a = points[segIndex];
    const b = points[(segIndex + 1) % n];
    const t = segLen > 0 ? (target - accumulated) / segLen : 0;

    out.push({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
    });
  }

  return out;
}

/**
 * Prepares any raw shape by centring, scaling to [-1, 1], and resampling to
 * `count` (default 256) points along its length.
 */
export function prepareShape(
  points: readonly Point[],
  count: number = SAMPLE_COUNT,
): Point[] {
  return centerAndScale(resample(centerAndScale(points), count));
}

/**
 * Computes the discrete Fourier transform of `points` treated as complex
 * numbers x + iy, returning circles sorted largest radius first.
 */
export function dft(points: readonly Point[]): Epicycle[] {
  const n = points.length;
  if (n === 0) {
    return [];
  }

  const out: Epicycle[] = [];
  const twoPiOverN = (2 * Math.PI) / n;

  for (let k = 0; k < n; k += 1) {
    let re = 0;
    let im = 0;

    for (let t = 0; t < n; t += 1) {
      const angle = -twoPiOverN * k * t;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const p = points[t];
      re += p.x * cosA - p.y * sinA;
      im += p.x * sinA + p.y * cosA;
    }

    re /= n;
    im /= n;

    out.push({
      freq: k <= n / 2 ? k : k - n,
      re,
      im,
      amp: Math.hypot(re, im),
      phase: Math.atan2(im, re),
    });
  }

  out.sort((a, b) => {
    if (b.amp !== a.amp) {
      return b.amp - a.amp;
    }
    const absDiff = Math.abs(a.freq) - Math.abs(b.freq);
    return absDiff !== 0 ? absDiff : a.freq - b.freq;
  });

  return out;
}

/**
 * Evaluates the first `k` epicycles at loop phase `t` in [0, 1), returning
 * each circle's centre and the final tip position.
 */
export function evaluateEpicycles(
  circles: readonly Epicycle[],
  k: number,
  t: number,
): EpicycleState {
  const count = Math.max(0, Math.min(k, circles.length));
  const centers: Point[] = [];
  let x = 0;
  let y = 0;
  const twoPiT = 2 * Math.PI * t;

  for (let i = 0; i < count; i += 1) {
    centers.push({ x, y });
    const c = circles[i];
    const angle = twoPiT * c.freq + c.phase;
    x += c.amp * Math.cos(angle);
    y += c.amp * Math.sin(angle);
  }

  return { centers, tip: { x, y } };
}

/**
 * Evaluates only the final tip position of the first `k` epicycles at phase `t`.
 */
export function evaluateTip(
  circles: readonly Epicycle[],
  k: number,
  t: number,
): Point {
  const count = Math.max(0, Math.min(k, circles.length));
  let x = 0;
  let y = 0;
  const twoPiT = 2 * Math.PI * t;

  for (let i = 0; i < count; i += 1) {
    const c = circles[i];
    const angle = twoPiT * c.freq + c.phase;
    x += c.amp * Math.cos(angle);
    y += c.amp * Math.sin(angle);
  }

  return { x, y };
}

/**
 * Checks whether a freehand drawing is long and large enough to trace.
 * Refuses drawings with fewer than 20 sampled points or smaller than 10% of
 * the stage size.
 */
export function isDrawingAccepted(
  points: readonly Point[],
  stageSize: number,
): boolean {
  if (!Number.isFinite(stageSize) || stageSize <= 0) {
    return false;
  }
  if (points.length < MIN_DRAWING_POINTS) {
    return false;
  }
  const bounds = shapeBounds(points);
  return bounds.size >= stageSize * MIN_DRAWING_STAGE_FRACTION;
}

/**
 * Measures the average distance between the k-circle traced curve and the
 * target shape, expressed as a share of the target shape's size.
 */
export function measureGap(
  target: readonly Point[],
  circles: readonly Epicycle[],
  k: number,
): number {
  const n = target.length;
  if (n === 0) {
    return 0;
  }

  const size = shapeBounds(target).size;
  if (size === 0) {
    return 0;
  }

  let totalDistance = 0;
  for (let i = 0; i < n; i += 1) {
    const tip = evaluateTip(circles, k, i / n);
    const p = target[i];
    totalDistance += Math.hypot(tip.x - p.x, tip.y - p.y);
  }

  return totalDistance / n / size;
}

/**
 * Average-distance threshold (as a share of the shape's size) below which
 * a preset shape counts as "clear".
 */
export const CLEAR_THRESHOLD = 0.025;

/**
 * Finds the smallest circle count k (from 1 to circles.length) whose gap to
 * `target` is strictly below `threshold`.
 */
export function findClearAt(
  target: readonly Point[],
  circles: readonly Epicycle[],
  threshold: number = CLEAR_THRESHOLD,
): number {
  for (let k = 1; k <= circles.length; k += 1) {
    if (measureGap(target, circles, k) < threshold) {
      return k;
    }
  }
  return circles.length;
}

function clearAtForShape(id: ShapeId): number {
  const prepared = prepareShape(PRESET_SHAPES[id], SAMPLE_COUNT);
  return findClearAt(prepared, dft(prepared), CLEAR_THRESHOLD);
}

/**
 * Smallest circle count k whose gap is under CLEAR_THRESHOLD, for each preset shape (D-025).
 * The answer to a guess comes from here, never from a typed number.
 */
export const CLEAR_AT: Readonly<Record<ShapeId, number>> = {
  pi: clearAtForShape('pi'),
  star: clearAtForShape('star'),
  heart: clearAtForShape('heart'),
};

/**
 * Three range choices for the prediction prompt, the same for every shape (D-017, D-025).
 * Set so that each shape's `CLEAR_AT` falls in exactly one range.
 */
export const GUESS_RANGES: readonly [GuessRange, GuessRange, GuessRange] = [
  { label: '1–8', min: 1, max: 8 },
  { label: '9–25', min: 9, max: 25 },
  { label: '26–256', min: 26, max: 256 },
];

export function isGuessInRange(range: GuessRange, circleCount: number): boolean {
  return circleCount >= range.min && circleCount <= range.max;
}

const BASE64URL_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const BASE64URL_DECODE = (() => {
  const table = new Int16Array(128);
  table.fill(-1);
  for (let i = 0; i < BASE64URL_ALPHABET.length; i += 1) {
    table[BASE64URL_ALPHABET.charCodeAt(i)] = i;
  }
  return table;
})();

function encodeBase64Url(bytes: Uint8Array): string {
  let out = '';
  const len = bytes.length;
  let i = 0;

  while (i + 2 < len) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out +=
      BASE64URL_ALPHABET[b0 >> 2] +
      BASE64URL_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)] +
      BASE64URL_ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)] +
      BASE64URL_ALPHABET[b2 & 0x3f];
    i += 3;
  }

  const remaining = len - i;
  if (remaining === 1) {
    const b0 = bytes[i];
    out +=
      BASE64URL_ALPHABET[b0 >> 2] + BASE64URL_ALPHABET[(b0 & 0x03) << 4];
  } else if (remaining === 2) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    out +=
      BASE64URL_ALPHABET[b0 >> 2] +
      BASE64URL_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)] +
      BASE64URL_ALPHABET[(b1 & 0x0f) << 2];
  }

  return out;
}

function decodeBase64Url(encoded: string): Uint8Array | null {
  const len = encoded.length;
  const rem = len % 4;
  if (len === 0 || rem === 1) {
    return null;
  }

  const byteLen = Math.floor((len * 3) / 4);
  const bytes = new Uint8Array(byteLen);
  let outIndex = 0;

  const fullGroups = len - rem;
  for (let i = 0; i < fullGroups; i += 4) {
    const c0 = encoded.charCodeAt(i);
    const c1 = encoded.charCodeAt(i + 1);
    const c2 = encoded.charCodeAt(i + 2);
    const c3 = encoded.charCodeAt(i + 3);
    if (c0 >= 128 || c1 >= 128 || c2 >= 128 || c3 >= 128) {
      return null;
    }
    const v0 = BASE64URL_DECODE[c0];
    const v1 = BASE64URL_DECODE[c1];
    const v2 = BASE64URL_DECODE[c2];
    const v3 = BASE64URL_DECODE[c3];
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) {
      return null;
    }

    bytes[outIndex] = (v0 << 2) | (v1 >> 4);
    bytes[outIndex + 1] = ((v1 & 0x0f) << 4) | (v2 >> 2);
    bytes[outIndex + 2] = ((v2 & 0x03) << 6) | v3;
    outIndex += 3;
  }

  if (rem === 2) {
    const c0 = encoded.charCodeAt(fullGroups);
    const c1 = encoded.charCodeAt(fullGroups + 1);
    if (c0 >= 128 || c1 >= 128) {
      return null;
    }
    const v0 = BASE64URL_DECODE[c0];
    const v1 = BASE64URL_DECODE[c1];
    if (v0 < 0 || v1 < 0 || (v1 & 0x0f) !== 0) {
      return null;
    }
    bytes[outIndex] = (v0 << 2) | (v1 >> 4);
  } else if (rem === 3) {
    const c0 = encoded.charCodeAt(fullGroups);
    const c1 = encoded.charCodeAt(fullGroups + 1);
    const c2 = encoded.charCodeAt(fullGroups + 2);
    if (c0 >= 128 || c1 >= 128 || c2 >= 128) {
      return null;
    }
    const v0 = BASE64URL_DECODE[c0];
    const v1 = BASE64URL_DECODE[c1];
    const v2 = BASE64URL_DECODE[c2];
    if (v0 < 0 || v1 < 0 || v2 < 0 || (v2 & 0x03) !== 0) {
      return null;
    }
    bytes[outIndex] = (v0 << 2) | (v1 >> 4);
    bytes[outIndex + 1] = ((v1 & 0x0f) << 4) | (v2 >> 2);
  }

  return bytes;
}

function quantizeCoord(value: number): number {
  const clamped = Math.max(-1, Math.min(1, value));
  return Math.round(((clamped + 1) / 2) * 255);
}

function dequantizeCoord(byte: number): number {
  return (byte / 255) * 2 - 1;
}

/**
 * Encodes a shape into `v1.<state>`: 128 points with x and y each quantised to
 * one of 256 steps (1 byte each), packed as base64url (~345 characters).
 */
export function encodeShareState(points: readonly Point[]): string {
  const prepared = prepareShape(points, SHARE_POINT_COUNT);
  const bytes = new Uint8Array(SHARE_POINT_COUNT * 2);

  for (let i = 0; i < prepared.length; i += 1) {
    bytes[i * 2] = quantizeCoord(prepared[i].x);
    bytes[i * 2 + 1] = quantizeCoord(prepared[i].y);
  }

  return `${SHARE_VERSION}.${encodeBase64Url(bytes)}`;
}

/**
 * Decodes the text after `#fourier=` into 256 resampled points, or returns
 * `null` ("use the default view") if the link is oversized, malformed, uses an
 * unknown version, or has a point count outside 16..128. Never throws.
 */
export function decodeShareState(raw: string): Point[] | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_SHARE_LENGTH) {
    return null;
  }

  const prefix = `${SHARE_VERSION}.`;
  if (!raw.startsWith(prefix)) {
    return null;
  }

  const payload = raw.slice(prefix.length);
  const bytes = decodeBase64Url(payload);
  if (bytes === null || bytes.length % 2 !== 0) {
    return null;
  }

  const pointCount = bytes.length / 2;
  if (pointCount < MIN_SHARE_POINTS || pointCount > MAX_SHARE_POINTS) {
    return null;
  }

  const decoded: Point[] = [];
  for (let i = 0; i < pointCount; i += 1) {
    decoded.push({
      x: dequantizeCoord(bytes[i * 2]),
      y: dequantizeCoord(bytes[i * 2 + 1]),
    });
  }

  return resample(decoded, SAMPLE_COUNT);
}

export function getPresetShape(id: ShapeId): readonly Point[] {
  return PRESET_SHAPES[id];
}
