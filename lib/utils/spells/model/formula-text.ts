export const formulaText = (v: number | { formula: string }): string | number =>
    typeof v === 'number' ? v : v.formula;
