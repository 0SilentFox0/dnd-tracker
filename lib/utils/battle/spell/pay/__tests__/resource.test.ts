import { describe, expect, it } from 'vitest';

import { castChoice, priceOf } from '../choice';
import { healthSpent } from '../health';
import { copyKey, MANA_KEY, spellUseKey } from '../keys';
import { castResourceOf, manaLeft } from '../resource';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ParticipantSourceType } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    DEFAULT_PRICES,
    MAGIC_LAYERS_DEFAULTS,
} from '@/lib/utils/rules/magic-layers/defaults';
import { parseRules } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

const rules = parseRules({ system: { key: 'dnd5e' } });

const layerOf = (patch: Partial<CastLayer>): CastLayer => ({
    pay: 'mana',
    prices: [...DEFAULT_PRICES],
    healthPrices: [...DEFAULT_PRICES],
    shortfall: 'refuse',
    top: 9,
    raise: false,
    ...patch,
});

interface Sheet {
    mana?: number;
    hp?: number;
    copies?: Record<string, number>;
}

function hero(patch: Partial<CastLayer>, sheet: Sheet = {}): BattleParticipant {
    const p = makeParticipant({ id: 'c', hp: sheet.hp ?? 20 });

    const pool = (max: number) => ({ label: '', max, rest: 'long' as const });

    return {
        ...p,
        spellcasting: {
            ...p.spellcasting,
            knownSpells: ['bolt', 'ward'],
            layer: layerOf(patch),
        },
        battleData: {
            ...p.battleData,
            pools: {
                ...(sheet.mana !== undefined && {
                    [MANA_KEY]: pool(sheet.mana),
                }),
                ...Object.fromEntries(
                    Object.entries(sheet.copies ?? {}).map(([key, n]) => [
                        key,
                        pool(n),
                    ])
                ),
            },
        },
    };
}

const resourceOf = (p: BattleParticipant) => {
    const resource = castResourceOf(rules, p, null);

    if (!resource) throw new Error('no resource');

    return resource;
};

const choice = (level: number, slotKey?: string, spellId = 'bolt') =>
    castChoice(rules, { id: spellId, level }, slotKey);

/** A hero who can pay exactly `level`, with `short` units missing */
const PAYMENTS = {
    mana: (level: number, short: number) =>
        hero({ pay: 'mana' }, { mana: DEFAULT_PRICES[level - 1]! - short }),
    copies: (level: number, short: number) =>
        hero({ pay: 'copies' }, { copies: { [copyKey(level, 'bolt')]: 1 - short } }),
    charges: (level: number, short: number) => {
        const p = hero({ pay: 'charges' });

        const uses = MAGIC_LAYERS_DEFAULTS.charges.uses[level - 1]!;

        p.battleData.abilityUsage = {
            [spellUseKey('bolt')]: {
                battle: uses - 1 + short,
                round: 0,
                turn: 0,
            },
        };

        return p;
    },
    health: (level: number, short: number) =>
        hero({ pay: 'health' }, { hp: DEFAULT_PRICES[level - 1]! + 1 - short }),
};

describe.each(Object.entries(PAYMENTS))('payment %s', (_, make) => {
    it.each([1, 3, 9])('pays level %i exactly once', (level) => {
        const caster = make(level, 0);

        const resource = resourceOf(caster);

        expect(resource.canCast(caster, choice(level))).toEqual({ ok: true });

        const after = resource.spend(caster, choice(level));

        expect(resource.canCast(after, choice(level)).ok).toBe(false);
        expect(
            resource.paidLevel?.(caster, after, choice(level))?.level
        ).toBe(level);
    });

    it.each([1, 3, 9])('refuses level %i one unit short', (level) => {
        const caster = make(level, 1);

        expect(resourceOf(caster).canCast(caster, choice(level))).toMatchObject(
            { ok: false, error: API_ERRORS.CAST_NOT_ENOUGH }
        );
    });

    it('asks nothing for a cantrip', () => {
        const caster = make(1, 1);

        const resource = resourceOf(caster);

        expect(resource.canCast(caster, choice(0))).toEqual({ ok: true });
        expect(resource.spend(caster, choice(0))).toBe(caster);
    });
});

describe('castResourceOf', () => {
    const system = ruleSystemOf(rules).magic.resource;

    it('is the system resource itself without a mark', () => {
        expect(castResourceOf(rules, makeParticipant({ id: 'c' }), null)).toBe(
            system
        );
    });

    it('never marks a creature', () => {
        const unit = hero({ pay: 'mana' });

        unit.basicInfo.sourceType = ParticipantSourceType.UNIT;

        expect(castResourceOf(rules, unit, null)).toBe(system);
    });

    it('lets a free payment through', () => {
        const caster = hero({ pay: 'none' });

        expect(resourceOf(caster).canCast(caster, choice(9))).toEqual({
            ok: true,
        });
        expect(resourceOf(caster).spend(caster, choice(9))).toBe(caster);
    });

    it('refuses a scale until a scale can pay', () => {
        const caster = hero({ pay: 'scale' });

        const resource = resourceOf(caster);

        expect(resource.canCast(caster, choice(1))).toMatchObject({
            ok: false,
            shortage: { unit: 'scale', need: 2, have: 0 },
        });
        expect(resource.canCast(caster, choice(0))).toEqual({ ok: true });
        expect(resource.options?.(caster, choice(1))).toEqual([]);
    });
});

