import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { ParticipantSourceType } from '@/lib/constants/battle';
import { textOf } from '@/lib/i18n/test/text';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type { Effect } from '@/lib/utils/abilities/schema';
import { withMagicLayer } from '@/lib/utils/battle/spell/pay/build';
import { copyKey, MANA_KEY, spellUseKey } from '@/lib/utils/battle/spell/pay/keys';
import { manaLeft } from '@/lib/utils/battle/spell/pay/mana';
import { restAbilityOutcome } from '@/lib/utils/characters/resources/rest-abilities';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { MAGIC_PAYMENTS } from '@/lib/utils/rules/magic-layers/schema';
import {
    applyArcaneRecovery,
    type ArcaneRecoveryOffer,
    arcaneRecoveryOffer,
} from '@/systems/d20/rules/rest/arcane-recovery';
import type { BattleParticipant } from '@/types/battle';
import type { CharacterResources } from '@/types/characters/state';

const rulesFor = (
    payment: Ruleset['magicLayers']['payment']
): Ruleset => ({
    ...DEFAULT_RULES,
    magicLayers: { ...DEFAULT_RULES.magicLayers, payment },
});

const slot = (max: number) => ({ max, current: max });

const STORED = { copies: { '1:a': 2, '3:b': 1 } };

const hero = (payment: Ruleset['magicLayers']['payment']) => {
    const p = makeParticipant({ id: 'e' });

    return withMagicLayer(
        {
            ...p,
            abilities: { ...p.abilities, damageModel: '5e' },
            spellcasting: {
                ...p.spellcasting,
                spellSlots: { '1': slot(4), '2': slot(3), '3': slot(2) },
                knownSpells: ['a', 'b'],
            },
        },
        {
            rules: rulesFor(payment),
            stored: STORED,
            levels: { a: 1, b: 3 },
            names: { a: 'Shield', b: 'Fireball' },
        }
    );
};

const creature = (): BattleParticipant => {
    const p = makeParticipant({ id: 'e' });

    return {
        ...p,
        basicInfo: {
            ...p.basicInfo,
            sourceType: ParticipantSourceType.UNIT,
        },
        spellcasting: {
            ...p.spellcasting,
            spellSlots: { universal: slot(3) },
        },
    };
};

const run = (
    target: BattleParticipant,
    effect: Record<string, unknown>,
    payment: Ruleset['magicLayers']['payment'] = 'mana'
) => {
    const ability = resolved({
        trigger: { event: 'hit', role: 'attacker' },
        effects: [{ ...effect, target: 'eventTarget' } as Effect],
    });

    const r = runAbilities(
        [makeParticipant({ id: 'a', abilities: [ability] }), target],
        {
            type: 'hit',
            actorId: 'a',
            targetId: 'e',
            attackKind: 'melee',
            damage: 6,
        },
        { round: 1, rng: seq(0), rules: rulesFor(payment) }
    );

    return {
        p: r.participants[1],
        log: r.messages.map((m) => textOf(m)).join('\n'),
    };
};

const drain = { kind: 'drainSpellSlot', count: 1 };

const restore = { kind: 'restoreSpellSlot', count: 1 };

const change = (op: 'add' | 'subtract', amount: number) => ({
    kind: 'changeMana',
    op,
    amount,
});

const usedOf = (p: BattleParticipant, key: string) =>
    p.battleData.abilityUsage?.[key]?.battle ?? 0;

describe('slot effects on a creature', () => {
    it('still move the universal counter, changeMana does nothing', () => {
        const drained = run(creature(), drain).p;

        expect(drained.spellcasting.spellSlots.universal.current).toBe(2);

        const r = run(drained, change('subtract', 10));

        expect(r.p).toEqual(drained);
        expect(r.log).toContain('запас істоти рахується закляттями');
    });
});

describe('mana', () => {
    // 4×2 + 3×3 + 2×5
    const full = 27;

    it('drains the price of the highest level it covers', () => {
        const r = run(hero('mana'), drain);

        expect(manaLeft(r.p)?.current).toBe(full - 5);
        expect(r.log).toContain('27 → 22');
    });

    it('restores the price of level 1, never above the maximum', () => {
        const spent = run(hero('mana'), change('subtract', 10)).p;

        expect(manaLeft(run(spent, restore).p)?.current).toBe(full - 8);
        expect(manaLeft(run(hero('mana'), restore).p)?.current).toBe(full);
    });

    it('changeMana stops at zero and at the maximum', () => {
        expect(manaLeft(run(hero('mana'), change('subtract', 99)).p)?.current)
            .toBe(0);
        expect(manaLeft(run(hero('mana'), change('add', 99)).p)?.current).toBe(
            full
        );
    });

    it('says that a hero without mana has none', () => {
        expect(run(hero('copies'), change('add', 3), 'copies').log).toContain(
            'немає мани'
        );
    });
});

