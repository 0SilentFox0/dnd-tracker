import type { Ruleset } from './schema';
import { readCondition } from './section-items';
import { ALL_SECTIONS } from './section-registry';
import { CustomConditionSchema } from './section-shapes';
import { parseSection } from './sections';

import { isRecord } from '@/lib/utils/common/records/is-record';
import { salvageMechanics } from '@/lib/utils/rules/mechanics/custom-mechanics';
import { scaleIdsOf } from '@/lib/utils/rules/scales/conflicts';
import { upgradeLegacyScales } from '@/lib/utils/rules/scales/ready/upgrade-names';
import { salvageScales, SCALE_COLORS } from '@/lib/utils/rules/scales/schema';

const HIDDEN = Object.entries(ALL_SECTIONS)
    .filter(([, section]) => section.playerHidden)
    .map(([name]) => name);

/** The schema requires them, and no player screen reads them */
const NEUTRAL = { color: SCALE_COLORS[0], min: 0, max: 1, start: 0 };

type Hidden = ReadonlySet<string>;

type Node = Record<string, unknown>;

const mentions = (node: unknown, hidden: Hidden): boolean =>
    [...scaleIdsOf(node)].some((id) => hidden.has(id));

const unmentioned = (list: unknown[], hidden: Hidden) =>
    list.filter((entry) => !mentions(entry, hidden));

const arrayOf = (value: unknown): unknown[] =>
    Array.isArray(value) ? value : [];

/** A removed ready entry is marked, so the player's parse does not seed it again */
function seededWith(section: Node, removed: unknown[]) {
    const ready = removed.flatMap((entry) =>
        isRecord(entry) && typeof entry.ready === 'string' ? [entry.ready] : []
    );

    return ready.length > 0
        ? { seeded: [...new Set([...arrayOf(section.seeded), ...ready])] }
        : {};
}

const hiddenIdsOf = (scales: unknown): Hidden =>
    new Set(
        arrayOf(isRecord(scales) ? scales.list : undefined).flatMap((s) =>
            isRecord(s) && s.visibleTo === 'dm' ? [s.id as string] : []
        )
    );

const cutEffects = (node: unknown, key: string, hidden: Hidden) =>
    isRecord(node) && Array.isArray(node[key])
        ? { ...node, [key]: unmentioned(node[key], hidden) }
        : node;

/** Disabled or for creatures only: no player screen names such a scale */
const unseen = (scale: Node) =>
    scale.enabled === false || scale.appliesTo === 'units';

/** A hidden scale keeps its name for the sheet row and the check window; what it does is cut */
function veilScales(section: Node, hidden: Hidden): Node {
    const list = arrayOf(section.list).filter(isRecord);

    const isHidden = (s: Node) => hidden.has(s.id as string);

    return {
        ...section,
        list: list.flatMap((s) => {
            if (!isHidden(s))
                return Array.isArray(s.thresholds)
                    ? [
                          {
                              ...s,
                              thresholds: s.thresholds.map((t) =>
                                  cutEffects(t, 'effects', hidden)
                              ),
                          },
                      ]
                    : [s];

            if (unseen(s)) return [];

            const { description: _description, ...rest } = s;

            return [{ ...rest, ...NEUTRAL, recovery: [], thresholds: [] }];
        }),
        ...seededWith(
            section,
            list.filter((s) => isHidden(s) && unseen(s))
        ),
    };
}

function veilMechanics(section: Node, hidden: Hidden): Node {
    const list = arrayOf(section.list);

    const kept = unmentioned(list, hidden).filter(
        (m) => !isRecord(m) || m.inBook !== false
    );

    if (kept.length === list.length) return section;

    return {
        ...section,
        list: kept,
        ...seededWith(
            section,
            list.filter((m) => !kept.includes(m))
        ),
    };
}

