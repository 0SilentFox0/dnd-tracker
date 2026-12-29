import { isRecord } from '@/lib/utils/common/records/is-record';
import { MagicLayersShape } from '@/lib/utils/rules/magic-layers/schema';

/** What a hero's reserve is counted in; reads each item the way `parseRules` does */
export function paymentOf(rules: unknown): string {
    const section = isRecord(rules) ? rules.magicLayers : undefined;

    const raw = isRecord(section) ? section : {};

    const { payment, scale } = MagicLayersShape.shape;

    const kind = payment.safeParse(raw.payment).data ?? 'system';

    return kind === 'scale'
        ? `scale:${scale.safeParse(raw.scale).data?.id ?? ''}`
        : kind;
}

export const paymentChanged = (before: unknown, after: unknown): boolean =>
    paymentOf(before) !== paymentOf(after);
