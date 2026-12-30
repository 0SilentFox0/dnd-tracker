import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { withMagicLayer } from '@/lib/utils/battle/spell/pay/build';
import { castChoice } from '@/lib/utils/battle/spell/pay/choice';
import { copyKey, MANA_KEY, spellUseKey } from '@/lib/utils/battle/spell/pay/keys';
import { returnToPool } from '@/lib/utils/battle/spell/pay/pool-use';
import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import {
    applyBattleResult,
    applyCharacterResources,
} from '@/lib/utils/characters/resources/battle';
import { editResources } from '@/lib/utils/characters/resources/edit';
import {
    editCopies,
    resourcesAfterCast,
    restMagic,
} from '@/lib/utils/characters/resources/magic';
import { ownerMayEdit } from '@/lib/utils/characters/resources/owner-edit';
import {
    applyRest,
    sessionCharges,
} from '@/lib/utils/characters/resources/rest';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { CharacterResources } from '@/types/characters/state';

type Slots = BattleParticipant['spellcasting']['spellSlots'];

const withLayers = (
    layers: Partial<MagicLayersRules>,
    recovery: Partial<MagicLayersRules['recovery']> = {}
): Ruleset => ({
    ...DEFAULT_RULES,
    outOfCombat: { ...DEFAULT_RULES.outOfCombat, persistResources: true },
    magicLayers: {
        ...DEFAULT_RULES.magicLayers,
        ...layers,
        recovery: { ...DEFAULT_RULES.magicLayers.recovery, ...recovery },
    },
});

const slot = (max: number, level?: number) => ({
    max,
    current: max,
    ...(level && { level }),
});

const WIZARD_5: Slots = { '1': slot(4), '2': slot(3), '3': slot(2) };

const build = (
    rules: Ruleset,
    stored: CharacterResources = {},
    slots: Slots = WIZARD_5
): BattleParticipant => {
    const p = makeParticipant({ id: 'h' });

    const hero: BattleParticipant = {
        ...p,
        abilities: { ...p.abilities, damageModel: '5e' },
        combatStats: { ...p.combatStats, maxHp: 30, currentHp: 30 },
        spellcasting: {
            ...p.spellcasting,
            spellSlots: slots,
            knownSpells: ['s1', 's3'],
        },
    };

    return applyCharacterResources(
        withMagicLayer(hero, { rules, stored, levels: { s1: 1, s3: 3 } }),
        { resources: stored, inspiration: null },
        rules
    );
};

const cast = (
    rules: Ruleset,
    p: BattleParticipant,
    level: number,
    slotKey?: string
) => {
    const choice = castChoice(rules, { id: `s${level}`, level }, slotKey);

    return castResourceOf(rules, p, null)?.spend(p, choice) ?? p;
};

const usedMana = (p: BattleParticipant) =>
    p.battleData.abilityUsage?.[MANA_KEY]?.battle ?? 0;

const rest = (
    kind: 'short' | 'long',
    rules: Ruleset,
    r: CharacterResources
) =>
    applyRest(kind, restMagic(r, build(rules, r)), {
        rest: ruleSystemOf(rules).rest,
        rules,
        classes: [],
    });

describe('mana on the sheet', () => {
    const rules = withLayers({ payment: 'mana' });

    it('goes from battle to sheet and back, slots spent before untouched', () => {
        const stored: CharacterResources = { slotsSpent: { '1': 2 } };

        const fought = cast(rules, build(rules, stored), 3);

        const after = applyBattleResult(stored, fought, rules);

        expect(after.slotsSpent).toEqual({ '1': 2 });
        expect(after.charges?.[MANA_KEY]?.used).toBe(usedMana(fought));
        expect(usedMana(build(rules, after))).toBe(usedMana(fought));
        // completing again after a rollback of the battle
        expect(applyBattleResult(after, fought, rules)).toEqual(after);
    });

    it('does not store a reserve that starts empty', () => {
        const empty = withLayers({ payment: 'mana' }, { start: 'empty' });

        const after = applyBattleResult(
            {},
            cast(empty, build(empty), 1),
            empty
        );

        expect(after.charges?.[MANA_KEY]).toBeUndefined();
    });

    it.each([
        ['none', 'short', 10],
        ['all', 'short', undefined],
        ['half', 'short', undefined],
        [4, 'short', 6],
        ['none', 'long', undefined],
    ] as const)('recovery %s, %s rest', (short, kind, left) => {
        const by = withLayers({ payment: 'mana' }, { short });

        const r = { charges: { [MANA_KEY]: { used: 10, rest: 'long' as const } } };

        expect(rest(kind, by, r).charges?.[MANA_KEY]?.used).toBe(left);
    });

    it('a short rest gives back the pact share on top of the rule', () => {
        const by = withLayers({ payment: 'mana' }, { short: 'none' });

        const r = { charges: { [MANA_KEY]: { used: 10, rest: 'long' as const } } };

        const hero = build(by, r, { pact: slot(2, 3) });

        const rested = applyRest('short', restMagic(r, hero), {
            rest: ruleSystemOf(by).rest,
            rules: by,
            classes: [],
        });

        expect(rested.charges?.[MANA_KEY]).toBeUndefined();
    });

    it('recovers from the maximum of today, not from a larger spend', () => {
        const by = withLayers({ payment: 'mana' }, { short: 10 });

        const r = {
            charges: { [MANA_KEY]: { used: 34, rest: 'long' as const } },
        };

        expect(rest('short', by, r).charges?.[MANA_KEY]?.used).toBe(17);
        expect(returnToPool(build(by, r), MANA_KEY, 3).battleData.abilityUsage)
            .toMatchObject({ [MANA_KEY]: { battle: 24 } });
        // only reading it rewrites nothing
        expect(usedMana(build(by, r))).toBe(34);
    });

    it('restamps a spend made under another rule', () => {
        const by = withLayers({ payment: 'mana' }, { short: 'all' });

        const r = {
            charges: {
                [MANA_KEY]: { used: 10, rest: 'long' as const, regain: 1 },
            },
        };

        expect(rest('short', by, r).charges?.[MANA_KEY]).toBeUndefined();
    });

    it('is not given back by a new session of a base without rests', () => {
        const r = { charges: { [MANA_KEY]: { used: 3, rest: 'long' as const } } };

        expect(sessionCharges(r).charges).toEqual(r.charges);
    });
});