function veilMagic(magic: Node, hidden: Hidden): Node {
    const { scale, mana, roll, payment } = magic;

    const secret = isRecord(scale) && hidden.has(scale.id as string);

    return {
        ...magic,
        ...(secret && { scale: null }),
        ...(secret &&
            payment === 'scale' && {
                prices: Array.isArray(magic.prices)
                    ? magic.prices.map(() => 0)
                    : Array(9).fill(0),
            }),
        ...(isRecord(mana) &&
            mentions(mana.max, hidden) && {
                mana: { ...mana, max: 'slots' },
            }),
        ...(isRecord(roll) && {
            roll: {
                ...roll,
                ...(mentions(roll.bonus, hidden) && {
                    bonus: 0,
                    bonusHidden: true,
                }),
                ...(isRecord(roll.onFail) && {
                    onFail: cutEffects(roll.onFail, 'effects', hidden),
                }),
            },
        }),
    };
}

const veilConditions = (section: Node, hidden: Hidden): Node =>
    Array.isArray(section.custom)
        ? {
              ...section,
              custom: section.custom.map((c) =>
                  cutEffects(c, 'abilityEffects', hidden)
              ),
          }
        : section;

/** Every section that accepts effects or formulas */
const VEILS = {
    scales: veilScales,
    customMechanics: veilMechanics,
    magicLayers: veilMagic,
    conditions: veilConditions,
};

/** Nothing a DM-only scale or an out-of-book mechanic does is readable from what a player gets */
function veil(rules: Node, hidden: Hidden): Node {
    const veils =
        hidden.size === 0 ? { customMechanics: veilMechanics } : VEILS;

    const veiled = Object.entries(veils).flatMap(([name, cut]) => {
        const section = rules[name];

        return isRecord(section) ? [[name, cut(section, hidden)]] : [];
    });

    return { ...rules, ...Object.fromEntries(veiled) };
}

export const stripPlayerHiddenRules = (rules: Ruleset): Ruleset =>
    veil(
        {
            ...rules,
            ...Object.fromEntries(
                HIDDEN.map((name) => [
                    name,
                    parseSection(ALL_SECTIONS[name], undefined),
                ])
            ),
        },
        hiddenIdsOf(rules.scales)
    ) as Ruleset;

const STORED_LISTS = [
    {
        section: 'scales',
        key: 'list',
        read: salvageScales,
    },
    {
        section: 'customMechanics',
        key: 'list',
        read: salvageMechanics,
    },
    {
        section: 'conditions',
        key: 'custom',
        read: (list: unknown) =>
            Array.isArray(list)
                ? list.every((c) => CustomConditionSchema.safeParse(c).success)
                    ? list
                    : list.flatMap(readCondition)
                : undefined,
    },
];

/** Stored lists in today's words, without the entries nobody can read: what they name is unknown */
function readableLists(rules: Node): Node {
    const out = { ...rules };

    for (const { section: name, key, read } of STORED_LISTS) {
        const section = out[name];

        if (!isRecord(section) || section[key] === undefined) continue;

        const stored = upgradeLegacyScales(section[key]);

        const kept = read(stored);

        const { [key]: _list, ...rest } = section;

        if (!kept) {
            out[name] = rest;
            continue;
        }

        const whole = kept.length === arrayOf(stored).length;

        const ids = new Set(
            kept.map((entry) => (entry as { ready?: string }).ready)
        );

        out[name] = {
            ...section,
            [key]: whole ? stored : kept,
            ...seededWith(
                section,
                arrayOf(stored).filter(
                    (e) => !whole && isRecord(e) && !ids.has(e.ready as string)
                )
            ),
        };
    }

    return out;
}

/** The same for the stored JSON, which may be partial or unreadable */
export function stripPlayerHiddenStored<T>(raw: T): T {
    if (!isRecord(raw)) return raw;

    const shown = Object.fromEntries(
        Object.entries(raw).filter(([name]) => !HIDDEN.includes(name))
    );

    return veil(
        readableLists(shown),
        // read before the lists: an unreadable scale still hides what names it
        hiddenIdsOf(raw.scales)
    ) as T;
}
