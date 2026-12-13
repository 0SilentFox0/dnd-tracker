export type BoldSegment = { text: string; bold: boolean };

export function parseBold(text: string): BoldSegment[] {
    return text
        .split(/\*\*(.+?)\*\*/g)
        .map((t, i) => ({ text: t, bold: i % 2 === 1 }))
        .filter((s) => s.text);
}
