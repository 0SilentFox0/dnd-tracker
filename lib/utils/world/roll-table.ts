export const parseRollRows = (text: string): string[] =>
    text
        .split('\n')
        .map((r) => r.trim())
        .filter(Boolean);

export const pickRollRow = (
    rows: string[],
    random: () => number = Math.random
): string | null =>
    rows.length === 0 ? null : rows[Math.floor(random() * rows.length)];