describe('copies and charges', () => {
    it('drain the highest copy and restore the lowest spent one', () => {
        const drained = run(hero('copies'), drain, 'copies');

        expect(usedOf(drained.p, copyKey(3, 'b'))).toBe(1);
        expect(drained.log).toContain('Fireball');

        const both = run(drained.p, { ...drain, count: 1 }, 'copies').p;

        const back = run(both, restore, 'copies').p;

        expect(usedOf(back, copyKey(1, 'a'))).toBe(0);
        expect(usedOf(back, copyKey(3, 'b'))).toBe(1);
    });

    it('drain a charge of the highest level and give back the lowest', () => {
        const drained = run(hero('charges'), drain, 'charges');

        expect(usedOf(drained.p, spellUseKey('b'))).toBe(1);
        expect(drained.log).toContain('Fireball');

        const back = run(drained.p, restore, 'charges').p;

        expect(usedOf(back, spellUseKey('b'))).toBe(0);
    });
});

describe('every payment', () => {
    it('takes every slot effect without failing', () => {
        for (const payment of MAGIC_PAYMENTS)
            for (const effect of [drain, restore, change('add', 1)])
                expect(() =>
                    run(hero(payment), effect, payment)
                ).not.toThrow();
    });

    it.each(['health', 'none'] as const)(
        '%s: does nothing and says so',
        (payment) => {
            const target = hero(payment);

            const r = run(target, drain, payment);

            expect(r.p).toEqual(target);
            expect(r.log).toContain('за цієї оплати не діє');
        }
    );

    it('a scale is never named', () => {
        const r = run(hero('scale'), restore, 'scale');

        expect(r.log).toContain('за цієї оплати не діє');
    });
});

describe('between battles', () => {
    const resting = (
        payment: 'mana' | 'copies',
        resources: CharacterResources
    ) => {
        const base = hero(payment);

        const ability = resolved({
            trigger: { event: 'rest', kind: 'short' },
            effects: [{ kind: 'restoreSpellSlot', count: 1 } as Effect],
        });

        const participant = {
            ...base,
            battleData: { ...base.battleData, resolvedAbilities: [ability] },
        };

        return restAbilityOutcome({
            kind: 'short',
            party: [{ participant, resources, maxHp: 10 }],
            rng: seq(0),
            rules: rulesFor(payment),
        }).resources.get(participant.basicInfo.sourceId);
    };

    it('a rest ability gives back mana and keeps the sheet slots', () => {
        const next = resting('mana', {
            slotsSpent: { '1': 1 },
            charges: { [MANA_KEY]: { used: 5, rest: 'long' } },
        });

        expect(next?.charges?.[MANA_KEY].used).toBe(3);
        expect(next?.slotsSpent).toEqual({ '1': 1 });
    });

    const recovery = (payment: Ruleset['magicLayers']['payment']) => {
        const base = hero(payment);

        const ability = resolved({
            trigger: { event: 'passive' },
            effects: [
                {
                    kind: 'restoreSpellSlotLevels',
                    budget: 3,
                    maxSlotLevel: 5,
                },
            ],
        });

        return {
            ...base,
            battleData: { ...base.battleData, resolvedAbilities: [ability] },
        };
    };

    it('arcane recovery restores mana for the whole budget', () => {
        const r: CharacterResources = {
            charges: { [MANA_KEY]: { used: 10, rest: 'long' } },
        };

        const offer = arcaneRecoveryOffer(
            recovery('mana'),
            r
        ) as ArcaneRecoveryOffer;

        expect(offer.mana).toBe(6);

        const applied = applyArcaneRecovery(r, offer, { mana: 1 });

        expect(applied.ok && applied.resources.charges?.[MANA_KEY].used).toBe(
            4
        );
    });

    it('arcane recovery picks spent copies within the budget', () => {
        const r: CharacterResources = {
            charges: {
                [copyKey(1, 'a')]: { used: 2, rest: 'long' },
                [copyKey(3, 'b')]: { used: 1, rest: 'long' },
            },
        };

        const offer = arcaneRecoveryOffer(
            recovery('copies'),
            r
        ) as ArcaneRecoveryOffer;

        expect(offer.copies?.map((c) => c.spell)).toEqual([
            'Shield',
            'Fireball',
        ]);
        expect(applyArcaneRecovery(r, offer, { '1:a': 1, '3:b': 1 })).toEqual({
            ok: false,
            reason: 'budget',
        });

        const applied = applyArcaneRecovery(r, offer, { '1:a': 2 });

        expect(applied.ok && applied.resources.charges).not.toHaveProperty([
            copyKey(1, 'a'),
        ]);
    });

    it('arcane recovery is not offered for charges', () => {
        expect(arcaneRecoveryOffer(recovery('charges'), {})).toBeNull();
    });
});
