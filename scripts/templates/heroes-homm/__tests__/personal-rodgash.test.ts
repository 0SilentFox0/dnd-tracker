import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { packAbilities } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

const rodgash = (hp: number): BattleParticipant =>
    makeParticipant({
        id: 'r',
        hp,
        maxHp: 100,
        abilities: packAbilities('skills', 'personal-rodgash').map((a) =>
            resolved(a, { type: 'skill', id: 'r' })
        ),
    });

const foe = (id: string) =>
    makeParticipant({ id, side: ParticipantSide.ENEMY, hp: 0, maxHp: 50 });

const killed = (actorId: string, targetId: string): AbilityEvent => ({
    type: 'kill',
    actorId,
    targetId,
});

const run = (ps: BattleParticipant[], event: AbilityEvent, round = 1) =>
    runAbilities(ps, event, {
        rules: DEFAULT_RULES,
        round,
        rng: seq(0),
    });

describe('Родгаш: Кривава данина', () => {
    it('on a kill heals 10% maxHp and grants 10% maxHp temp HP', () => {
        const out = run([rodgash(50), foe('f1')], killed('r', 'f1'));

        const r = out.participants.find((p) => p.basicInfo.id === 'r');

        expect(r?.combatStats.currentHp).toBe(60);
        expect(r?.combatStats.tempHp).toBe(10);
    });

    it('does not heal above maxHp', () => {
        const out = run([rodgash(98), foe('f1')], killed('r', 'f1'));

        const r = out.participants.find((p) => p.basicInfo.id === 'r');

        expect(r?.combatStats.currentHp).toBe(100);
    });

    it('fires once per round only', () => {
        const first = run([rodgash(50), foe('f1'), foe('f2')], killed('r', 'f1'));

        const second = run(first.participants, killed('r', 'f2'));

        const r = second.participants.find((p) => p.basicInfo.id === 'r');

        expect(second.fired).toHaveLength(0);
        expect(r?.combatStats.currentHp).toBe(60);
    });

    it('does not fire when an ally or an enemy makes the kill', () => {
        const ally = makeParticipant({ id: 'a', hp: 20, maxHp: 20 });

        const ps = [rodgash(50), ally, foe('f1')];

        expect(run(ps, killed('a', 'f1')).fired).toHaveLength(0);
        expect(run(ps, killed('f1', 'a')).fired).toHaveLength(0);
    });
});
