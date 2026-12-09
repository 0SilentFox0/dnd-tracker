import { describe, expect, it } from 'vitest';

import { makeEffect, makeParticipant, resolved, seq } from './fixtures';

import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import { linkedConditionId } from '@/lib/utils/abilities/registry/effects/linked-condition';
import type { Effect } from '@/lib/utils/abilities/schema';
import { EffectSchema } from '@/lib/utils/abilities/schema';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const ability = resolved({
    trigger: { event: 'spellCast', phase: 'after', role: 'caster' },
    effects: [],
});

const condition = (type: string, id = 'cond'): ActiveEffect =>
    makeEffect(id, {
        type: 'condition',
        abilityKey: `${ability.key}#0@o`,
        source: { participantId: 'o', name: 'o' },
        effects: [{ type, value: 1 }],
    });

const holder = (effects: ActiveEffect[]): BattleParticipant => {
    const p = makeParticipant({ id: 't', hp: 50, maxHp: 50 });

    return { ...p, battleData: { ...p.battleData, activeEffects: effects } };
};

const run = (p: BattleParticipant, effect: Effect) =>
    applyEffect({
        participants: [makeParticipant({ id: 'o' }), p],
        ability,
        effectIndex: 1,
        ownerId: 'o',
        effect,
        targetIds: ['t'],
        event: { type: 'spellCast', phase: 'after', actorId: 'o', targetIds: ['t'] },
        ctx: { round: 1, rng: seq(0.5), rules: DEFAULT_RULES },
    }).participants.find((x) => x.basicInfo.id === 't')!;

const names = (p: BattleParticipant) =>
    p.battleData.activeEffects.map((e) => e.id);

describe('linkedConditionId', () => {
    it('finds the state of the same cast, optionally of a given key', () => {
        const p = holder([condition('poisoned'), condition('charmed', 'c2')]);

        expect(linkedConditionId(p, ability.key, 'o')).toBe('cond');
        expect(linkedConditionId(p, ability.key, 'o', 'charmed')).toBe('c2');
        expect(linkedConditionId(p, ability.key, 'o', 'frightened')).toBeUndefined();
        expect(linkedConditionId(p, ability.key, 'someone')).toBeUndefined();
    });
});

describe('linkedToCondition on flag and modifyStat', () => {
    const flag: Effect = {
        kind: 'flag',
        flag: 'saveDisadvantage',
        abilities: ['wisdom'],
        duration: { rounds: 10 },
        linkedToCondition: 'poisoned',
    };

    it('does not attach without its anchor', () => {
        expect(names(run(holder([]), flag))).toEqual([]);
        expect(names(run(holder([condition('charmed')]), flag))).toEqual(['cond']);
    });

    it('attaches to the anchor and goes away with it', () => {
        const attached = run(holder([condition('poisoned')]), flag);

        expect(names(attached)).toHaveLength(2);

        const ended = removeEffects(attached, (e) => e.id === 'cond').participant;

        expect(names(ended)).toEqual([]);
    });

    it('`true` links to any state of the cast; modifyStat links too', () => {
        const stat: Effect = {
            kind: 'modifyStat',
            stat: 'speed',
            percent: -50,
            duration: { rounds: 10 },
            linkedToCondition: true,
        };

        expect(names(run(holder([]), stat))).toEqual([]);

        const linked = run(holder([condition('charmed')]), stat);

        expect(linked.battleData.activeEffects.find((e) => e.id !== 'cond')?.linkedTo).toBe('cond');
    });

    it('without the field an effect behaves as before', () => {
        const plain: Effect = { ...flag, linkedToCondition: undefined };

        expect(names(run(holder([]), plain))).toHaveLength(1);
    });
});

describe('dot tick and linkedToCondition key', () => {
    const dot: Effect = {
        kind: 'dot',
        damagePerRound: '2d6',
        damageType: 'psychic',
        duration: { rounds: 5 },
        linkedToCondition: 'frightened',
        tick: 'failedSave',
    };

    it('stores the tick and requires the named anchor', () => {
        expect(names(run(holder([condition('poisoned')]), dot))).toEqual(['cond']);

        const out = run(holder([condition('frightened')]), dot);

        const e = out.battleData.activeEffects.find((x) => x.dotDamage);

        expect(e?.dotDamage?.tick).toBe('failedSave');
        expect(e?.linkedTo).toBe('cond');
    });

    it('a dot without tick stores none', () => {
        const out = run(holder([]), { ...dot, linkedToCondition: undefined, tick: undefined });

        expect(out.battleData.activeEffects[0].dotDamage).not.toHaveProperty('tick');
    });

    it('schemas', () => {
        expect(EffectSchema.safeParse(dot).success).toBe(true);
        expect(EffectSchema.safeParse({ ...dot, tick: 'never' }).success).toBe(false);
        expect(
            EffectSchema.safeParse({ kind: 'flag', flag: 'maxHpLock', duration: { rounds: 1 } }).success
        ).toBe(true);
    });
});

describe('maxHpLock', () => {
    const cut: Effect = {
        kind: 'maxHpBoost',
        amount: 10,
        reduce: true,
        duration: { rounds: 10 },
    };

    it('blocks a max HP reduction on its bearer only', () => {
        const locked = {
            ...holder([
                makeEffect('lock', {
                    abilityEffects: [{ kind: 'flag', flag: 'maxHpLock' }],
                }),
            ]),
        };

        expect(run(locked, cut).combatStats.maxHp).toBe(50);
        expect(run(holder([]), cut).combatStats.maxHp).toBe(40);
    });
});
