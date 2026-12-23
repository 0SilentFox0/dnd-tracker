import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/server/content/errors';
import { publicToolData } from '@/lib/utils/common/public-tool-data';
import type { ContextBlockId } from '@/types/ai';

export type ContextBlock = {
    id?: ContextBlockId;
    label: string;
    required?: boolean;
    maxChars?: number;
    /** Content written by players, imports or the campaign: fenced, so that it cannot pose as another block. */
    data?: boolean;
} & ({ text: string; value?: never } | { value: unknown; text?: never });

const FENCE = 'campaign-data';

const FENCE_CHARS = `<${FENCE}>\n\n</${FENCE}>`.length;

const fenced = (b: ContextBlock, body: string) =>
    `${b.label}:\n${
        b.data
            ? `<${FENCE}>\n${body.replace(/<(\/?)campaign-data/gi, '<$1campaign_data')}\n</${FENCE}>`
            : body
    }`;

const render = (b: ContextBlock) =>
    fenced(
        b,
        typeof b.text === 'string'
            ? String(publicToolData(b.text))
            : JSON.stringify(publicToolData(b.value))
    );

/** Required blocks are indivisible. Optional blocks are valid JSON pages, never sliced JSON. */
export function fitContext(
    blocks: readonly ContextBlock[],
    budget: number,
    includedIds?: ContextBlockId[]
): { text: string; truncated: boolean } {
    if (!Number.isSafeInteger(budget) || budget < 0)
        throw new ContentError(
            API_ERRORS.ASSISTANT_CONTEXT_BUDGET_INVALID,
            400
        );

    const parts = blocks.filter((b) => b.required).map(render);

    if (parts.join('\n\n').length > budget)
        throw new ContentError(API_ERRORS.ASSISTANT_INSTRUCTIONS_TOO_LONG, 413);

    includedIds?.push(
        ...blocks.filter((b) => b.required).flatMap((b) => (b.id ? [b.id] : []))
    );

    let truncated = false;

    for (const block of blocks.filter((b) => !b.required)) {
        const remaining = Math.min(
            (block.maxChars ?? budget) + (block.data ? FENCE_CHARS : 0),
            budget - parts.join('\n\n').length - (parts.length ? 2 : 0)
        );

        const full = render(block);

        if (full.length <= remaining) {
            parts.push(full);

            if (block.id) includedIds?.push(block.id);

            continue;
        }

        truncated = true;

        const value = publicToolData(block.text ?? block.value);

        const entries =
            typeof value === 'string'
                ? null
                : Array.isArray(value)
                  ? value
                  : value && typeof value === 'object'
                    ? Object.entries(value)
                    : [value];

        const total = entries ? entries.length : (value as string).length;

        const page = (count: number) =>
            fenced(
                block,
                JSON.stringify({
                    truncated: true,
                    notice: '[truncated] Read the full data with a tool if needed.',
                    ...(entries
                        ? { items: entries.slice(0, count) }
                        : { text: (value as string).slice(0, count) }),
                    total,
                    nextOffset: count,
                })
            );

        let low = 0;

        let high = total;

        while (low < high) {
            const mid = Math.ceil((low + high) / 2);

            if (page(mid).length <= remaining) low = mid;
            else high = mid - 1;
        }

        if (page(low).length <= remaining) {
            parts.push(page(low));

            if (block.id) includedIds?.push(block.id);
        } else {
            const marker = fenced(
                block,
                JSON.stringify({ truncated: true, nextOffset: 0 })
            );

            if (marker.length <= remaining) {
                parts.push(marker);

                if (block.id) includedIds?.push(block.id);
            }
        }
    }

    return { text: parts.join('\n\n'), truncated };
}
