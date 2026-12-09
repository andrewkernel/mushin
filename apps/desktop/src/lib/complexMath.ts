export interface ComplexNum {
  re: number;
  im: number;
}

export interface ComplexAnalysis {
  z1Polar: { r: number; deg: number };
  z2Polar: { r: number; deg: number };
  sum: ComplexNum;
  product: ComplexNum;
  quotient: ComplexNum | null;
}

export function toPolar(z: ComplexNum): { r: number; deg: number } {
  const r = Math.hypot(z.re, z.im);
  const deg = (Math.atan2(z.im, z.re) * 180) / Math.PI;
  return { r, deg };
}

export function formatComplex(z: ComplexNum): string {
  const re = Number(z.re.toFixed(3));
  const im = Number(z.im.toFixed(3));
  return `${re} ${im >= 0 ? '+' : '−'} ${Math.abs(im)}i`;
}

export function analyzeComplexPair(z1: ComplexNum, z2: ComplexNum): ComplexAnalysis {
  const sum: ComplexNum = { re: z1.re + z2.re, im: z1.im + z2.im };
  const product: ComplexNum = {
    re: z1.re * z2.re - z1.im * z2.im,
    im: z1.re * z2.im + z1.im * z2.re,
  };
  const denom = z2.re * z2.re + z2.im * z2.im;
  const quotient: ComplexNum | null =
    denom > 1e-12
      ? {
          re: (z1.re * z2.re + z1.im * z2.im) / denom,
          im: (z1.im * z2.re - z1.re * z2.im) / denom,
        }
      : null;

  return {
    z1Polar: toPolar(z1),
    z2Polar: toPolar(z2),
    sum,
    product,
    quotient,
  };
}
