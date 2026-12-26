import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import type { AbilityEvent } from '@/types/abilities';

const fiveE = parseRules(initialRules({ key: 'dnd5e' }));

const homm = parseRules(initialRules({ key: 'homm' }));

const withCritDice = (rules: Ruleset, doubleDice: boolean): Ruleset => ({
    ...rules,
    criticals: { ...rules.criticals, doubleDice },
});

const sneak = resolved({
    trigger: { event: 'hit', role: 'attacker' },
    effects: [{ kind: 'dealDamage', amount: '2d6', target: 'eventTarget' }],
});

const rogue = makeParticipant({ id: 'rogue', abilities: [sneak] });

const victim = (resist?: number) => {
    const base = makeParticipant({
        id: 'v',
        side: ParticipantSide.ENEMY,
        hp: 100,
        maxHp: 100,
    });

    return resist === undefined
        ? base
        : grantPassive(base, [
              {
                  kind: 'flag',
                  flag: 'resistance',
                  damageType: 'slashing',
                  percent: resist,
              },
          ]);
};

const hit = (extra: Partial<Extract<AbilityEvent, { type: 'hit' }>> = {}) =>
    ({
        type: 'hit',
        actorId: 'rogue',
        targetId: 'v',
        attackKind: 'melee',
        damage: 5,
        ...extra,
    }) as AbilityEvent;

const hpAfter = (
    event: AbilityEvent,
    target = victim(),
    rules = fiveE
): number =>
    runAbilities([rogue, target], event, {
        rules,
        round: 1,
        rng: seq(0.5),
    }).participants.find((p) => p.basicInfo.id === 'v')?.combatStats
        .currentHp ?? -1;

describe('dealDamage on hit', () => {
    it('rolls plain dice without a crit (2d6 at 0.5 = 8)', () => {
        expect(hpAfter(hit())).toBe(92);
    });

    it('doubles the dice on a crit', () => {
        expect(hpAfter(hit({ crit: true }))).toBe(84);
    });

    it('does not double when the rules do not double dice', () => {
        const plain = withCritDice(fiveE, false);

        expect(hpAfter(hit({ crit: true }), victim(), plain)).toBe(92);
    });

    it('is resisted in 5e also when the table does not double crit dice', () => {
        const plain = withCritDice(fiveE, false);

        expect(
            hpAfter(hit({ damageType: 'slashing' }), victim(50), plain)
        ).toBe(96);
    });

    it('applies the attack damage type resistance', () => {
        expect(hpAfter(hit({ damageType: 'slashing' }), victim(50))).toBe(96);
    });

    it('ignores resistance of another type', () => {
        expect(hpAfter(hit({ damageType: 'piercing' }), victim(50))).toBe(92);
    });

    it('doubles on a crit and then halves against resistance (Sneak crit vs resistant)', () => {
        expect(
            hpAfter(hit({ crit: true, damageType: 'slashing' }), victim(50))
        ).toBe(92);
    });

    it('stops damage fully against immunity', () => {
        expect(hpAfter(hit({ damageType: 'slashing' }), victim(100))).toBe(100);
    });

    it('keeps the old behaviour outside the 5e model (no resistance routing)', () => {
        expect(
            hpAfter(hit({ damageType: 'slashing' }), victim(100), homm)
        ).toBe(92);
        expect(
            hpAfter(
                hit({ damageType: 'slashing' }),
                victim(100),
                withCritDice(homm, true)
            )
        ).toBe(92);
    });
});

describe('dealDamage outside a hit', () => {
    const answer = resolved({
        trigger: { event: 'attack', phase: 'after', role: 'target' },
        effects: [
            {
                kind: 'dealDamage',
                amount: '2d6',
                damageType: 'slashing',
                target: 'eventActor',
            },
        ],
    });

    const hpAfterAttack = (resist: number, rules = fiveE) =>
        runAbilities(
            [makeParticipant({ id: 'guard', abilities: [answer] }), victim(resist)],
            {
                type: 'attack',
                phase: 'after',
                actorId: 'v',
                targetId: 'guard',
                attackKind: 'melee',
            },
            { rules, round: 1, rng: seq(0.5) }
        ).participants.find((p) => p.basicInfo.id === 'v')?.combatStats
            .currentHp;

    it.each([
        ['resistance', 50, 96],
        ['immunity', 100, 100],
        ['vulnerability', -100, 84],
    ])('%s counts in the 5e model', (_name, percent, hp) => {
        expect(hpAfterAttack(percent)).toBe(hp);
    });

    it('is not resisted outside the 5e model', () => {
        expect(hpAfterAttack(100, homm)).toBe(92);
    });
});
