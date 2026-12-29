import { describe, expect, it } from 'vitest';
import {
  CLEAR_THRESHOLD,
  GUESS_RANGES,
  HEART_POINTS,
  MAX_SHARE_LENGTH,
  MAX_SHARE_POINTS,
  MIN_DRAWING_POINTS,
  MIN_DRAWING_STAGE_FRACTION,
  MIN_SHARE_POINTS,
  PI_POINTS,
  PRESET_SHAPES,
  SAMPLE_COUNT,
  SHARE_POINT_COUNT,
  STAR_POINTS,
  centerAndScale,
  CLEAR_AT,
  decodeShareState,
  dft,
  encodeShareState,
  evaluateEpicycles,
  evaluateTip,
  findClearAt,
  getPresetShape,
  isDrawingAccepted,
  isGuessInRange,
  measureGap,
  prepareShape,
  resample,
  shapeBounds,
} from './math';
import type { Point } from './math';

function makeCirclePoints(count: number, radius: number, cx = 0, cy = 0): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * 2 * Math.PI;
    return { x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) };
  });
}

function makeSquarePoints(halfSize: number, cx = 0, cy = 0): Point[] {
  return [
    { x: cx - halfSize, y: cy - halfSize },
    { x: cx + halfSize, y: cy - halfSize },
    { x: cx + halfSize, y: cy + halfSize },
    { x: cx - halfSize, y: cy + halfSize },
  ];
}

function encodeRawBytesAsV1(bytes: Uint8Array): string {
  const alphabet =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let out = '';
  let i = 0;
  while (i + 2 < bytes.length) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out +=
      alphabet[b0 >> 2] +
      alphabet[((b0 & 0x03) << 4) | (b1 >> 4)] +
      alphabet[((b1 & 0x0f) << 2) | (b2 >> 6)] +
      alphabet[b2 & 0x3f];
    i += 3;
  }
  const rem = bytes.length - i;
  if (rem === 1) {
    const b0 = bytes[i];
    out += alphabet[b0 >> 2] + alphabet[(b0 & 0x03) << 4];
  } else if (rem === 2) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    out +=
      alphabet[b0 >> 2] +
      alphabet[((b0 & 0x03) << 4) | (b1 >> 4)] +
      alphabet[(b1 & 0x0f) << 2];
  }
  return `v1.${out}`;
}

function distancePointToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return Math.hypot(p.x - a.x, p.y - a.y);
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function distancePointToClosedPolyline(p: Point, poly: readonly Point[]): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i += 1) {
    const d = distancePointToSegment(p, poly[i], poly[(i + 1) % poly.length]);
    if (d < best) {
      best = d;
    }
  }
  return best;
}

