export type BoldSegment = { text: string; bold: boolean };

export function parseBold(text: string): BoldSegment[] {
    return text
        .split(/\*\*(.+?)\*\*/g)
        .map((t, i) => ({ text: t, bold: i % 2 === 1 }))
        .filter((s) => s.text);
}

export type InlineSegment = { text: string; mark?: 'strong' | 'em' };

/** `**strong**` and `*em*` of the imported texts */
export const parseInline = (text: string): InlineSegment[] =>
    text
        .split(/(\*\*.+?\*\*|\*[^\s*][^*\n]*\*)/g)
        .filter(Boolean)
        .map((part) => {
            if (/^\*\*.+\*\*$/.test(part))
                return { text: part.slice(2, -2), mark: 'strong' };

            if (/^\*[^*]+\*$/.test(part))
                return { text: part.slice(1, -1), mark: 'em' };

            return { text: part };
        });

export const stripMarks = (text: string): string =>
    parseInline(text)
        .map((part) => part.text)
        .join('');
