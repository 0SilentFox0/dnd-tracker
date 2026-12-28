import { compactResources, currentHp, withHp } from './hp';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/utils/api/content-error';
import { healthSpent } from '@/lib/utils/battle/spell/pay/health';
import {
    COPY_PREFIX,
    copyKey,
    isMagicPool,
    splitCopy,
} from '@/lib/utils/battle/spell/pay/keys';
import { usedOf } from '@/lib/utils/battle/spell/pay/pool-use';
import { clamp } from '@/lib/utils/common/clamp';
import { payingScale } from '@/lib/utils/rules/magic-layers/paying-scale';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { AbilityPool, BattleParticipant } from '@/types/battle';
import type { CharacterResources } from '@/types/characters/state';

type Charges = NonNullable<CharacterResources['charges']>;

const chargeOf = (used: number, pool: AbilityPool): Charges[string] => ({
    used,
    rest: pool.rest,
    ...(pool.regain && { regain: pool.regain }),
});

/** Before a rest: what was spent recovers by the rules of today, not by those of the day it was spent */
export function restMagic(
    r: CharacterResources,
    p: BattleParticipant
): CharacterResources {
    if (!r.charges) return r;

    const charges = Object.entries(r.charges).flatMap(([key, c]) => {
        const pool = isMagicPool(key) ? p.battleData.pools?.[key] : undefined;

        if (!pool) return [[key, c] as const];

        return pool.volatile
            ? []
            : [[key, chargeOf(Math.min(c.used, pool.max), pool)] as const];
    });

    return { ...r, charges: Object.fromEntries(charges) };
}

/** The size of a pool as the locked sheet allows it: copies may have been re-prepared since the plan */
function lockedMax(r: CharacterResources, key: string, pool: AbilityPool) {
    return key.startsWith(COPY_PREFIX)
        ? Math.min(pool.max, r.copies?.[key.slice(COPY_PREFIX.length)] ?? 0)
        : pool.max;
}

/** Only a scale kept between battles is paid with outside one; another costs nothing there */
export function outOfBattle(
    p: BattleParticipant,
    rules: Partial<Pick<Ruleset, 'scales' | 'magicLayers'>>
): BattleParticipant {
    const { layer } = p.spellcasting;

    const paying = layer?.pay === 'scale' ? payingScale(rules) : undefined;

    if (!layer || !paying || paying.scale.keep === 'always') return p;

    return {
        ...p,
        spellcasting: {
            ...p.spellcasting,
            layer: {
                ...layer,
                prices: layer.prices.map(() => 0),
                ...(layer.weight && {
                    weight: { ...layer.weight, perUnit: 0 },
                }),
            },
        },
    };
}

/** The write of a scale payment: the difference goes onto the sheet of today; `planned` is the one the cast was planned on */
export function scalesAfterCast(
    before: BattleParticipant,
    after: BattleParticipant,
    r: CharacterResources,
    planned: CharacterResources = r
): CharacterResources {
    const changes = Object.entries(after.battleData.scales ?? {}).flatMap(
        ([id, { value, min, max }]) => {
            const from = before.battleData.scales?.[id]?.value ?? value;

            if (value === from) return [];

            const next = (r.scales?.[id] ?? from) + value - from;

            // a passive bonus may sit between the sheet and the battle number; another write is a conflict
            if (
                (next < min || next > max) &&
                r.scales?.[id] !== planned.scales?.[id]
            )
                throw new ContentError(API_ERRORS.MAGIC_POOL_CHANGED, 409);

            return [[id, clamp(next, min, max)] as const];
        }
    );

    return changes.length
        ? { ...r, scales: { ...r.scales, ...Object.fromEntries(changes) } }
        : r;
}

/** Adds what a cast outside battle paid to the current sheet; 409 when the sheet no longer holds it. Slots are counted apart */
export function resourcesAfterCast(
    before: BattleParticipant,
    after: BattleParticipant,
    r: CharacterResources,
    planned?: CharacterResources
): CharacterResources {
    const changed = () =>
        new ContentError(API_ERRORS.MAGIC_POOL_CHANGED, 409);

    const charges: Charges = { ...r.charges };

    let spentFromPools = false;

    for (const [key, pool] of Object.entries(after.battleData.pools ?? {})) {
        if (!isMagicPool(key) || pool.volatile) continue;

        const spent = usedOf(after, key) - usedOf(before, key);

        if (spent <= 0) continue;

        const used = (charges[key]?.used ?? 0) + spent;

        if (used > lockedMax(r, key, pool)) throw changed();

        charges[key] = chargeOf(used, pool);
        spentFromPools = true;
    }

    const next = scalesAfterCast(
        before,
        after,
        spentFromPools ? { ...r, charges } : r,
        planned
    );

    const cost = healthSpent(before, after);

    if (cost <= 0) return next;

    const { maxHp } = before.combatStats;

    const hp = currentHp(r, maxHp);

    if (hp <= cost) throw changed();

    return withHp(next, hp - cost, maxHp);
}

export interface CopiesContext {
    /** Places for copies by copy level */
    capacity: Record<string, number>;
    known: readonly string[];
    /** Spell levels by id */
    levels: Readonly<Record<string, number>>;
    /** A copy may sit above the level of its spell */
    raise: boolean;
}

export function editCopies(
    r: CharacterResources,
    copies: Record<string, number>,
    { capacity, known, levels, raise }: CopiesContext
): CharacterResources {
    const next = Object.fromEntries(
        Object.entries(copies).filter(([, count]) => count > 0)
    );

    const taken: Record<string, number> = {};

    for (const [key, count] of Object.entries(next)) {
        const { level, spellId } = splitCopy(key);

        const own = levels[spellId] ?? 0;

        const fits = raise ? level >= own : level === own;

        if (!known.includes(spellId) || own <= 0 || !fits)
            throw new ContentError(API_ERRORS.MAGIC_COPIES_UNKNOWN_SPELL, 422);

        taken[level] = (taken[level] ?? 0) + count;

        if (taken[level] > (capacity[level] ?? 0))
            throw new ContentError(
                API_ERRORS.MAGIC_COPIES_OVER_CAPACITY,
                422,
                undefined,
                { level }
            );
    }

    // a spell the hero no longer knows may be dropped, spent or not
    for (const key of Object.keys(r.copies ?? {})) {
        const { level, spellId } = splitCopy(key);

        const used = r.charges?.[copyKey(level, spellId)]?.used ?? 0;

        if (known.includes(spellId) && used > (next[key] ?? 0))
            throw new ContentError(API_ERRORS.MAGIC_COPIES_BELOW_SPENT, 422);
    }

    return compactResources({ ...r, copies: next });
}