describe('Preset shapes', () => {
  it('provides non-empty finite point lists for pi, star, and heart', () => {
    expect(PI_POINTS.length).toBeGreaterThan(10);
    expect(STAR_POINTS.length).toBe(10);
    expect(HEART_POINTS.length).toBe(200);

    for (const id of ['pi', 'star', 'heart'] as const) {
      const pts = getPresetShape(id);
      expect(pts).toBe(PRESET_SHAPES[id]);
      for (const p of pts) {
        expect(Number.isFinite(p.x)).toBe(true);
        expect(Number.isFinite(p.y)).toBe(true);
      }
    }
  });

  it('uses y-upward math coordinates for presets and preserves orientation through share links', () => {
    // Star: single highest point at the top (largest y at x close to 0)
    const starByYDesc = [...STAR_POINTS].sort((a, b) => b.y - a.y);
    expect(starByYDesc[0].y).toBeGreaterThan(starByYDesc[1].y);
    expect(starByYDesc[0].x).toBeCloseTo(0, 12);

    // Heart: lowest point at the bottom tip (smallest y at x close to 0)
    const heartByYAsc = [...HEART_POINTS].sort((a, b) => a.y - b.y);
    expect(heartByYAsc[0].x).toBeCloseTo(0, 12);
    expect(heartByYAsc[0].y).toBeLessThan(0);

    // Pi: horizontal bar is above its two legs
    const piLeftmost = PI_POINTS.reduce((a, b) => (b.x < a.x ? b : a));
    const piRightmost = PI_POINTS.reduce((a, b) => (b.x > a.x ? b : a));
    const piCenterBridge = PI_POINTS.filter((p) => Math.abs(p.x) <= 0.3);
    const piLowestY = Math.min(...PI_POINTS.map((p) => p.y));
    const piBottomLegs = PI_POINTS.filter((p) => p.y < 0);

    expect(piCenterBridge.length).toBeGreaterThan(0);
    expect(piLeftmost.y).toBeGreaterThan(0);
    expect(piRightmost.y).toBeGreaterThan(0);
    for (const p of piCenterBridge) {
      expect(p.y).toBeGreaterThan(0);
    }
    expect(piLowestY).toBeLessThan(0);
    expect(piBottomLegs.every((p) => Math.abs(p.x) > 0.3)).toBe(true);

    // Share links keep the same y-upward orientation
    const decodedStar = decodeShareState(encodeShareState(STAR_POINTS));
    expect(decodedStar).not.toBeNull();
    const decodedStarHighest = decodedStar!.reduce((a, b) => (b.y > a.y ? b : a));
    expect(decodedStarHighest.y).toBeGreaterThan(0.9);
    expect(Math.abs(decodedStarHighest.x)).toBeLessThan(0.05);

    const decodedHeart = decodeShareState(encodeShareState(HEART_POINTS));
    expect(decodedHeart).not.toBeNull();
    const decodedHeartLowest = decodedHeart!.reduce((a, b) => (b.y < a.y ? b : a));
    expect(decodedHeartLowest.y).toBeLessThan(-0.9);
    expect(Math.abs(decodedHeartLowest.x)).toBeLessThan(0.05);
  });
});

describe('centerAndScale, resample, and prepareShape', () => {
  it('centres around the origin and scales the larger dimension to [-1, 1]', () => {
    const raw: Point[] = [
      { x: 10, y: 20 },
      { x: 30, y: 20 },
      { x: 30, y: 30 },
      { x: 10, y: 30 },
    ];
    const norm = centerAndScale(raw);
    const bounds = shapeBounds(norm);

    expect((bounds.minX + bounds.maxX) / 2).toBeCloseTo(0, 12);
    expect((bounds.minY + bounds.maxY) / 2).toBeCloseTo(0, 12);
    expect(bounds.size).toBeCloseTo(2, 12);
    expect(bounds.minX).toBeCloseTo(-1, 12);
    expect(bounds.maxX).toBeCloseTo(1, 12);
    expect(bounds.minY).toBeCloseTo(-0.5, 12);
    expect(bounds.maxY).toBeCloseTo(0.5, 12);
  });

  it('handles empty and degenerate inputs in centerAndScale', () => {
    expect(centerAndScale([])).toEqual([]);
    expect(centerAndScale([{ x: 5, y: -3 }, { x: 5, y: -3 }])).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ]);
  });

  it('resamples a closed square to 256 equally spaced points along its perimeter', () => {
    const square = makeSquarePoints(1);
    const resampled = resample(square, SAMPLE_COUNT);

    expect(resampled).toHaveLength(SAMPLE_COUNT);
    const expectedStep = 8 / SAMPLE_COUNT;
    for (let i = 0; i < resampled.length; i += 1) {
      const a = resampled[i];
      const b = resampled[(i + 1) % resampled.length];
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(expectedStep, 9);
    }
  });

  it('handles empty, zero count, and zero-perimeter inputs in resample', () => {
    expect(resample([], 256)).toEqual([]);
    expect(resample(makeSquarePoints(1), 0)).toEqual([]);
    const collapsed = resample([{ x: 2, y: 3 }, { x: 2, y: 3 }], 4);
    expect(collapsed).toEqual([
      { x: 2, y: 3 },
      { x: 2, y: 3 },
      { x: 2, y: 3 },
      { x: 2, y: 3 },
    ]);
  });

  it('prepares every preset shape to 256 centred, scaled points', () => {
    for (const id of ['pi', 'star', 'heart'] as const) {
      const prepared = prepareShape(PRESET_SHAPES[id]);
      expect(prepared).toHaveLength(SAMPLE_COUNT);
      const bounds = shapeBounds(prepared);
      expect((bounds.minX + bounds.maxX) / 2).toBeCloseTo(0, 12);
      expect((bounds.minY + bounds.maxY) / 2).toBeCloseTo(0, 12);
      expect(bounds.size).toBeCloseTo(2, 12);
    }
  });
});

