import { isRecord } from '@/lib/utils/common/records/is-record';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import { mechanicLabel } from '@/lib/utils/rules/mechanics/custom-mechanics';
import { isReadyMechanicId } from '@/lib/utils/rules/mechanics/ready/ids';
import { sectionsOfComposition } from '@/lib/utils/rules/section-registry';
import type { Ruleset } from '@/lib/utils/rules/section-shapes';
import { getRule } from '@/lib/utils/rules/sections';
import { composition } from '@/lib/utils/rules/systems/catalog';
import type { RuleChange } from '@/types/rules-history';
import type { LogLine } from '@/types/text';

/** Stored marks the DM never edits */
const BOOKKEEPING: ReadonlySet<string> = new Set([
    'customMechanics.seeded',
    'scales.seeded',
]);

interface NamedEntry {
    id: string;
    name: LogLine;
    value: unknown;
}

function namedEntries(value: unknown): NamedEntry[] | null {
    if (value === undefined) return [];

    if (!Array.isArray(value)) return null;

    const entries: NamedEntry[] = [];

    for (const entry of value) {
        if (!isRecord(entry) || typeof entry.name !== 'string') return null;

        const id = entry.key ?? entry.id;

        if (typeof id !== 'string') return null;

        const ready = isReadyMechanicId(entry.ready) ? entry.ready : undefined;

        const name = mechanicLabel({ name: entry.name, ready });

        entries.push({ id, name, value: entry });
    }

    return entries;
}

type ItemChange = RuleChange extends infer C
    ? C extends RuleChange
        ? Omit<C, 'section' | 'item'>
        : never
    : never;

function itemChange(before: unknown, after: unknown): ItemChange | null {
    if (jsonEqual(before, after)) return null;

    if (typeof before === 'boolean' && typeof after === 'boolean')
        return { kind: 'toggle', before, after };

    if (typeof before === 'number' && typeof after === 'number')
        return { kind: 'number', before, after };

    const old = namedEntries(before);

    const next = namedEntries(after);

    if (!old || !next) return { kind: 'other' };

    // an empty list and an absent one are the same thing
    if (old.length === 0 && next.length === 0) return null;

    const oldById = new Map(old.map((e) => [e.id, e]));

    const nextIds = new Set(next.map((e) => e.id));

    const added = next.filter((e) => !oldById.has(e.id)).map((e) => e.name);

    const removed = old.filter((e) => !nextIds.has(e.id)).map((e) => e.name);

    const edited = next
        .filter((e) => {
            const previous = oldById.get(e.id);

            return previous && !jsonEqual(previous.value, e.value);
        })
        .map((e) => e.name);

    // only the order differs
    if (added.length + removed.length + edited.length === 0)
        return { kind: 'other' };

    return { kind: 'list', added, removed, edited };
}

function systemChanges(before: Ruleset, after: Ruleset): RuleChange[] {
    const changes: RuleChange[] = [];

    if (before.system.key !== after.system.key)
        changes.push({ section: 'system', item: 'key', kind: 'other' });

    const old = composition(before.system).modules;

    const next = composition(after.system).modules;

    const added = next.filter((id) => !old.includes(id));

    const removed = old.filter((id) => !next.includes(id));

    if (added.length + removed.length > 0)
        changes.push({
            section: 'system',
            item: 'modules',
            kind: 'list',
            added,
            removed,
            edited: [],
        });

    return changes;
}

/** Only the sections that the composition of either side plays */
export function diffRules(before: Ruleset, after: Ruleset): RuleChange[] {
    const items = new Map<string, Set<string>>();

    for (const rules of [before, after]) {
        const sections = sectionsOfComposition(composition(rules.system));

        for (const [name, section] of Object.entries(sections)) {
            if (name === 'system') continue;

            const known = items.get(name) ?? new Set<string>();

            for (const item of Object.keys(section.items))
                if (!BOOKKEEPING.has(`${name}.${item}`)) known.add(item);

            items.set(name, known);
        }
    }

    const changes = systemChanges(before, after);

    for (const [section, names] of items)
        for (const item of names) {
            const change = itemChange(
                getRule(before, `${section}.${item}`),
                getRule(after, `${section}.${item}`)
            );

            if (change)
                changes.push({ section, item, ...change } as RuleChange);
        }

    return changes;
}

export const changedPaths = (changes: readonly RuleChange[]): string[] =>
    changes.map((c) => `${c.section}.${c.item}`);
