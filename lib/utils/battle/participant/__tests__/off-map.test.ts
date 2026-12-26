import { describe, expect, it } from 'vitest';

import { canInteract, isOffMap, offMapOf } from '../off-map';

import { ParticipantSide } from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import {
    makeEffect,
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import { byId, placed } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { fogSightOfPlayers } from '@/lib/utils/battle/fog/participant-visibility';
import { isOnMap, occupiedBy } from '@/lib/utils/battle/grid/occupancy';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { assertAbilityTargets } from '@/lib/utils/battle/validation/ability-targets';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const away = (
    p: BattleParticipant,
    offMap: NonNullable<ReturnType<typeof offMapOf>>
): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: [makeEffect('away', { offMap })],
    },
});

describe('off-map state', () => {
    it('is derived from the effect marker and leaves the grid', () => {
        const p = placed('a', { at: { x: 1, y: 1 } });

        const gone = away(p, { mode: 'banish' });

        expect(isOffMap(p)).toBe(false);
        expect(isOffMap(gone)).toBe(true);
        expect(isOnMap(p)).toBe(true);
        expect(isOnMap(gone)).toBe(false);
    });

    it('occupancy ignores off-map creatures', () => {
        const gone = away(placed('a', { at: { x: 1, y: 1 } }), {
            mode: 'banish',
        });

        expect(occupiedBy([gone], () => true, 'square').size).toBe(0);
    });

    it('ethereal interacts with ethereal only; engulfed only with its host', () => {
        const e1 = away(placed('e1'), { mode: 'ethereal' });

        const e2 = away(placed('e2'), { mode: 'ethereal' });

        const normal = placed('n');

        const swallowed = away(placed('s'), {
            mode: 'engulfed',
            hostId: 'h',
        });

        expect(canInteract(e1, e2)).toBe(true);
        expect(canInteract(e1, normal)).toBe(false);
        expect(canInteract(normal, e1)).toBe(false);
        expect(canInteract(swallowed, placed('h'))).toBe(true);
        expect(canInteract(placed('h'), swallowed)).toBe(true);
        expect(canInteract(swallowed, normal)).toBe(false);
        expect(canInteract(swallowed, swallowed)).toBe(true);
        expect(canInteract(normal, placed('m'))).toBe(true);
    });

    it('the server rejects an off-map target of an ability', () => {
        const owner = placed('o', { at: { x: 0, y: 0 } });

        const banished = away(
            placed('t', { at: { x: 1, y: 0 }, side: ParticipantSide.ENEMY }),
            { mode: 'banish' }
        );

        const ability = resolved({
            trigger: { event: 'action' },
            effects: [],
        });

        expect(() =>
            assertAbilityTargets(ability, [owner, banished], ['t'], {
                owner,
                rules: DEFAULT_RULES,
            })
        ).toThrow(REJECT.targetOffMap);
    });

    it('player view omits banished creatures but not their own', () => {
        const mine = away(
            {
                ...placed('mine', {
                    at: { x: 0, y: 0 },
                    side: ParticipantSide.ALLY,
                }),
                basicInfo: {
                    ...placed('mine').basicInfo,
                    controlledBy: 'user-1',
                },
            },
            { mode: 'banish' }
        );

        const foe = away(
            {
                ...placed('foe', { at: { x: 3, y: 3 } }),
                basicInfo: {
                    ...placed('foe').basicInfo,
                    controlledBy: CONTROLLED_BY_DM,
                },
            },
            { mode: 'banish' }
        );

        const hidden = fogSightOfPlayers(
            { map: null, dmUserIds: null, cellFeet: 5 },
            [mine, foe, placed('plain', { at: { x: 5, y: 5 } })]
        ).hiddenIds;

        expect(hidden.has('foe')).toBe(true);
        expect(hidden.has('mine')).toBe(false);
        expect(hidden.has('plain')).toBe(false);
    });
});

describe('leaveMap effect', () => {
    it('attaches the marker with host, escape and a dot', () => {
        const owner = makeParticipant({ id: 'o' });

        const target = makeParticipant({
            id: 't',
            side: ParticipantSide.ENEMY,
        });

        const effect = {
            kind: 'leaveMap' as const,
            mode: 'engulfed' as const,
            duration: { rounds: 3 },
            escape: { ability: 'strength' as const, dc: 14 },
            dot: { amount: 5, damageType: 'acid' },
        };

        const out = applyEffect({
            participants: [owner, target],
            ability: resolved({
                trigger: { event: 'action' },
                effects: [effect],
            }),
            effectIndex: 0,
            ownerId: 'o',
            effect,
            targetIds: ['t'],
            event: { type: 'action', actorId: 'o', abilityKey: 'k' },
            ctx: { round: 1, rng: seq(0.5), rules: DEFAULT_RULES },
        });

        const t = byId(out.participants, 't');

        expect(offMapOf(t)).toEqual({
            mode: 'engulfed',
            hostId: 'o',
            escape: { ability: 'strength', dc: 14 },
        });
        expect(t.battleData.activeEffects[0].dotDamage).toMatchObject({
            damagePerRound: 5,
            damageType: 'acid',
        });
    });
});