describe('dft and evaluateEpicycles', () => {
  it('sorts 256 circles largest amplitude first and rebuilds every point within 1e-9', () => {
    for (const id of ['pi', 'star', 'heart'] as const) {
      const points = prepareShape(PRESET_SHAPES[id]);
      const circles = dft(points);

      expect(circles).toHaveLength(SAMPLE_COUNT);
      for (let i = 1; i < circles.length; i += 1) {
        expect(circles[i - 1].amp).toBeGreaterThanOrEqual(circles[i].amp);
      }

      for (let n = 0; n < points.length; n += 1) {
        const tip = evaluateTip(circles, circles.length, n / points.length);
        const error = Math.hypot(tip.x - points[n].x, tip.y - points[n].y);
        expect(error).toBeLessThan(1e-9);
      }
    }
  });

  it('returns the first k circle centres and tip at any time in the loop', () => {
    const points = prepareShape(PRESET_SHAPES.star);
    const circles = dft(points);
    const k = 12;
    const t = 0.37;

    const state = evaluateEpicycles(circles, k, t);
    expect(state.centers).toHaveLength(k);
    expect(state.centers[0]).toEqual({ x: 0, y: 0 });

    for (let i = 0; i < k; i += 1) {
      const c = circles[i];
      const angle = 2 * Math.PI * c.freq * t + c.phase;
      const expectedNext = {
        x: state.centers[i].x + c.amp * Math.cos(angle),
        y: state.centers[i].y + c.amp * Math.sin(angle),
      };
      const actualNext = i + 1 < k ? state.centers[i + 1] : state.tip;
      expect(actualNext.x).toBeCloseTo(expectedNext.x, 12);
      expect(actualNext.y).toBeCloseTo(expectedNext.y, 12);
    }

    const tipOnly = evaluateTip(circles, k, t);
    expect(tipOnly.x).toBeCloseTo(state.tip.x, 12);
    expect(tipOnly.y).toBeCloseTo(state.tip.y, 12);
  });
});

