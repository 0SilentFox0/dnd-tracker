import { parseInline } from '@/lib/utils/systems-kit/text';
import { summarize } from '@/systems/d20/rules/classes/reference/summary';

const LEAD_MAX = 160;

const HEADING = /^\*\*(.+?)\.?\*\*/gm;

/** What a row shows of its text, and whether the reader has more */
export function leadOf(source?: string | null): {
    lead?: string;
    more?: boolean;
} {
    const text = source?.trim();

    if (!text) return {};

    // a text of several named benefits opens with a line that says nothing
    const benefits = [...text.matchAll(HEADING)].map(([, name]) => name);

    if (benefits.length > 1) return { lead: benefits.join(' · '), more: true };

    const plain = parseInline(text)
        .map((part) => part.text)
        .join('');

    return plain.length <= LEAD_MAX && !plain.includes('\n')
        ? { lead: plain }
        : { lead: summarize(plain), more: true };
}
