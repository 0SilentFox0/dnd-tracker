import { compositionProblems } from './check';
import { type CustomCondition, readEntry, type RulesPack } from './pack';
import {
    conditionRefsOf,
    contentIdsOf,
    dropForeignIcons,
    scaleRefsOf,
} from './refs';

import { isRecord } from '@/lib/utils/common/records/is-record';
import { collectKeysAndStrings, remapIds } from '@/lib/utils/content/remap-ids';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Scale } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import type { EntryProblem, EntryWarning, PackKind } from '@/types/rules-share';

export type EntryValue = CustomMechanic | Scale | CustomCondition;

/** One entry of the file, checked on its own */
export interface Slot {
    key: string;
    kind: PackKind;
    name: string;
    /** Id of a mechanic or scale, key of a condition; `''` when unreadable */
    id: string;
    value?: EntryValue;
    problems: EntryProblem[];
    warnings: EntryWarning[];
    scales: string[];
    conditions: string[];
}

const LISTS = [
    ['scale', 'scales'],
    ['condition', 'conditions'],
    ['mechanic', 'mechanics'],
] as const;

const text = (raw: unknown, key: string) =>
    isRecord(raw) && typeof raw[key] === 'string' ? raw[key].slice(0, 60) : '';

const REF_RE = /^ref:\d+$/;

/** `ref:N` to the one row of this campaign with that name */
function resolveRefs(
    value: EntryValue,
    pack: RulesPack,
    refs: ReadonlyMap<string, string[]>
) {
    const ids = new Map<string, string>();

    const missing: string[] = [];

    const twice: string[] = [];

    for (const ref of collectKeysAndStrings(value)) {
        if (!REF_RE.test(ref)) continue;

        const found = refs.get(ref) ?? [];

        const name = pack.refs?.find((r) => r.id === ref)?.name ?? ref;

        if (found.length === 1) ids.set(ref, found[0]);
        else (found.length === 0 ? missing : twice).push(name);
    }

    const problems: EntryProblem[] = [];

    // the file may not name a row of another campaign by its id
    if (contentIdsOf(value).length > 0) problems.push({ code: 'foreignId' });

    if (missing.length > 0)
        problems.push({ code: 'refMissing', names: missing });

    if (twice.length > 0) problems.push({ code: 'refTwice', names: twice });

    return { value: remapIds(value, ids), problems };
}

const effectsOf = (kind: PackKind, value: EntryValue) =>
    kind === 'scale'
        ? (value as Scale).thresholds.flatMap((t) => t.effects)
        : ((value as CustomCondition).abilityEffects ?? []);

function readSlot(
    kind: PackKind,
    raw: unknown,
    index: number,
    pack: RulesPack,
    rules: Ruleset,
    refs: ReadonlyMap<string, string[]>
): Slot {
    const base = {
        key: `${kind}:${index}`,
        kind,
        name: text(raw, 'name'),
        id: text(raw, kind === 'condition' ? 'key' : 'id'),
    };

    const read = readEntry(kind, raw);

    if (!read.ok)
        return {
            ...base,
            problems: [read.problem],
            warnings: [],
            scales: [],
            conditions: [],
        };

    const warnings: EntryWarning[] =
        read.unknown.length > 0
            ? [{ code: 'unknownFields', names: read.unknown }]
            : [];

    const icons = dropForeignIcons(read.value);

    if (icons.dropped) warnings.push({ code: 'iconDropped' });

    const resolved = resolveRefs(icons.value, pack, refs);

    const checked = compositionProblems(
        kind === 'mechanic'
            ? (resolved.value as CustomMechanic)
            : ({
                  ability: { effects: effectsOf(kind, resolved.value) },
              } as CustomMechanic),
        rules
    );

    // a base without its own conditions never lists them: a stored one stays unseen
    if (kind === 'condition' && !ruleSystemOf(rules).conditionSet.custom)
        checked.problems.push({
            code: 'conditionOutside',
            names: [resolved.value.name],
        });

    return {
        ...base,
        name: resolved.value.name,
        value: resolved.value,
        problems: [...resolved.problems, ...checked.problems],
        warnings: [...warnings, ...checked.warnings],
        scales: scaleRefsOf(resolved.value).filter((id) => id !== base.id),
        conditions: conditionRefsOf(resolved.value).filter(
            (key) => key !== base.id
        ),
    };
}

/** Scales first, then conditions, then mechanics */
export function readSlots(
    pack: RulesPack,
    rules: Ruleset,
    refs: ReadonlyMap<string, string[]>
): Slot[] {
    const seen = new Set<string>();

    return LISTS.flatMap(([kind, list]) =>
        pack[list].map((raw, index) => {
            const slot = readSlot(kind, raw, index, pack, rules, refs);

            const mark = `${kind}:${slot.id}`;

            // a mechanic gets a fresh id; a repeated scale or condition cannot be told apart
            if (kind !== 'mechanic' && slot.value && seen.has(mark))
                slot.problems.push({
                    code: 'invalid',
                    issues: [
                        {
                            path: kind === 'scale' ? 'id' : 'key',
                            message: 'rules.validation.scaleIds',
                        },
                    ],
                });

            seen.add(mark);

            return slot;
        })
    );
}