describe('rests keep the prepared copies', () => {
    const rules = withLayers({ payment: 'copies' });

    const stored: CharacterResources = {
        copies: { '3:s3': 2 },
        charges: { [copyKey(3, 's3')]: { used: 1, rest: 'long' } },
    };

    it('long rest and reset', () => {
        const rested = rest('long', rules, stored);

        expect(rested.copies).toEqual({ '3:s3': 2 });
        expect(rested.charges).toBeUndefined();
        expect(editResources(stored, { reset: true }).copies).toEqual(
            stored.copies
        );
    });

    it('the places are marked on the hero', () => {
        expect(build(rules, stored).spellcasting.layer?.places).toEqual({
            '1': 4,
            '2': 3,
            '3': 2,
        });
    });
});

describe('a cast outside battle', () => {
    it('adds the price to the sheet, 409 when the sheet changed', () => {
        const rules = withLayers({ payment: 'mana' });

        const before = build(rules);

        const after = cast(rules, before, 3, 'pay:3');

        const next = resourcesAfterCast(before, after, {});

        expect(next.charges?.[MANA_KEY]?.used).toBe(usedMana(after));
        expect(() =>
            resourcesAfterCast(before, after, {
                charges: { [MANA_KEY]: { used: 25, rest: 'long' } },
            })
        ).toThrow(API_ERRORS.MAGIC_POOL_CHANGED);
    });

    it('pays health off the current sheet and never to zero', () => {
        const rules = withLayers({ payment: 'health' });

        const before = build(rules);

        const after = cast(rules, before, 1, 'hp:1');

        const cost = before.combatStats.currentHp - after.combatStats.currentHp;

        expect(cost).toBeGreaterThan(0);
        expect(resourcesAfterCast(before, after, {}).hp).toBe(30 - cost);
        expect(() =>
            resourcesAfterCast(before, after, { hp: cost })
        ).toThrow(API_ERRORS.MAGIC_POOL_CHANGED);
    });

    it('a copy re-prepared away is refused', () => {
        const rules = withLayers({ payment: 'copies' });

        const stored = { copies: { '3:s3': 1 } };

        const before = build(rules, stored);

        const after = cast(rules, before, 3, 'pay:3');

        expect(
            resourcesAfterCast(before, after, stored).charges?.[
                copyKey(3, 's3')
            ]?.used
        ).toBe(1);
        expect(() => resourcesAfterCast(before, after, {})).toThrow(
            API_ERRORS.MAGIC_POOL_CHANGED
        );
    });
});

describe('editCopies', () => {
    const ctx = {
        capacity: { '1': 2, '3': 1 },
        known: ['s1', 's3'],
        levels: { s1: 1, s3: 3 },
        raise: true,
    };

    it('replaces the list and drops zeroes', () => {
        expect(
            editCopies({ copies: { '1:s1': 2 } }, { '3:s1': 1, '1:s1': 0 }, ctx)
                .copies
        ).toEqual({ '3:s1': 1 });
    });

    it.each([
        [{ '1:s1': 3 }, API_ERRORS.MAGIC_COPIES_OVER_CAPACITY],
        [{ '1:other': 1 }, API_ERRORS.MAGIC_COPIES_UNKNOWN_SPELL],
        [{ '1:s3': 1 }, API_ERRORS.MAGIC_COPIES_UNKNOWN_SPELL],
    ])('refuses %o', (copies, error) => {
        expect(() => editCopies({}, copies, ctx)).toThrow(error);
    });

    it('refuses a raised copy where levels are not raised', () => {
        expect(() =>
            editCopies({}, { '3:s1': 1 }, { ...ctx, raise: false })
        ).toThrow(API_ERRORS.MAGIC_COPIES_UNKNOWN_SPELL);
    });

    it('keeps what is spent', () => {
        const r: CharacterResources = {
            copies: { '1:s1': 2 },
            charges: { [copyKey(1, 's1')]: { used: 2, rest: 'long' } },
        };

        expect(() => editCopies(r, { '1:s1': 1 }, ctx)).toThrow(
            API_ERRORS.MAGIC_COPIES_BELOW_SPENT
        );
    });
});

describe('who edits the reserves', () => {
    it('the owner edits copies and magic charges only', () => {
        expect(ownerMayEdit({ copies: {} })).toBe(true);
        expect(
            ownerMayEdit({ charges: { [MANA_KEY]: 1, [spellUseKey('s1')]: 0 } })
        ).toBe(true);
        expect(ownerMayEdit({ charges: { 'class:surge': 0 } })).toBe(false);
    });
});
