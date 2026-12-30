import { addSlots, keepsSlots, slotRows, topSlotLevel } from './add-slots';
import {
    copyKey,
    isMagicPool,
    MANA_KEY,
    spellUseKey,
    splitCopy,
    USE_PREFIX,
} from './keys';
import { usedOf } from './pool-use';
import { freshPool } from './use-pool';

import { CombatStatus } from '@/lib/constants/battle';
import { resolveFlat } from '@/lib/utils/abilities/engine/core/formula/amount';
import { readResources } from '@/lib/utils/characters/resources/schema';
import { clamp } from '@/lib/utils/common/clamp';
import { MAX_MANA } from '@/lib/utils/rules/magic-layers/defaults';
import { layersInForce } from '@/lib/utils/rules/magic-layers/payment';
import { byRank } from '@/lib/utils/rules/magic-layers/ranks';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AbilityPool, BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

export { addSlots };

type Slots = BattleParticipant['spellcasting']['spellSlots'];

/** Spell levels by id; needed only for the ids `magicSpellIds` asks for */
export type SpellLevels = Readonly<Record<string, number>>;

export interface MagicLayerInput {
    rules: Ruleset;
    /** The raw `resources` of the sheet: prepared copies are read even when nothing is kept between battles */
    stored: unknown;
    levels?: SpellLevels;
    /** Spell weights by id, for a base that prices by them */
    weights?: Readonly<Record<string, number>>;
    names?: Readonly<Record<string, string>>;
    /** Spells the base pays for itself: no copies and no charges are kept for them */
    own?: ReadonlySet<string>;
}

/** The system's weighing when the campaign pays by it */
export function weighingOf(rules: Ruleset) {
    return layersInForce(rules).payment === 'system'
        ? undefined
        : ruleSystemOf(rules).magic.spellWeight;
}

const marks = (l: MagicLayersRules): boolean =>
    l.payment !== 'system' || l.shortfall !== 'refuse' || l.roll !== null;

function usedCharges(rules: Ruleset, stored: unknown): string[] {
    if (!rules.outOfCombat.persistResources) return [];

    return Object.keys(readResources(stored).charges ?? {})
        .filter((key) => key.startsWith(USE_PREFIX))
        .map((key) => key.slice(USE_PREFIX.length));
}

export function magicSpellIds(
    rules: Ruleset,
    knownSpells: readonly string[],
    stored: unknown
): string[] {
    const { payment, mana } = layersInForce(rules);

    if (weighingOf(rules) || (payment === 'mana' && mana.max !== 'slots'))
        return [...knownSpells];

    return payment === 'charges' ? usedCharges(rules, stored) : [];
}

/** Spells the slot effects may name; their levels are needed too */
export function namedSpellIds(
    rules: Ruleset,
    knownSpells: readonly string[],
    stored: unknown
): string[] {
    const { payment } = layersInForce(rules);

    if (payment === 'charges')
        return [...new Set([...knownSpells, ...usedCharges(rules, stored)])];

    if (payment !== 'copies') return [];

    return Object.keys(readResources(stored).copies ?? {}).map(
        (key) => splitCopy(key).spellId
    );
}