describe('isDrawingAccepted', () => {
  it('refuses fewer than 20 sampled points', () => {
    const stageSize = 400;
    const nineteenPoints = makeCirclePoints(MIN_DRAWING_POINTS - 1, 100);
    expect(isDrawingAccepted(nineteenPoints, stageSize)).toBe(false);

    const twentyPoints = makeCirclePoints(MIN_DRAWING_POINTS, 100);
    expect(isDrawingAccepted(twentyPoints, stageSize)).toBe(true);
  });

  it('refuses drawings smaller than 10% of the stage and accepts at 10% or larger', () => {
    const stageSize = 500;
    const minSize = stageSize * MIN_DRAWING_STAGE_FRACTION; // 50

    const tooSmall = makeCirclePoints(40, (minSize - 1) / 2);
    expect(isDrawingAccepted(tooSmall, stageSize)).toBe(false);

    const exactBoundary = makeCirclePoints(40, minSize / 2);
    expect(isDrawingAccepted(exactBoundary, stageSize)).toBe(true);

    const largeEnough = makeCirclePoints(40, minSize);
    expect(isDrawingAccepted(largeEnough, stageSize)).toBe(true);
  });

  // These two pin the limits with plain numbers, so changing a constant in math.ts fails them.
  it('refuses 19 points and accepts 20 (limit written as plain numbers)', () => {
    const line = (count: number): Point[] =>
      Array.from({ length: count }, (_, i) => ({ x: (i / (count - 1)) * 500, y: 0 }));
    expect(isDrawingAccepted(line(19), 1000)).toBe(false);
    expect(isDrawingAccepted(line(20), 1000)).toBe(true);
  });

  it('refuses just under 10% of the stage and accepts exactly 10% (plain numbers)', () => {
    const across = (size: number): Point[] =>
      Array.from({ length: 30 }, (_, i) => ({ x: (i / 29) * size, y: 0 }));
    expect(isDrawingAccepted(across(99.9), 1000)).toBe(false);
    expect(isDrawingAccepted(across(100), 1000)).toBe(true);
    // The larger side counts, so a tall thin drawing is measured by its height.
    const tall = across(100).map((p) => ({ x: 0, y: p.x }));
    expect(isDrawingAccepted(tall, 1000)).toBe(true);
  });

  it('refuses invalid stage sizes', () => {
    const pts = makeCirclePoints(30, 50);
    expect(isDrawingAccepted(pts, 0)).toBe(false);
    expect(isDrawingAccepted(pts, -100)).toBe(false);
    expect(isDrawingAccepted(pts, Number.NaN)).toBe(false);
    expect(isDrawingAccepted(pts, Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe('measureGap, CLEAR_THRESHOLD, clearAt, and GUESS_RANGES', () => {
  it('measures ~0 gap with all 256 circles and larger gap with fewer circles', () => {
    const piPoints = prepareShape(PRESET_SHAPES.pi);
    const piCircles = dft(piPoints);

    const gap1 = measureGap(piPoints, piCircles, 1);
    const gap10 = measureGap(piPoints, piCircles, 10);
    const gap256 = measureGap(piPoints, piCircles, SAMPLE_COUNT);

    expect(gap1).toBeGreaterThan(gap10);
    expect(gap10).toBeGreaterThan(gap256);
    expect(gap256).toBeLessThan(1e-9);
  });

  it('pins each shape\'s clear point from the math and puts it in exactly one range (criteria 16, 17)', () => {
    expect(CLEAR_THRESHOLD).toBe(0.025);
    const expected = { pi: 14, star: 4, heart: 7 } as const;
    const expectedRange = { pi: '9–25', star: '1–8', heart: '1–8' } as const;

    for (const id of ['pi', 'star', 'heart'] as const) {
      const points = prepareShape(PRESET_SHAPES[id]);
      const circles = dft(points);
      const clear = CLEAR_AT[id];
      // The answer is worked out, not typed in: it is the first k under the threshold.
      expect(clear).toBe(findClearAt(points, circles, CLEAR_THRESHOLD));
      expect(measureGap(points, circles, clear)).toBeLessThan(CLEAR_THRESHOLD);
      expect(measureGap(points, circles, clear - 1)).toBeGreaterThanOrEqual(CLEAR_THRESHOLD);
      expect(clear).toBe(expected[id]);

      const matching = GUESS_RANGES.filter((range) => isGuessInRange(range, clear));
      expect(matching).toHaveLength(1);
      expect(matching[0].label).toBe(expectedRange[id]);
    }
    // A swapped shape would show here: the three answers are all different.
    expect(new Set(Object.values(CLEAR_AT)).size).toBe(3);

    expect(GUESS_RANGES).toHaveLength(3);
    expect(GUESS_RANGES[0].min).toBe(1);
    expect(GUESS_RANGES[2].max).toBe(SAMPLE_COUNT);
    for (let i = 1; i < GUESS_RANGES.length; i += 1) {
      expect(GUESS_RANGES[i].min).toBe(GUESS_RANGES[i - 1].max + 1);
    }
    for (const range of GUESS_RANGES) {
      expect(range.label.length).toBeGreaterThan(0);
    }
  });

  it('returns 0 gap for empty or zero-size targets and handles evaluateEpicycles bounds', () => {
    expect(measureGap([], [], 1)).toBe(0);
    const collapsed = [{ x: 1, y: 1 }, { x: 1, y: 1 }];
    expect(measureGap(collapsed, dft(collapsed), 1)).toBe(0);

    const circles = dft(prepareShape(PRESET_SHAPES.star));
    expect(evaluateEpicycles(circles, 0, 0.25)).toEqual({
      centers: [],
      tip: { x: 0, y: 0 },
    });
    expect(evaluateEpicycles(circles, 999, 0.25).centers).toHaveLength(circles.length);
  });
});

describe('encodeShareState and decodeShareState', () => {
  it('pins the link limits with plain numbers (15 refused, 16 accepted, 128 accepted, 129 refused)', () => {
    expect(decodeShareState(encodeRawBytesAsV1(new Uint8Array(15 * 2)))).toBeNull();
    expect(decodeShareState(encodeRawBytesAsV1(new Uint8Array(16 * 2)))).toHaveLength(256);
    expect(decodeShareState(encodeRawBytesAsV1(new Uint8Array(128 * 2)))).toHaveLength(256);
    expect(decodeShareState(encodeRawBytesAsV1(new Uint8Array(129 * 2)))).toBeNull();
    // 2,001 characters: refused for length alone, whatever the payload is.
    expect(decodeShareState(`v1.${'A'.repeat(1998)}`)).toBeNull();
  });

  it('decodes the same points, in the same order, as the rounded 128 points resampled to 256', () => {
    for (const shape of [
      PRESET_SHAPES.pi,
      PRESET_SHAPES.star,
      PRESET_SHAPES.heart,
      makeSquarePoints(1),
    ]) {
      const rounded128 = prepareShape(shape, SHARE_POINT_COUNT).map((p) => ({
        x: (Math.round(((p.x + 1) / 2) * 255) / 255) * 2 - 1,
        y: (Math.round(((p.y + 1) / 2) * 255) / 255) * 2 - 1,
      }));
      const expected = resample(rounded128, 256);
      const decoded = decodeShareState(encodeShareState(shape));
      expect(decoded).toHaveLength(256);
      decoded!.forEach((pt, i) => {
        expect(pt.x).toBeCloseTo(expected[i].x, 12);
        expect(pt.y).toBeCloseTo(expected[i].y, 12);
      });
    }
  });

  it('writes v1.<base64url> of ~345 characters for 128 quantised points', () => {
    const encoded = encodeShareState(PRESET_SHAPES.pi);
    expect(encoded.startsWith('v1.')).toBe(true);
    const payload = encoded.slice(3);
    expect(payload).toMatch(/^[A-Za-z0-9_-]+$/);
    // 128 points * 2 bytes = 256 bytes -> ceil(256 * 4 / 3) = 342 base64url chars
    expect(payload.length).toBe(342);
    expect(encoded.length).toBe(345);
  });

  it('round-trips a shape to the same rounded points resampled to 256', () => {
    // A centred unit square has exact byte values 0 and 255 on its corners,
    // and its 128 resampled points have equal step lengths along each side.
    const square = makeSquarePoints(1);
    const encoded = encodeShareState(square);
    const decoded = decodeShareState(encoded);

    expect(decoded).not.toBeNull();
    expect(decoded).toHaveLength(SAMPLE_COUNT);

    // Compute the exact 128 rounded points that encodeShareState packed
    const prepared128 = prepareShape(square, SHARE_POINT_COUNT);
    const expectedRounded128 = prepared128.map((p) => ({
      x: (Math.round(((p.x + 1) / 2) * 255) / 255) * 2 - 1,
      y: (Math.round(((p.y + 1) / 2) * 255) / 255) * 2 - 1,
    }));

    for (const pt of decoded!) {
      expect(distancePointToClosedPolyline(pt, expectedRounded128)).toBeLessThan(1e-12);
    }

    // Check preset shapes round-trip onto their rounded 128-point polylines
    for (const id of ['pi', 'star', 'heart'] as const) {
      const raw = PRESET_SHAPES[id];
      const str = encodeShareState(raw);
      const out = decodeShareState(str);
      expect(out).not.toBeNull();
      expect(out).toHaveLength(SAMPLE_COUNT);

      const prep128 = prepareShape(raw, SHARE_POINT_COUNT);
      const rounded128 = prep128.map((p) => ({
        x: (Math.round(((p.x + 1) / 2) * 255) / 255) * 2 - 1,
        y: (Math.round(((p.y + 1) / 2) * 255) / 255) * 2 - 1,
      }));

      for (const pt of out!) {
        expect(distancePointToClosedPolyline(pt, rounded128)).toBeLessThan(1e-12);
      }
    }
  });

  it('accepts boundary point counts of 16 and 128 points', () => {
    const minBytes = new Uint8Array(MIN_SHARE_POINTS * 2);
    for (let i = 0; i < MIN_SHARE_POINTS; i += 1) {
      const a = (i / MIN_SHARE_POINTS) * 2 * Math.PI;
      minBytes[i * 2] = Math.round(((Math.cos(a) + 1) / 2) * 255);
      minBytes[i * 2 + 1] = Math.round(((Math.sin(a) + 1) / 2) * 255);
    }
    const decodedMin = decodeShareState(encodeRawBytesAsV1(minBytes));
    expect(decodedMin).not.toBeNull();
    expect(decodedMin).toHaveLength(SAMPLE_COUNT);

    const maxBytes = new Uint8Array(MAX_SHARE_POINTS * 2);
    const decodedMax = decodeShareState(encodeRawBytesAsV1(maxBytes));
    expect(decodedMax).not.toBeNull();
    expect(decodedMax).toHaveLength(SAMPLE_COUNT);
  });

  it('returns null without throwing for links longer than 2,000 characters', () => {
    const oversized = `v1.${'A'.repeat(MAX_SHARE_LENGTH)}`;
    expect(oversized.length).toBeGreaterThan(MAX_SHARE_LENGTH);
    expect(() => decodeShareState(oversized)).not.toThrow();
    expect(decodeShareState(oversized)).toBeNull();
  });

  it('returns null for decoded point counts outside 16 to 128 or odd byte counts', () => {
    const tooFew = encodeRawBytesAsV1(new Uint8Array((MIN_SHARE_POINTS - 1) * 2));
    expect(decodeShareState(tooFew)).toBeNull();

    const tooMany = encodeRawBytesAsV1(new Uint8Array((MAX_SHARE_POINTS + 1) * 2));
    expect(decodeShareState(tooMany)).toBeNull();

    const oddBytes = encodeRawBytesAsV1(new Uint8Array(MIN_SHARE_POINTS * 2 + 1));
    expect(decodeShareState(oddBytes)).toBeNull();
  });

  it('returns null for invalid base64url payloads', () => {
    const valid = encodeShareState(PRESET_SHAPES.pi);
    expect(decodeShareState(`${valid}=`)).toBeNull(); // padding not allowed
    expect(decodeShareState('v1.+++++')).toBeNull(); // '+' not base64url
    expect(decodeShareState('v1./////')).toBeNull(); // '/' not base64url
    expect(decodeShareState('v1.abc!def')).toBeNull(); // invalid char
    expect(decodeShareState('v1.A')).toBeNull(); // length % 4 === 1
    expect(decodeShareState('v1.')).toBeNull(); // empty payload
    expect(decodeShareState('v1.AB')).toBeNull(); // non-zero trailing bits (rem 2)
    expect(decodeShareState('v1.AAB')).toBeNull(); // non-zero trailing bits (rem 3)
    expect(decodeShareState('v1.ππππ')).toBeNull(); // non-ASCII characters
  });

  it('returns null for unknown or missing versions', () => {
    const payload = encodeShareState(PRESET_SHAPES.pi).slice(3);
    expect(decodeShareState(`v2.${payload}`)).toBeNull();
    expect(decodeShareState(`v0.${payload}`)).toBeNull();
    expect(decodeShareState(payload)).toBeNull();
    expect(decodeShareState('')).toBeNull();
  });
});
