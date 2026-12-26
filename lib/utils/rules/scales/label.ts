import type { ReadyScaleId } from './ready/ids';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { LogLine } from '@/types/text';

export const readyScaleNameRef = (ready: ReadyScaleId) =>
    textRef(`gameTerms.readyScales.${ready}`);

/** The name to show; an unnamed ready scale is translated where it is rendered */
export function scaleLabel({
    name,
    ready,
}: {
    name: string;
    ready?: ReadyScaleId;
}): LogLine {
    return name || !ready ? name : readyScaleNameRef(ready);
}

const VEIL_ORDER = ['dm', 'allies', 'all'] as const;

export const strictestVeil = (
    rules: Pick<Ruleset, 'scales'>,
    ids: readonly string[]
) => VEIL_ORDER.find((v) => ids.some((id) => scaleVeil(rules, id) === v));

/** A copy of an effect tree whose scale ids read as the scales' names; for descriptions only */
export function withScaleNames<T>(
    node: T,
    scales: readonly { id: string; name: string; ready?: ReadyScaleId }[]
): T {
    if (Array.isArray(node))
        return node.map((item) => withScaleNames(item, scales)) as T;

    if (!isRecord(node)) return node;

    const out = Object.fromEntries(
        Object.entries(node).map(([k, v]) => [k, withScaleNames(v, scales)])
    );

    const found =
        typeof node.kind === 'string' &&
        scales.find((s) => s.id === node.scale);

    if (found) out.scale = found.name || (found.ready ?? found.id);

    return out as T;
}

/** Who may read a scale's numbers in the log; an unknown scale is the DM's only */
export const scaleVeil = (rules: Pick<Ruleset, 'scales'>, id: string) =>
    rules.scales?.list.find((s) => s.id === id)?.visibleTo ?? 'dm';
