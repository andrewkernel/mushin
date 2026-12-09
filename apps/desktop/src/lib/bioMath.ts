/**
 * Pure, zero-eval Molecular Biology & Bioinformatics engine for Mushin.
 * Computes DNA reverse complement, mRNA transcription, 64-codon translation,
 * GC content, and melting temperature (Tm).
 */

const COMPLEMENT_MAP: Record<string, string> = {
  A: 'T',
  T: 'A',
  C: 'G',
  G: 'C',
};

const CODON_TABLE: Record<string, { aa1: string; aa3: string }> = {
  UUU: { aa1: 'F', aa3: 'Phe' }, UUC: { aa1: 'F', aa3: 'Phe' },
  UUA: { aa1: 'L', aa3: 'Leu' }, UUG: { aa1: 'L', aa3: 'Leu' },
  CUU: { aa1: 'L', aa3: 'Leu' }, CUC: { aa1: 'L', aa3: 'Leu' },
  CUA: { aa1: 'L', aa3: 'Leu' }, CUG: { aa1: 'L', aa3: 'Leu' },
  AUU: { aa1: 'I', aa3: 'Ile' }, AUC: { aa1: 'I', aa3: 'Ile' },
  AUA: { aa1: 'I', aa3: 'Ile' }, AUG: { aa1: 'M', aa3: 'Met' },
  GUU: { aa1: 'V', aa3: 'Val' }, GUC: { aa1: 'V', aa3: 'Val' },
  GUA: { aa1: 'V', aa3: 'Val' }, GUG: { aa1: 'V', aa3: 'Val' },
  UCU: { aa1: 'S', aa3: 'Ser' }, UCC: { aa1: 'S', aa3: 'Ser' },
  UCA: { aa1: 'S', aa3: 'Ser' }, UCG: { aa1: 'S', aa3: 'Ser' },
  CCU: { aa1: 'P', aa3: 'Pro' }, CCC: { aa1: 'P', aa3: 'Pro' },
  CCA: { aa1: 'P', aa3: 'Pro' }, CCG: { aa1: 'P', aa3: 'Pro' },
  ACU: { aa1: 'T', aa3: 'Thr' }, ACC: { aa1: 'T', aa3: 'Thr' },
  ACA: { aa1: 'T', aa3: 'Thr' }, ACG: { aa1: 'T', aa3: 'Thr' },
  GCU: { aa1: 'A', aa3: 'Ala' }, GCC: { aa1: 'A', aa3: 'Ala' },
  GCA: { aa1: 'A', aa3: 'Ala' }, GCG: { aa1: 'A', aa3: 'Ala' },
  UAU: { aa1: 'Y', aa3: 'Tyr' }, UAC: { aa1: 'Y', aa3: 'Tyr' },
  UAA: { aa1: '*', aa3: 'STOP' }, UAG: { aa1: '*', aa3: 'STOP' },
  CAU: { aa1: 'H', aa3: 'His' }, CAC: { aa1: 'H', aa3: 'His' },
  CAA: { aa1: 'Q', aa3: 'Gln' }, CAG: { aa1: 'Q', aa3: 'Gln' },
  AAU: { aa1: 'N', aa3: 'Asn' }, AAC: { aa1: 'N', aa3: 'Asn' },
  AAA: { aa1: 'K', aa3: 'Lys' }, AAG: { aa1: 'K', aa3: 'Lys' },
  GAU: { aa1: 'D', aa3: 'Asp' }, GAC: { aa1: 'D', aa3: 'Asp' },
  GAA: { aa1: 'E', aa3: 'Glu' }, GAG: { aa1: 'E', aa3: 'Glu' },
  UGU: { aa1: 'C', aa3: 'Cys' }, UGC: { aa1: 'C', aa3: 'Cys' },
  UGA: { aa1: '*', aa3: 'STOP' }, UGG: { aa1: 'W', aa3: 'Trp' },
  CGU: { aa1: 'R', aa3: 'Arg' }, CGC: { aa1: 'R', aa3: 'Arg' },
  CGA: { aa1: 'R', aa3: 'Arg' }, CGG: { aa1: 'R', aa3: 'Arg' },
  AGU: { aa1: 'S', aa3: 'Ser' }, AGC: { aa1: 'S', aa3: 'Ser' },
  AGA: { aa1: 'R', aa3: 'Arg' }, AGG: { aa1: 'R', aa3: 'Arg' },
  GGU: { aa1: 'G', aa3: 'Gly' }, GGC: { aa1: 'G', aa3: 'Gly' },
  GGA: { aa1: 'G', aa3: 'Gly' }, GGG: { aa1: 'G', aa3: 'Gly' },
};

export interface CodonTranslation {
  codon: string;
  aa1: string;
  aa3: string;
  isStart: boolean;
  isStop: boolean;
}

export interface DnaAnalysis {
  dna: string;
  complement: string;
  reverseComplement: string;
  mrna: string;
  codons: CodonTranslation[];
  protein1: string;
  protein3: string;
  lengthBp: number;
  gcPercent: number;
  meltingTempC: number;
  counts: { A: number; T: number; C: number; G: number };
}

export const DEFAULT_DNA_SEQUENCE = 'ATGGCCATTGTAATGGGCCGCTGAAAGGGTGCCCGATAG';

export function analyzeDnaSequence(raw: string): DnaAnalysis | null {
  const dna = raw
    .toUpperCase()
    .replace(/U/g, 'T')
    .replace(/[^ATCG]/g, '');
  if (dna.length < 3) return null;

  const counts = { A: 0, T: 0, C: 0, G: 0 };
  let complement = '';
  for (const ch of dna) {
    counts[ch as keyof typeof counts] += 1;
    complement += COMPLEMENT_MAP[ch] || ch;
  }
  const reverseComplement = complement.split('').reverse().join('');
  const mrna = dna.replace(/T/g, 'U');

  const codons: CodonTranslation[] = [];
  for (let i = 0; i + 2 < mrna.length; i += 3) {
    const codon = mrna.slice(i, i + 3);
    const entry = CODON_TABLE[codon] || { aa1: '?', aa3: '???' };
    codons.push({
      codon,
      aa1: entry.aa1,
      aa3: entry.aa3,
      isStart: codon === 'AUG',
      isStop: entry.aa1 === '*',
    });
  }

  const protein1 = codons.map((c) => c.aa1).join('');
  const protein3 = codons.map((c) => c.aa3).join('-');
  const gcCount = counts.G + counts.C;
  const gcPercent = (gcCount / dna.length) * 100;

  // Wallace rule for short oligos (< 14 bp), Marmur-Doty approximation for longer sequences
  const meltingTempC =
    dna.length < 14
      ? 2 * (counts.A + counts.T) + 4 * gcCount
      : 64.9 + (41 * (gcCount - 16.4)) / dna.length;

  return {
    dna,
    complement,
    reverseComplement,
    mrna,
    codons,
    protein1,
    protein3,
    lengthBp: dna.length,
    gcPercent,
    meltingTempC,
    counts,
  };
}
