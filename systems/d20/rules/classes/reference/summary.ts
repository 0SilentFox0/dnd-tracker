import { parseInline } from '@/lib/utils/systems-kit/text';

const SUMMARY_MAX = 120;

export const summarize = (text?: string): string => {
    const plain = parseInline(text ?? '')
        .map((part) => part.text)
        .join('');

    const line =
        plain
            .split('\n')
            .map((l) => l.trim())
            .find(Boolean) ?? '';

    if (line.length <= SUMMARY_MAX) return line;

    const cut = line.slice(0, SUMMARY_MAX);

    const space = cut.lastIndexOf(' ');

    return `${(space > 0 ? cut.slice(0, space) : cut).trimEnd()}…`;
};
