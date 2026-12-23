export type Letter = "C" | "O" | "L" | "U" | "R" | "S" | "2" | "7";

/**
 * Monoline letterforms on a 100 x 100 grid. They are stretched to any width with
 * a non-scaling stroke, so a letter can get wider without getting heavier.
 */
export const LETTER_PATHS: Record<Letter, string> = {
  C: "M100 27C100 9 80 0 50 0C19 0 0 19 0 50C0 81 19 100 50 100C80 100 100 91 100 73",
  O: "M50 0C81 0 100 19 100 50C100 81 81 100 50 100C19 100 0 81 0 50C0 19 19 0 50 0Z",
  L: "M0 0V100H100",
  U: "M0 0V52C0 82 19 100 50 100C81 100 100 82 100 52V0",
  R: "M0 100V0H54C84 0 100 9 100 27C100 45 84 54 54 54H0M54 54C86 54 100 64 100 84V100",
  S: "M100 25C100 8 80 0 50 0C19 0 0 8 0 26C0 43 17 47 50 50C83 53 100 57 100 74C100 92 81 100 50 100C20 100 0 92 0 75",
  "2": "M0 25C0 8 20 0 50 0C81 0 100 9 100 28C100 60 0 60 0 100H100",
  "7": "M0 0H100V10C100 42 42 52 42 100",
};

export const WORD: Letter[] = ["C", "O", "L", "O", "U", "R", "S"];
