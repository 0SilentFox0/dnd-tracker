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

    // a lone `{ scale }` is a column of a class table, not a campaign scale
    const found =
        Object.keys(node).length > 1 && scales.find((s) => s.id === node.scale);

    if (found) out.scale = found.name || (found.ready ?? found.id);

    return out as T;
}

export type FormulaPart = string | { name: LogLine; chance: boolean };

/** A formula split so the variables of scales can read as their names; an unknown id gets `missing` */
export function formulaParts(
    formula: string,
    scales: readonly { id: string; name: string; ready?: ReadyScaleId }[],
    missing: LogLine
): FormulaPart[] {
    return formula
        .split(/(\bscale_[a-z0-9_]+)/)
        .filter(Boolean)
        .map((part) => {
            if (!part.startsWith('scale_')) return part;

            const chance = part.endsWith('_chance');

            const id = part.slice('scale_'.length, chance ? -7 : undefined);

            const scale = scales.find((s) => s.id === id);

            return { name: scale ? scaleLabel(scale) : missing, chance };
        });
}

/** Who may read a scale's numbers in the log; an unknown scale is the DM's only */
export const scaleVeil = (rules: Pick<Ruleset, 'scales'>, id: string) =>
    rules.scales?.list.find((s) => s.id === id)?.visibleTo ?? 'dm';
