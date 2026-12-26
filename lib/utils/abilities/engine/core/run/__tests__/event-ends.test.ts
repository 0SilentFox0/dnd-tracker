import { describe, expect, it } from 'vitest';

import { runAbilities } from '../run-abilities';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeEffect, makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { AbilityEvent } from '@/types/abilities';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const charm = (over: Partial<ActiveEffect> = {}): ActiveEffect =>
    makeEffect('charm', {
        type: 'condition',
        effects: [{ type: 'charmed', value: 1 }],
        breakOnDamage: true,
        breakOnDamageFrom: 'sourceSide',
        source: { participantId: 'a', name: 'a' },
        ...over,
    });

const carrier = (e: ActiveEffect): BattleParticipant => {
    const p = makeParticipant({ id: 'v', side: ParticipantSide.ENEMY });

    return { ...p, battleData: { ...p.battleData, activeEffects: [e] } };
};

const hit = (actorId: string | null, amount = 5): AbilityEvent => ({
    type: 'damageTaken',
    actorId,
    targetId: 'v',
    amount,
});

function run(
    ps: BattleParticipant[],
    event: AbilityEvent
): { left: string[]; log: number } {
    const r = runAbilities(ps, event, {
        round: 1,
        rng: () => 0.5,
        rules: DEFAULT_RULES,
    });

    const v = r.participants.find((p) => p.basicInfo.id === 'v');

    return {
        left: v?.battleData.activeEffects.map((e) => e.id) ?? [],
        log: r.messages.length,
    };
}

const a = makeParticipant({ id: 'a', side: ParticipantSide.ALLY });

const b = makeParticipant({ id: 'b', side: ParticipantSide.ALLY });

const c = makeParticipant({ id: 'c', side: ParticipantSide.ENEMY });

describe('applyEventEnds', () => {
    it('ends on damage from the source side and logs it', () => {
        const r = run([a, b, c, carrier(charm())], hit('b'));

        expect(r.left).toEqual([]);
        expect(r.log).toBe(1);
    });

    it('stays on damage from the opposite side', () => {
        expect(run([a, b, c, carrier(charm())], hit('c')).left).toEqual([
            'charm',
        ]);
    });

    it('ends on damage from the source itself', () => {
        expect(run([a, c, carrier(charm())], hit('a')).left).toEqual([]);
    });

    it('stays without an actor', () => {
        expect(run([a, c, carrier(charm())], hit(null)).left).toEqual(['charm']);
    });

    it('stays on zero damage', () => {
        expect(run([a, b, carrier(charm())], hit('b', 0)).left).toEqual([
            'charm',
        ]);
    });

    it('ends on any damage when the source is gone', () => {
        expect(run([c, carrier(charm())], hit('c')).left).toEqual([]);
    });

    it('compares current sides when the source switched', () => {
        const turned = {
            ...a,
            basicInfo: { ...a.basicInfo, side: ParticipantSide.ENEMY },
        };

        expect(run([turned, b, carrier(charm())], hit('b')).left).toEqual([
            'charm',
        ]);
    });

    it('leaves a plain breakOnDamage effect to applyRawDamage', () => {
        const plain = charm({ breakOnDamageFrom: undefined });

        expect(run([a, b, carrier(plain)], hit('b')).left).toEqual(['charm']);
    });
});