function namedSpells({
    levels = {},
    names = {},
    own,
}: MagicLayerInput): CastLayer['spells'] {
    const entries = Object.entries(names)
        .filter(([id]) => !own?.has(id))
        .map(([id, name]) => [id, { name, level: levels[id] ?? 0 }] as const);

    return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

// a spell an item or a trait grants brings no reserve of its own
const knows = (
    p: BattleParticipant,
    values: Readonly<Record<string, number>> = {}
): boolean =>
    (p.spellcasting.slotSpells ?? p.spellcasting.knownSpells).some(
        (id) => (values[id] ?? 0) > 0
    );

function manaPool(
    p: BattleParticipant,
    input: MagicLayerInput,
    shortKeys: readonly string[]
): AbilityPool | undefined {
    const { mana, prices, recovery } = byRank(
        input.rules,
        input.rules.magicLayers
    );

    const rows = slotRows(p.spellcasting.spellSlots);

    const priceOfRows = (list: typeof rows) =>
        list.reduce((sum, r) => sum + (prices[r.level - 1] ?? 0) * r.max, 0);

    const weighing = weighingOf(input.rules);

    // a base with weights has no slot table to read the maximum from
    const formula =
        mana.max === 'slots' ? weighing?.defaultMax : mana.max;

    const max = clamp(
        !formula
            ? priceOfRows(rows)
            : weighing || knows(p, input.levels)
              ? resolveFlat(formula, p)
              : 0,
        0,
        MAX_MANA
    );

    if (max === 0) return undefined;

    const { short, perRound, start } = recovery;

    const byRule =
        short === 'all'
            ? max
            : short === 'half'
              ? Math.floor(max / 2)
              : short === 'none'
                ? 0
                : short;

    const regain = Math.min(
        max,
        byRule + priceOfRows(rows.filter((r) => shortKeys.includes(r.key)))
    );

    return {
        label: mana.name,
        max,
        rest: regain === max ? 'short' : 'long',
        ...(regain > 0 && regain < max && { regain }),
        ...(perRound > 0 && { perRound }),
        ...(start === 'empty' && { volatile: true as const }),
    };
}

const placesByLevel = (slots: Slots): Record<string, number> =>
    slotRows(slots).reduce<Record<string, number>>(
        (acc, r) => ({ ...acc, [r.level]: (acc[r.level] ?? 0) + r.max }),
        {}
    );

/** Copies beyond the places of their level, and of spells no longer known, are dropped */
function copyPools(
    p: BattleParticipant,
    input: MagicLayerInput,
    shortKeys: readonly string[]
): Record<string, AbilityPool> {
    const rows = slotRows(p.spellcasting.spellSlots);

    const known = new Set(p.spellcasting.knownSpells);

    const taken = new Map<number, number>();

    const out: Record<string, AbilityPool> = {};

    const all = input.rules.magicLayers.recovery.short === 'all';

    for (const [key, count] of Object.entries(
        readResources(input.stored).copies ?? {}
    )) {
        const { level, spellId } = splitCopy(key);

        if (!known.has(spellId) || input.own?.has(spellId)) continue;

        const atLevel = rows.filter((r) => r.level === level);

        const places = atLevel.reduce((sum, r) => sum + r.max, 0);

        const max = Math.min(count, places - (taken.get(level) ?? 0));

        if (max <= 0) continue;

        taken.set(level, (taken.get(level) ?? 0) + max);

        const shortOnly = atLevel.every((r) => shortKeys.includes(r.key));

        out[copyKey(level, spellId)] = {
            label: '',
            max,
            rest: all || shortOnly ? 'short' : 'long',
        };
    }

    return out;
}

function chargePools(input: MagicLayerInput): Record<string, AbilityPool> {
    return Object.fromEntries(
        usedCharges(input.rules, input.stored).flatMap((id) => {
            const level = input.levels?.[id] ?? 0;

            return level > 0 && !input.own?.has(id)
                ? [[spellUseKey(id), freshPool(byRank(input.rules, input.rules.magicLayers), level)]]
                : [];
        })
    );
}

/** Marks a hero with how the campaign makes them pay for spells and gives the pools of that payment */
export function withMagicLayer(
    p: BattleParticipant,
    input: MagicLayerInput
): BattleParticipant {
    const layers = layersInForce(input.rules);

    const weighing = weighingOf(input.rules);

    // under weights only a hero who knows a spell that costs something is marked
    if (!marks(layers) || (weighing && !knows(p, input.weights))) return p;

    const { resource } = ruleSystemOf(input.rules).magic;

    const slots = p.spellcasting.spellSlots;

    const layer: CastLayer = {
        pay: layers.payment,
        prices: [...layers.prices],
        healthPrices: [...layers.healthPrices],
        shortfall: layers.shortfall,
        top: topSlotLevel(slots),
        raise: resource?.picksSlot(p) ?? false,
        ...(layers.payment === 'mana' &&
            layers.mana.max === 'slots' &&
            !weighing && { tabled: true as const }),
        ...(weighing && {
            weight: {
                perUnit: layers.weight.perUnit,
                healthPerUnit: layers.weight.healthPerUnit,
            },
            testFail: layers.weight.testFail,
        }),
        ...(layers.payment === 'copies' && { places: placesByLevel(slots) }),
    };

    const shortKeys = resource?.breatherPools ?? [];

    const spells = namedSpells(input);

    if (spells && (layer.pay === 'copies' || layer.pay === 'charges'))
        layer.spells = spells;

    const mana =
        layer.pay === 'mana' ? manaPool(p, input, shortKeys) : undefined;

    const pools: Record<string, AbilityPool> = {
        ...p.battleData.pools,
        ...(mana && { [MANA_KEY]: mana }),
        ...(layer.pay === 'copies' && copyPools(p, input, shortKeys)),
        ...(layer.pay === 'charges' && chargePools(input)),
    };

    return {
        ...p,
        spellcasting: {
            ...p.spellcasting,
            spellSlots: keepsSlots(layer.pay) ? slots : {},
            layer,
        },
        battleData: {
            ...p.battleData,
            ...(Object.keys(pools).length > 0 && { pools }),
        },
    };
}

function withManaUsed(
    p: BattleParticipant,
    used: number
): BattleParticipant {
    return {
        ...p,
        battleData: {
            ...p.battleData,
            abilityUsage: {
                ...p.battleData.abilityUsage,
                [MANA_KEY]: { battle: used, round: 0, turn: 0 },
            },
        },
    };
}

/** For the start of a battle and for joining it, after the auras */
export function drainedAtStart(p: BattleParticipant): BattleParticipant {
    const pool = p.battleData.pools?.[MANA_KEY];

    return pool?.volatile ? withManaUsed(p, pool.max) : p;
}

/** Once a round from the second one, for a participant who is up; `regenRound` keeps a new turn order from paying twice */
export function regenMagic(
    p: BattleParticipant,
    round: number
): BattleParticipant {
    const perRound = p.battleData.pools?.[MANA_KEY]?.perRound;

    if (
        !perRound ||
        round < 2 ||
        (p.battleData.regenRound ?? 0) >= round ||
        p.combatStats.status !== CombatStatus.ACTIVE
    )
        return p;

    // a maximum that dropped leaves no debt to pay off first
    const used = Math.min(
        usedOf(p, MANA_KEY),
        p.battleData.pools?.[MANA_KEY]?.max ?? 0
    );

    const next = used > 0 ? withManaUsed(p, Math.max(0, used - perRound)) : p;

    return { ...next, battleData: { ...next.battleData, regenRound: round } };
}

/** The pools spent from during the battle stay, what the sheet says about them now wins */
export function keptMagicPools(
    live: Record<string, AbilityPool> | undefined,
    fresh: Record<string, AbilityPool> | undefined
): Record<string, AbilityPool> | undefined {
    const kept = Object.entries(live ?? {}).filter(([key]) => isMagicPool(key));

    return kept.length > 0 ? { ...Object.fromEntries(kept), ...fresh } : fresh;
}
