import { freeName, isSameEntry } from './compare';
import {
    type CustomCondition,
    MAX_CONDITIONS,
    type RulesPack,
} from './pack';
import { type EntryValue, readSlots, type Slot } from './read-slots';
import { mapScaleRefs } from './rename-scale';

import { remapIds } from '@/lib/utils/content/remap-ids';
import { customConditionsOf } from '@/lib/utils/rules/custom-conditions';
import {
    type CustomMechanic,
    MAX_MECHANICS,
    ownMechanics,
    withFreshId,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { toOwnCopy } from '@/lib/utils/rules/mechanics/ready/section';
import { freeScaleId } from '@/lib/utils/rules/scales/free-id';
import {
    MAX_SCALES,
    ownScales,
    type Scale,
} from '@/lib/utils/rules/scales/schema';
import type { Ruleset, RulesetPatch } from '@/lib/utils/rules/schema';
import type { EntryProblem, EntryWarning, PackKind } from '@/types/rules-share';

export type EntryChoice = 'take' | 'skip' | 'existing' | 'separate';

export interface PlanEntry {
    key: string;
    kind: PackKind;
    name: string;
    allowed: EntryChoice[];
    choice: EntryChoice;
    same: boolean;
    needs: string[];
    problems: EntryProblem[];
    warnings: EntryWarning[];
}

export interface ImportPlan {
    entries: PlanEntry[];
    room: Record<PackKind, number>;
    foreignSystem: boolean;
    /** The file's entries as read, so nobody reads them twice */
    slots: Slot[];
    patch: RulesetPatch | null;
}

/** How the file's scale ids and condition keys read in this campaign */
interface Links {
    scales: Map<string, string>;
    conditions: Map<string, string>;
    /** `kind:id` of the file's entries that will not be there */
    lost: Set<string>;
}

interface Lists {
    mechanic: CustomMechanic[];
    scale: Scale[];
    condition: CustomCondition[];
    /** The name a copy of an unnamed ready mechanic gets */
    readyName: (mechanic: CustomMechanic) => string;
}

interface Outcome {
    allowed: EntryChoice[];
    choice: EntryChoice;
    same?: boolean;
    name?: string;
    renamed?: boolean;
    problem?: EntryProblem;
    /** The id or key the file's entry reads as */
    target?: string;
}

const chosen = (
    allowed: EntryChoice[],
    wanted: EntryChoice | undefined
): Outcome => ({
    allowed,
    choice: wanted && allowed.includes(wanted) ? wanted : allowed[0],
});

const blocked = (problem?: EntryProblem): Outcome => ({
    allowed: ['skip'],
    choice: 'skip',
    problem,
});

const existing = (target: string, same: boolean): Outcome => ({
    allowed: ['existing'],
    choice: 'existing',
    same,
    target,
});

/** Puts `entry` into the working list under a free name */
function added<T extends { name: string }>(
    outcome: Outcome,
    list: T[],
    entry: T,
    max: number
): Outcome {
    const name = freeName(
        entry.name,
        list.map((e) => e.name),
        max
    );

    list.push({ ...entry, name });

    return { ...outcome, name, renamed: name !== entry.name };
}

function placeScale(
    scale: Scale,
    lists: Lists,
    wanted: EntryChoice | undefined
): Outcome {
    const list = lists.scale;

    const ready = scale.ready && list.find((s) => s.ready === scale.ready);

    if (ready) return existing(ready.id, isSameEntry(scale, ready, 40));

    const twin = list.find((s) => isSameEntry(scale, s, 40));

    if (twin) return existing(twin.id, true);

    const clash = list.some((s) => s.id === scale.id);

    const full = !scale.ready && ownScales(list).length >= MAX_SCALES;

    const add: EntryChoice = clash ? 'separate' : 'take';

    const allowed: EntryChoice[] = [
        ...(full ? [] : [add]),
        ...(clash ? (['existing'] as const) : []),
        'skip',
    ];

    // with no room nothing is bound to the campaign's scale unasked
    const outcome = chosen(allowed, wanted ?? (full ? 'skip' : undefined));

    if (full && !clash) return blocked({ code: 'limit' });

    if (outcome.choice === 'existing') return { ...outcome, target: scale.id };

    if (outcome.choice === 'skip') return outcome;

    const id = freeScaleId(scale.id, new Set(list.map((s) => s.id)));

    return added(
        { ...outcome, target: id },
        list,
        { ...scale, id, enabled: false },
        40
    );
}

function freeKey(key: string, taken: ReadonlySet<string>): string {
    let out = key;

    for (let n = 2; taken.has(out); n++)
        out = `custom:${key.slice('custom:'.length, 'custom:'.length + 37)}-${n}`;

    return out;
}

function placeCondition(
    condition: CustomCondition,
    lists: Lists,
    wanted: EntryChoice | undefined
): Outcome {
    const list = lists.condition;

    const twin = list.find((c) => isSameEntry(condition, c, 60));

    if (twin) return existing(twin.key, true);

    if (list.length >= MAX_CONDITIONS) return blocked({ code: 'limit' });

    const outcome = chosen(['take', 'skip'], wanted);

    if (outcome.choice === 'skip') return outcome;

    const key = freeKey(condition.key, new Set(list.map((c) => c.key)));

    return added({ ...outcome, target: key }, list, { ...condition, key }, 60);
}

function placeMechanic(
    mechanic: CustomMechanic,
    lists: Lists,
    wanted: EntryChoice | undefined
): Outcome {
    const list = lists.mechanic;

    const ready =
        mechanic.ready && list.find((m) => m.ready === mechanic.ready);

    const same = ready
        ? isSameEntry(mechanic, ready, 60)
        : list.some((m) => isSameEntry(mechanic, m, 60));

    if (same) return existing(mechanic.id, true);

    const full = ownMechanics(list).length >= MAX_MECHANICS;

    if (full && (ready || !mechanic.ready)) return blocked({ code: 'limit' });

    const outcome = chosen(
        ready ? ['skip', 'separate'] : ['take', 'skip'],
        wanted
    );

    if (outcome.choice === 'skip') return outcome;

    const off = { ...mechanic, enabled: false };

    const fresh = ready
        ? toOwnCopy(off, off.name || lists.readyName(off), list)
        : withFreshId(off, new Set(list.map((m) => m.id)));

    const result = added(outcome, list, fresh, 60);

    const last = list[list.length - 1];

    if (last.ability.name === fresh.name)
        list[list.length - 1] = {
            ...last,
            ability: { ...last.ability, name: last.name },
        };

    return result;
}

function place(
    kind: PackKind,
    value: EntryValue,
    lists: Lists,
    wanted: EntryChoice | undefined
): Outcome {
    if (kind === 'scale') return placeScale(value as Scale, lists, wanted);

    if (kind === 'condition')
        return placeCondition(value as CustomCondition, lists, wanted);

    return placeMechanic(value as CustomMechanic, lists, wanted);
}

/** Entries of the file this one reads, and the names of what neither has */
function dependencies(
    slot: Slot,
    slots: readonly Slot[],
    rules: Ruleset,
    links: Links
) {
    const needs: string[] = [];

    const missing: string[] = [];

    const has = {
        scale: (id: string) => rules.scales.list.some((s) => s.id === id),
        condition: (key: string) =>
            customConditionsOf(rules).some((c) => c.key === key),
    };

    const wanted = [
        ...slot.scales.map((id) => ['scale', id] as const),
        ...slot.conditions.map((key) => ['condition', key] as const),
    ];

    for (const [kind, id] of wanted) {
        const inFile = slots.find((s) => s.kind === kind && s.id === id);

        if (inFile) needs.push(inFile.key);

        if (inFile ? links.lost.has(`${kind}:${id}`) : !has[kind](id))
            missing.push(inFile?.name || id);
    }

    return { needs, missing };
}

const rewrite = <T>(value: T, links: Links): T =>
    remapIds(
        mapScaleRefs(value, (id) => links.scales.get(id) ?? id),
        links.conditions
    );

function pass(
    slots: readonly Slot[],
    rules: Ruleset,
    links: Links,
    choices: Record<string, EntryChoice>,
    readyName: Lists['readyName']
) {
    const lists: Lists = {
        readyName,
        mechanic: [...rules.customMechanics.list],
        scale: [...rules.scales.list],
        condition: [...customConditionsOf(rules)],
    };

    const next: Links = {
        scales: new Map(),
        conditions: new Map(),
        // only grows, so that entries naming each other cannot alternate
        lost: new Set(links.lost),
    };

    const entries = slots.map((slot): PlanEntry => {
        const { needs, missing } = dependencies(slot, slots, rules, links);

        const problems = [...slot.problems];

        if (missing.length > 0)
            problems.push({ code: 'refMissing', names: missing });

        const outcome =
            slot.value && problems.length === 0
                ? place(
                      slot.kind,
                      rewrite(slot.value, links),
                      lists,
                      choices[slot.key]
                  )
                : blocked();

        if (outcome.problem) problems.push(outcome.problem);

        if (outcome.target === undefined) {
            if (outcome.choice === 'skip')
                next.lost.add(`${slot.kind}:${slot.id}`);
        } else if (slot.kind === 'scale')
            next.scales.set(slot.id, outcome.target);
        else if (slot.kind === 'condition')
            next.conditions.set(slot.id, outcome.target);

        return {
            key: slot.key,
            kind: slot.kind,
            name: outcome.name ?? slot.name,
            allowed: outcome.allowed,
            choice: outcome.choice,
            same: outcome.same ?? false,
            needs,
            problems,
            warnings: outcome.renamed
                ? [...slot.warnings, { code: 'renamed' }]
                : slot.warnings,
        };
    });

    return { entries, lists, next };
}

const stateOf = (links: Links) =>
    JSON.stringify([
        [...links.scales],
        [...links.conditions],
        [...links.lost].sort(),
    ]);

const marks = <T extends string>(
    seeded: T[] | undefined,
    list: readonly { ready?: T }[]
) => [...new Set([...(seeded ?? []), ...list.flatMap((e) => e.ready ?? [])])];

function patchOf(rules: Ruleset, lists: Lists): RulesetPatch | null {
    const { customMechanics, scales } = rules;

    const mechanics = lists.mechanic.slice(customMechanics.list.length);

    const newScales = lists.scale.slice(scales.list.length);

    const custom = lists.condition.slice(customConditionsOf(rules).length);

    const patch: RulesetPatch = {
        ...(mechanics.length > 0 && {
            customMechanics: {
                list: lists.mechanic,
                seeded: marks(customMechanics.seeded, mechanics),
            },
        }),
        ...(newScales.length > 0 && {
            scales: {
                list: lists.scale,
                seeded: marks(scales.seeded, newScales),
            },
        }),
        // conditions merge by key, so only the new ones go
        ...(custom.length > 0 && { conditions: { custom } }),
    };

    return Object.keys(patch).length > 0 ? patch : null;
}

export function planImport(
    pack: RulesPack,
    rules: Ruleset,
    refs: ReadonlyMap<string, string[]>,
    choices: Record<string, EntryChoice>,
    readyName: Lists['readyName'] = (m) => m.ready as string
): ImportPlan {
    const slots = readSlots(pack, rules, refs);

    let links: Links = {
        scales: new Map(),
        conditions: new Map(),
        lost: new Set(),
    };

    let result = pass(slots, rules, links, choices, readyName);

    // an entry compares and depends on how the others landed: repeat until that settles
    for (let i = 0; i <= slots.length; i++) {
        if (stateOf(result.next) === stateOf(links)) break;

        links = result.next;
        result = pass(slots, rules, links, choices, readyName);
    }

    return {
        entries: result.entries,
        room: {
            mechanic: MAX_MECHANICS - ownMechanics(rules.customMechanics.list).length,
            scale: MAX_SCALES - ownScales(rules.scales.list).length,
            condition: MAX_CONDITIONS - customConditionsOf(rules).length,
        },
        foreignSystem: pack.system.key !== rules.system.key,
        slots,
        patch: patchOf(rules, result.lists),
    };
}
