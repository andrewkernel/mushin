/**
 * Pure, zero-eval Computer Science Engines:
 * - SPEC-055 · CPU Cache Simulator (Direct-Mapped / Set-Associative LRU)
 * - SPEC-056 · Sorting Algorithm Step-Counter (Quicksort, Mergesort, Insertion)
 * - SPEC-060 · RSA Keygen & Modular Exponentiation
 */

import { eulerTotient, modInverse } from './stemSolvers';

/* SPEC-055 · CPU Cache Simulator */
export function simulateCpuCache(params: {
  addresses: number[];
  numSets: number;
  ways: number;
  blockSizeBytes: number;
}) {
  const sets = Math.max(1, params.numSets);
  const ways = Math.max(1, params.ways);
  const blockSize = Math.max(1, params.blockSizeBytes);
  const cache: number[][] = Array.from({ length: sets }, () => []);
  let hits = 0;
  let misses = 0;

  for (const addr of params.addresses) {
    const blockAddr = Math.floor(addr / blockSize);
    const setIdx = blockAddr % sets;
    const tag = Math.floor(blockAddr / sets);
    const set = cache[setIdx];
    const hitPos = set.indexOf(tag);
    if (hitPos !== -1) {
      hits++;
      set.splice(hitPos, 1);
      set.push(tag); // MRU
    } else {
      misses++;
      if (set.length >= ways) set.shift(); // Evict LRU
      set.push(tag);
    }
  }
  const total = hits + misses;
  return { hits, misses, hitRate: total > 0 ? hits / total : 0 };
}

/* SPEC-056 · Sorting Complexity Counter */
export function benchmarkSorts(input: number[]) {
  const countInsertion = (arr: number[]) => {
    const a = [...arr];
    let comparisons = 0;
    let swaps = 0;
    for (let i = 1; i < a.length; i++) {
      let j = i;
      while (j > 0) {
        comparisons++;
        if (a[j - 1] > a[j]) {
          [a[j - 1], a[j]] = [a[j], a[j - 1]];
          swaps++;
          j--;
        } else break;
      }
    }
    return { sorted: a, comparisons, swaps };
  };

  const countMerge = (arr: number[]) => {
    let comparisons = 0;
    const sort = (a: number[]): number[] => {
      if (a.length <= 1) return a;
      const mid = Math.floor(a.length / 2);
      const left = sort(a.slice(0, mid));
      const right = sort(a.slice(mid));
      const out: number[] = [];
      let i = 0;
      let j = 0;
      while (i < left.length && j < right.length) {
        comparisons++;
        if (left[i] <= right[j]) out.push(left[i++]);
        else out.push(right[j++]);
      }
      return [...out, ...left.slice(i), ...right.slice(j)];
    };
    return { sorted: sort(arr), comparisons };
  };

  return {
    insertion: countInsertion(input),
    merge: countMerge(input),
  };
}

/* SPEC-060 · RSA Keygen & Modular Exponentiation */
export function modPow(base: number, exp: number, mod: number): number {
  let result = 1;
  let b = ((base % mod) + mod) % mod;
  let e = Math.floor(exp);
  while (e > 0) {
    if (e % 2 === 1) result = (result * b) % mod;
    e = Math.floor(e / 2);
    b = (b * b) % mod;
  }
  return result;
}

export function generateToyRsaKeys(p: number, q: number, e = 17) {
  const n = p * q;
  const phi = (p - 1) * (q - 1);
  const d = modInverse(e, phi);
  if (d === null) return null;
  return {
    n,
    phi,
    e,
    d,
    totientCheck: eulerTotient(n),
    encrypt: (m: number) => modPow(m, e, n),
    decrypt: (c: number) => modPow(c, d, n),
  };
}
