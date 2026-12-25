/**
 * A 2D point in math coordinates: x increases to the right and y increases upward.
 * The engine flips y when drawing to the canvas and converts pointer positions
 * back before they reach these functions. Share links store y upward too.
 */
export interface Point {
  readonly x: number;
  readonly y: number;
}

export type ShapeId = 'pi' | 'star' | 'heart';

function pairToPoint([x, y]: readonly [number, number]): Point {
  return { x, y };
}

const PI_RAW: readonly (readonly [number, number])[] = [
  [-0.95, 0.55],
  [-0.7, 0.68],
  [-0.3, 0.62],
  [0.3, 0.62],
  [0.8, 0.66],
  [0.98, 0.78],
  [0.8, 0.66],
  [0.42, 0.62],
  [0.42, 0.1],
  [0.46, -0.4],
  [0.58, -0.7],
  [0.75, -0.74],
  [0.85, -0.62],
  [0.75, -0.74],
  [0.58, -0.7],
  [0.46, -0.4],
  [0.42, 0.1],
  [0.42, 0.62],
  [-0.3, 0.62],
  [-0.32, 0.2],
  [-0.42, -0.3],
  [-0.6, -0.68],
  [-0.72, -0.74],
  [-0.6, -0.68],
  [-0.42, -0.3],
  [-0.32, 0.2],
  [-0.3, 0.62],
  [-0.7, 0.68],
];

function buildStarPoints(): readonly Point[] {
  const points: Point[] = [];
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 1 ? 0.42 : 1;
    const t = Math.PI / 2 + (i * Math.PI) / 5;
    points.push({ x: r * Math.cos(t), y: r * Math.sin(t) });
  }
  return points;
}

function buildHeartPoints(): readonly Point[] {
  const count = 200;
  const points: Point[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = (i / count) * 2 * Math.PI;
    const sinT = Math.sin(t);
    const x = 16 * sinT * sinT * sinT;
    const y =
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t);
    points.push({ x, y });
  }
  return points;
}

export const PI_POINTS: readonly Point[] = PI_RAW.map(pairToPoint);
export const STAR_POINTS: readonly Point[] = buildStarPoints();
export const HEART_POINTS: readonly Point[] = buildHeartPoints();

export const PRESET_SHAPES: Readonly<Record<ShapeId, readonly Point[]>> = {
  pi: PI_POINTS,
  star: STAR_POINTS,
  heart: HEART_POINTS,
};
