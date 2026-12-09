export type LensKind = 'converging' | 'diverging';

export interface OpticsResult {
  focalLength: number; // signed: + converging, - diverging
  objectDistance: number;
  objectHeight: number;
  imageDistance: number | null; // null when object is at focal point
  imageHeight: number | null;
  magnification: number | null;
  isReal: boolean;
  isUpright: boolean;
  summary: string;
}

export function solveThinLens(
  kind: LensKind,
  focalMagnitude: number,
  objectDistance: number,
  objectHeight: number
): OpticsResult {
  const f = kind === 'converging' ? Math.abs(focalMagnitude) : -Math.abs(focalMagnitude);
  const dO = Math.max(0.5, objectDistance);
  const denom = dO - f;

  if (Math.abs(denom) < 1e-4) {
    return {
      focalLength: f,
      objectDistance: dO,
      objectHeight,
      imageDistance: null,
      imageHeight: null,
      magnification: null,
      isReal: false,
      isUpright: true,
      summary: 'Object at focal point — rays emerge parallel (image at ∞)',
    };
  }

  const dI = (f * dO) / denom;
  const M = -dI / dO;
  const hI = M * objectHeight;
  const isReal = dI > 0;
  const isUpright = M > 0;
  const sizeWord = Math.abs(M) > 1.05 ? 'magnified' : Math.abs(M) < 0.95 ? 'reduced' : 'same-size';
  const summary = `${isReal ? 'Real' : 'Virtual'}, ${isUpright ? 'upright' : 'inverted'}, ${sizeWord} (|M| = ${Math.abs(M).toFixed(2)}×)`;

  return {
    focalLength: f,
    objectDistance: dO,
    objectHeight,
    imageDistance: dI,
    imageHeight: hI,
    magnification: M,
    isReal,
    isUpright,
    summary,
  };
}
