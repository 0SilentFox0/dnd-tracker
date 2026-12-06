export const formulaText = (
    v: number | { formula: string } | { cast: string }
): string | number =>
    typeof v === 'number' ? v : 'formula' in v ? v.formula : v.cast;
