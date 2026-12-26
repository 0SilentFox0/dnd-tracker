import { describe, expect, it } from 'vitest';

import {
    makeEffect,
    makeParticipant as bareParticipant,
    resolved,
    seq,
} from './fixtures';

import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type { EffectMatch } from '@/lib/utils/abilities/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { courageIn, withCourage } from '@/lib/test/courage';
import type { AbilityEvent } from '@/types/abilities';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const makeParticipant = (opts: Parameters<typeof bareParticipant>[0]) =>
    withCourage(bareParticipant(opts), 0);

const repeat = (match: EffectMatch) =>
    resolved({
        trigger: { event: 'bonusAction' },
        effects: [{ kind: 'repeatSave', target: 'self', match }],
    });

const held = (dc: number): ActiveEffect =>
    makeEffect('hold', {
        type: 'condition',
        effects: [{ type: 'paralyzed', value: 1 }],
        saveEnds: { ability: 'wisdom', dc },
        source: { participantId: 'c', name: 'c' },
    });

function run(effects: ActiveEffect[]) {
    const a = repeat({ condition: 'paralyzed' });

    const p = makeParticipant({ id: 'h', abilities: [a] });

    const ps: BattleParticipant[] = [
        {
            ...p,
            battleData: { ...p.battleData, activeEffects: effects },
        },
    ];

    const event = {
        type: 'bonusAction',
        actorId: 'h',
        abilityKey: a.key,
    } as AbilityEvent;

    return runAbilities(ps, event, {
        round: 1,
        rng: seq(0.5),
        rules: DEFAULT_RULES,
    });
}

const ids = (r: { participants: BattleParticipant[] }) =>
    r.participants[0].battleData.activeEffects.map((e) => e.id);

describe('repeatSave', () => {
    it('a successful save removes the state', () => {
        expect(ids(run([held(1)]))).toEqual([]);
    });

    it('a failed save keeps it', () => {
        expect(ids(run([held(99)]))).toEqual(['hold']);
    });

    it('an effect without saveEnds is skipped', () => {
        const plain = { ...held(1), saveEnds: undefined };

        expect(ids(run([plain]))).toEqual(['hold']);
    });

    it('fires saveResolved for the rolled save', () => {
        const watcher = resolved({
            trigger: {
                event: 'saveResolved',
                result: 'success',
                role: 'saver',
            },
            effects: [
                { kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 },
            ],
        });

        const a = repeat({ condition: 'paralyzed' });

        const p = makeParticipant({ id: 'h', abilities: [a, watcher] });

        const ps = [
            {
                ...p,
                battleData: { ...p.battleData, activeEffects: [held(1)] },
            },
        ];

        const r = runAbilities(
            ps,
            {
                type: 'bonusAction',
                actorId: 'h',
                abilityKey: a.key,
            } as AbilityEvent,
            { round: 1, rng: seq(0.5), rules: DEFAULT_RULES }
        );

        expect(courageIn(r.participants[0])).toBe(courageIn(p) + 1);
    });
});
