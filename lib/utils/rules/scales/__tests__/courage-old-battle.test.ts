import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { triggerMatches } from '@/lib/utils/abilities/registry/triggers';
import { upgradeBattleScales } from '@/lib/utils/battle/store/upgrade-ready-scales';
import { parseRules } from '@/lib/utils/rules/schema';

const pending = {
    key: 'd20',
    data: {
        ext: {
            other: 1,
            morale: {
                pending: {
                    participantId: 'p',
                    moraleResult: {
                        hasExtraTurn: true,
                        shouldSkipTurn: false,
                    },
                },
            },
        },
    },
};

const run = (raw: object, over: object = {}) => {
    const p = makeParticipant({ id: 'p' });

    return upgradeBattleScales(
        { ...p, battleData: { ...p.battleData, ...over } },
        { sceneState: pending },
        parseRules(raw)
    );
};

describe('a battle stored before the scale', () => {
    it.each(['dnd5e', 'wfrp'])('%s ignores a rolled check', (key) => {
        const { participant, scene } = run({ system: { key } });

        expect(participant.actionFlags.hasExtraTurn).toBe(false);
        expect(participant.battleData.scales).toBeUndefined();
        expect(scene.sceneState).toBe(pending);
    });

    it('leaves a foreign slot of the participant and other entries of the scene', () => {
        const system = { key: 'wfrp', data: { sin: 1 } };

        const { participant, scene } = run(
            { system: { key: 'homm' } },
            { system }
        );

        expect(participant.battleData.system).toEqual(system);
        expect(scene.sceneState?.data).toEqual({ ext: { other: 1 } });
    });
});

describe('checkResolved of an ally', () => {
    const me = makeParticipant({ id: 'me' });

    const all = [
        me,
        makeParticipant({ id: 'ally' }),
        makeParticipant({ id: 'foe', side: ParticipantSide.ENEMY }),
    ];

    it.each([
        ['self', 'me', 'success', true],
        ['self', 'ally', 'success', false],
        ['ally', 'ally', 'success', true],
        ['ally', 'me', 'success', false],
        ['ally', 'foe', 'success', false],
        ['ally', 'ally', 'fail', false],
    ] as const)(
        'whose %s, rolled by %s with %s: %s',
        (whose, actorId, result, expected) => {
            const ability = resolved({
                trigger: {
                    event: 'checkResolved',
                    scale: 'courage',
                    result: 'success',
                    whose,
                },
                effects: [],
            });

            expect(
                triggerMatches(
                    ability.trigger,
                    {
                        type: 'checkResolved',
                        actorId,
                        scale: 'courage',
                        result,
                    },
                    me,
                    all
                )
            ).toBe(expected);
        }
    );
});
