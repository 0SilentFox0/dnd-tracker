import type { Scale } from './schema';

import { isRecord } from '@/lib/utils/common/records/is-record';
import type { Ruleset } from '@/lib/utils/rules/schema';

export interface ScaleConflict {
    code:
        | 'unknownScale'
        | 'disabledScale'
        | 'nothingChanges'
        | 'thresholdOutOfRange'
        | 'courageExtraTurn';
    /** Absent for a reference to a scale that does not exist */
    scale?: Scale;
    threshold?: string;
}

interface Uses {
    /** Scales anything reads or writes */
    referenced: Set<string>;
    changed: Set<string>;
    extraTurn: boolean;
}

const VARIABLE_RE = /\bscale_([a-z][a-z0-9_]*?)(?:_chance)?\b/g;

/** `{ scale: 'x' }` alone is a class column, so a scale id counts only next to these */
const namesScale = (node: Record<string, unknown>) =>
    node.kind === 'changeScale' ||
    node.kind === 'check' ||
    node.stat === 'scale' ||
    node.type === 'scaleAtLeast' ||
    node.event === 'checkResolved' ||
    (typeof node.flag === 'string' && node.flag.startsWith('scale'));

function collect(node: unknown, uses: Uses): void {
    if (typeof node === 'string') {
        for (const [, id] of node.matchAll(VARIABLE_RE))
            uses.referenced.add(id);

        return;
    }

    if (Array.isArray(node)) {
        for (const item of node) collect(item, uses);

        return;
    }

    if (!isRecord(node)) return;

    if (node.kind === 'extraTurn') uses.extraTurn = true;

    if (typeof node.scale === 'string' && namesScale(node)) {
        uses.referenced.add(node.scale);

        if (node.kind === 'changeScale' || node.stat === 'scale')
            uses.changed.add(node.scale);
    }

    for (const value of Object.values(node)) collect(value, uses);
}

/** Ids of the scales a node reads or writes: by id, or by the formula variable of its number */
export function scaleIdsOf(node: unknown): Set<string> {
    const uses: Uses = {
        referenced: new Set(),
        changed: new Set(),
        extraTurn: false,
    };

    collect(node, uses);

    return uses.referenced;
}

/** The first enabled mechanic that reads or writes the scale */
export const mechanicOfScale = (
    rules: Pick<Ruleset, 'customMechanics'>,
    scaleId: string
) =>
    rules.customMechanics.list.find(
        (m) => m.enabled && scaleIdsOf(m.ability).has(scaleId)
    );

/** Warnings about the scales of a ruleset; saving is never blocked */
export function scaleConflicts(rules: Ruleset): ScaleConflict[] {
    const { list } = rules.scales;

    const uses: Uses = {
        referenced: new Set(),
        changed: new Set(),
        extraTurn: false,
    };

    let otherExtraTurn = false;

    for (const mechanic of rules.customMechanics.list) {
        if (!mechanic.enabled) continue;

        uses.extraTurn = false;
        collect(mechanic.ability, uses);

        if (uses.extraTurn && mechanic.ready !== 'courage')
            otherExtraTurn = true;
    }

    for (const scale of list)
        if (scale.enabled) collect(scale.thresholds, uses);

    const found: ScaleConflict[] = [];

    if ([...uses.referenced].some((id) => !list.some((s) => s.id === id)))
        found.push({ code: 'unknownScale' });

    for (const scale of list) {
        if (!scale.enabled) {
            if (uses.referenced.has(scale.id))
                found.push({ code: 'disabledScale', scale });

            continue;
        }

        if (
            !scale.ready &&
            !uses.changed.has(scale.id) &&
            scale.recovery.length === 0
        )
            found.push({ code: 'nothingChanges', scale });

        for (const t of scale.thresholds)
            if (t.value < scale.min || t.value > scale.max)
                found.push({
                    code: 'thresholdOutOfRange',
                    scale,
                    threshold: t.name,
                });

        if (scale.ready === 'courage' && otherExtraTurn)
            found.push({ code: 'courageExtraTurn', scale });
    }

    return found;
}

/** The thresholds a value is within; all of them apply at once */
export const activeThresholds = <
    T extends Pick<Scale['thresholds'][number], 'when' | 'value'>,
>(
    thresholds: readonly T[],
    value: number
): T[] =>
    thresholds.filter((t) =>
        t.when === 'atLeast' ? value >= t.value : value <= t.value
    );

/** The thresholds a change of value switched on and off */
export function crossedThresholds<
    T extends Pick<Scale['thresholds'][number], 'when' | 'value'>,
>(
    scale: { thresholds: readonly T[] },
    from: number,
    to: number
): { on: T[]; off: T[] } {
    const before = activeThresholds(scale.thresholds, from);

    const after = activeThresholds(scale.thresholds, to);

    return {
        on: after.filter((t) => !before.includes(t)),
        off: before.filter((t) => !after.includes(t)),
    };
}
