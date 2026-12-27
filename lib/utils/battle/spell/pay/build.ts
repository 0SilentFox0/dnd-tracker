import { copyKey, isMagicPool, MANA_KEY, useKey } from './keys';

import { CombatStatus } from '@/lib/constants/battle';
import { resolveFlat } from '@/lib/utils/abilities/engine/core/formula/amount';
import { readResources } from '@/lib/utils/characters/resources/schema';
import { clamp } from '@/lib/utils/common/clamp';
import { type MagicLayersRules,MAX_MANA } from '@/lib/utils/rules/magic-layers/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AbilityPool, BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

type Slots = BattleParticipant['spellcasting']['spellSlots'];

/** Spell levels by id; needed only for the ids `magicSpellIds` asks for */
export type SpellLevels = Readonly<Record<string, number>>;

export interface MagicLayerInput {
    rules: Ruleset;
    /** The raw `resources` of the sheet: prepared copies are read even when nothing is kept between battles */
    stored: unknown;
    levels?: SpellLevels;
    names?: Readonly<Record<string, string>>;
}

const marks = (l: MagicLayersRules): boolean =>
    l.payment !== 'system' || l.shortfall !== 'refuse' || l.roll !== null;

/** These payments still read or keep the slots */
const keepsSlots = (pay: CastLayer['pay']) =>
    pay === 'system' || pay === 'scale';

const slotRows = (slots: Slots) =>
    Object.entries(slots).map(([key, s]) => ({
        key,
        level: s.level ?? Number(key),
        max: s.max,
    }));

function usedCharges(rules: Ruleset, stored: unknown): string[] {
    if (!rules.outOfCombat.persistResources) return [];

    // not a hook, the name of the contract only looks like one
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const prefix = useKey('');

    return Object.keys(readResources(stored).charges ?? {})
        .filter((key) => key.startsWith(prefix))
        .map((key) => key.slice(prefix.length));
}

export function magicSpellIds(
    rules: Ruleset,
    knownSpells: readonly string[],
    stored: unknown
): string[] {
    const { payment, mana } = rules.magicLayers;

    if (payment === 'mana' && mana.max !== 'slots') return [...knownSpells];

    return payment === 'charges' ? usedCharges(rules, stored) : [];
}

/** Spells the slot effects may name; their levels are needed too */
export function namedSpellIds(
    rules: Ruleset,
    knownSpells: readonly string[],
    stored: unknown
): string[] {
    const { payment } = rules.magicLayers;

    if (payment === 'charges')
        return [...new Set([...knownSpells, ...usedCharges(rules, stored)])];

    if (payment !== 'copies') return [];

    return Object.keys(readResources(stored).copies ?? {}).map((key) =>
        key.slice(key.indexOf(':') + 1)
    );
}

function namedSpells({
    levels = {},
    names = {},
}: MagicLayerInput): CastLayer['spells'] {
    const entries = Object.entries(names).map(
        ([id, name]) => [id, { name, level: levels[id] ?? 0 }] as const
    );

    return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

/** The pool of the uses of one spell, also for the first spend in battle */
export function usePool(layers: MagicLayersRules, level: number): AbilityPool {
    const { uses, per } = layers.charges;

    return {
        label: '',
        max: uses[level - 1] ?? 0,
        ...(per === 'battle'
            ? { rest: null, volatile: true as const }
            : { rest: per }),
    };
}

function manaPool(
    p: BattleParticipant,
    input: MagicLayerInput,
    shortKeys: readonly string[]
): AbilityPool | undefined {
    const { mana, prices, recovery } = input.rules.magicLayers;

    const rows = slotRows(p.spellcasting.spellSlots);

    const priceOfRows = (list: typeof rows) =>
        list.reduce((sum, r) => sum + (prices[r.level - 1] ?? 0) * r.max, 0);

    const knowsLeveled = () =>
        p.spellcasting.knownSpells.some((id) => (input.levels?.[id] ?? 0) > 0);

    const max = clamp(
        mana.max === 'slots'
            ? priceOfRows(rows)
            : knowsLeveled()
              ? resolveFlat(mana.max, p)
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
        const [head, ...tail] = key.split(':');

        const level = Number(head);

        const spellId = tail.join(':');

        if (!known.has(spellId)) continue;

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

            return level > 0
                ? [[useKey(id), usePool(input.rules.magicLayers, level)]]
                : [];
        })
    );
}

/** Marks a hero with how the campaign makes them pay for spells and gives the pools of that payment */
export function withMagicLayer(
    p: BattleParticipant,
    input: MagicLayerInput
): BattleParticipant {
    const layers = input.rules.magicLayers;

    if (!marks(layers)) return p;

    const { resource } = ruleSystemOf(input.rules).magic;

    const slots = p.spellcasting.spellSlots;

    const layer: CastLayer = {
        pay: layers.payment,
        prices: [...layers.prices],
        healthPrices: [...layers.healthPrices],
        shortfall: layers.shortfall,
        top: Math.max(0, ...slotRows(slots).map((r) => r.level)),
        raise: resource?.picksSlot(p) ?? false,
        ...(layers.payment === 'mana' &&
            layers.mana.max === 'slots' && { tabled: true as const }),
        ...(layers.payment === 'copies' && { places: placesByLevel(slots) }),
    };

    const shortKeys = resource?.shortRestPools ?? [];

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

/** A bonus of slots: slots where they are kept, their price on a maximum of mana taken from the table */
export function addSlots(
    p: BattleParticipant,
    levels: readonly number[],
    flat: number
): BattleParticipant {
    const { layer } = p.spellcasting;

    if (!layer || keepsSlots(layer.pay)) {
        const slots = { ...p.spellcasting.spellSlots };

        for (const level of levels) {
            const s = slots[String(level)] ?? { max: 0, current: 0 };

            slots[String(level)] = {
                max: s.max + flat,
                current: s.current + flat,
            };
        }

        return {
            ...p,
            spellcasting: { ...p.spellcasting, spellSlots: slots },
        };
    }

    if (!layer.tabled) return p;

    const price = levels.reduce(
        (sum, level) => sum + (layer.prices[level - 1] ?? 0),
        0
    );

    const pool = p.battleData.pools?.[MANA_KEY] ?? {
        label: '',
        max: 0,
        rest: 'long' as const,
    };

    const max = clamp(pool.max + price * flat, 0, MAX_MANA);

    if (max === 0 && !p.battleData.pools?.[MANA_KEY]) return p;

    return {
        ...p,
        spellcasting: {
            ...p.spellcasting,
            layer: {
                ...layer,
                top: flat > 0 ? Math.max(layer.top, ...levels) : layer.top,
            },
        },
        battleData: {
            ...p.battleData,
            pools: { ...p.battleData.pools, [MANA_KEY]: { ...pool, max } },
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

    const used = p.battleData.abilityUsage?.[MANA_KEY]?.battle ?? 0;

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