describe('mana', () => {
    it('offers higher levels up to the top only when the cast may be raised', () => {
        const keys = (raise: boolean) => {
            const caster = hero({ raise, top: 3 }, { mana: 30 });

            return resourceOf(caster)
                .options?.(caster, choice(2))
                .map((o) => o.key);
        };

        expect(keys(false)).toEqual(['pay:2']);
        expect(keys(true)).toEqual(['pay:2', 'pay:3']);
    });

    it('takes the price of the picked level and nothing above the top', () => {
        const caster = hero({ raise: true, top: 3 }, { mana: 30 });

        const resource = resourceOf(caster);

        expect(resource.canCast(caster, choice(1, 'pay:3'))).toEqual({
            ok: true,
            castLevel: 3,
        });
        expect(resource.canCast(caster, choice(1, 'pay:4')).ok).toBe(false);
        expect(resource.canCast(caster, choice(2, 'pay:1')).ok).toBe(false);
        expect(resource.canCast(caster, choice(1, 'hp:1')).ok).toBe(false);
        expect(
            manaLeft(resource.spend(caster, choice(1, 'pay:3')))
        ).toEqual({ current: 25, max: 30 });
    });

    it('has nothing to cast with below the cheapest price', () => {
        const low = hero({}, { mana: 1 });

        expect(resourceOf(low).hasAvailable(low)).toBe(false);
        expect(manaLeft(hero({}))).toBeNull();
    });

    it('prices by the level', () => {
        expect(priceOf(layerOf({}), choice(1), 3)).toEqual({
            pay: 5,
            health: 5,
        });
        expect(priceOf(layerOf({}), choice(0), 0)).toEqual({
            pay: 0,
            health: 0,
        });
    });
});

describe('copies', () => {
    it('does not pay with a copy of another spell', () => {
        const caster = hero(
            { pay: 'copies' },
            { copies: { [copyKey(1, 'ward')]: 2 } }
        );

        const resource = resourceOf(caster);

        expect(resource.canCast(caster, choice(1)).ok).toBe(false);
        expect(resource.spend(caster, choice(1))).toBe(caster);
        expect(resource.remaining?.(caster)).toBe(2);
    });
});

describe('charges', () => {
    it('creates the pool of the spell with its first spend', () => {
        const caster = hero({ pay: 'charges', raise: true });

        const after = resourceOf(caster).spend(caster, choice(1));

        expect(after.battleData.pools?.[spellUseKey('bolt')]).toEqual({
            label: '',
            max: 3,
            rest: 'long',
        });
        expect(after.battleData.abilityUsage?.[spellUseKey('bolt')]?.battle).toBe(1);
        expect(resourceOf(caster).remaining?.(after)).toBe(
            (resourceOf(caster).remaining?.(caster) ?? 0) - 1
        );
        expect(
            resourceOf(caster).options?.(after, choice(1)).map((o) => o.key)
        ).toEqual(['pay:1']);
    });
});

describe('health', () => {
    const payer = (hp: number) =>
        hero(
            { pay: 'health', healthPrices: [6, 6, 6, 6, 6, 6, 6, 6, 6] },
            { hp }
        );

    it('refuses at the price and leaves 1 HP just above it', () => {
        const short = payer(6);

        expect(resourceOf(short).canCast(short, choice(1)).ok).toBe(false);

        const caster = payer(7);

        const after = resourceOf(caster).spend(caster, choice(1));

        expect(after.combatStats.currentHp).toBe(1);
        expect(healthSpent(caster, after)).toBe(6);
    });

    it('never takes the last HP when the spell itself wounded the caster', () => {
        const caster = payer(3);

        expect(
            resourceOf(caster).spend(caster, choice(1)).combatStats.currentHp
        ).toBe(1);
    });
});

describe('health on a shortfall', () => {
    const caster = hero({ shortfall: 'health' }, { mana: 1, hp: 20 });

    const resource = resourceOf(caster);

    it('takes health only when it is asked for', () => {
        expect(resource.canCast(caster, choice(1)).ok).toBe(false);
        expect(resource.slotKeyFor(caster, 1)).toBeUndefined();
        expect(
            resource.spend(caster, choice(1)).combatStats.currentHp
        ).toBe(20);

        const after = resource.spend(caster, choice(1, 'hp:1'));

        expect(after.combatStats.currentHp).toBe(18);
        expect(manaLeft(after)?.current).toBe(1);
        expect(resource.picksSlot(caster)).toBe(true);
        expect(resource.options?.(caster, choice(1)).map((o) => o.key)).toEqual(
            ['hp:1']
        );
        expect(resource.hasAvailable(caster)).toBe(true);
    });

    it('wraps the slots of the system', () => {
        const slots = hero({ pay: 'system', shortfall: 'health' });

        slots.spellcasting.spellSlots = { '1': { max: 1, current: 1 } };

        const wrapped = resourceOf(slots);

        expect(
            wrapped.spend(slots, choice(1)).spellcasting.spellSlots['1']?.current
        ).toBe(0);

        const byHealth = wrapped.spend(slots, choice(1, 'hp:1'));

        expect(byHealth.spellcasting.spellSlots['1']?.current).toBe(1);
        expect(byHealth.combatStats.currentHp).toBe(18);
    });
});
