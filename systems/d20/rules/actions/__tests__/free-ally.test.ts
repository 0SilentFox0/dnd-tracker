import { describe, expect, it, vi } from 'vitest';

import { coreActionTargets, validateCoreAction } from '../availability';
import { runCoreAction } from '../run';
import { coreActionSchema } from '../schema';

import { ParticipantSide } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import type { ServerStrike } from '@/lib/utils/battle/actions/types';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const bound = makeEffect('u', {
    type: 'condition',
    name: 'Unconscious',
    effects: [{ type: 'unconscious', value: 0 }],
    endsOn: ['allyHelp'],
});

const make = (
    id: string,
    side: ParticipantSide,
    effects: ActiveEffect[] = []
): BattleParticipant => {
    const p = makeParticipant({ id, side });

    return { ...p, battleData: { ...p.battleData, activeEffects: effects } };
};

const actor = make('me', ParticipantSide.ALLY);

const run = (participants: BattleParticipant[], targetId: string) =>
    runCoreAction({
        body: { action: 'freeAlly', participantId: 'me', targetId },
        participants,
        map: null,
        round: 1,
        rules: DEFAULT_RULES,
        rng: () => 0.5,
        strike: vi.fn<ServerStrike>(),
        battleId: 'b',
    });

describe('freeAlly', () => {
    it('removes allyHelp conditions and spends the action', () => {
        const ally = make('ally', ParticipantSide.ALLY, [bound]);

        const result = run([actor, ally], 'ally');

        const next = result.participants.find((p) => p.basicInfo.id === 'ally')!;

        expect(next.battleData.activeEffects).toEqual([]);

        expect(
            result.participants.find((p) => p.basicInfo.id === 'me')!
                .actionFlags.hasUsedAction
        ).toBe(true);

        expect(result.messages).toHaveLength(1);

        expect(result.messages[0]).toMatchObject({
            params: expect.objectContaining({ action: { message: "battleCommon.coreActions.freeAlly" } }),
        });
    });

    it('rejects an enemy with the condition', () => {
        const enemy = make('foe', ParticipantSide.ENEMY, [bound]);

        expect(() => run([actor, enemy], 'foe')).toThrow();

        expect(
            validateCoreAction('freeAlly', actor, [actor, enemy], null, DEFAULT_RULES, 'foe')
        ).toEqual(textRef('battleActions.reject.noAdjacentAlly'));
    });

    it('rejects an ally without a bound condition', () => {
        const ally = make('ally', ParticipantSide.ALLY);

        expect(
            validateCoreAction('freeAlly', actor, [actor, ally], null, DEFAULT_RULES, 'ally')
        ).toEqual(textRef('battleActions.reject.noBoundAlly'));
    });

    it('rejects when the action is already used', () => {
        const used = {
            ...actor,
            actionFlags: { ...actor.actionFlags, hasUsedAction: true },
        };

        const ally = make('ally', ParticipantSide.ALLY, [bound]);

        expect(() => run([used, ally], 'ally')).toThrow();
    });

    it('targets only bound allies', () => {
        const bad = make('bad', ParticipantSide.ALLY, [bound]);

        const fine = make('fine', ParticipantSide.ALLY);

        expect(
            coreActionTargets('freeAlly', actor, [actor, bad, fine], null).map(
                (p) => p.basicInfo.id
            )
        ).toEqual(['bad']);
    });

    it('schema requires targetId', () => {
        expect(
            coreActionSchema.safeParse({
                action: 'freeAlly',
                participantId: 'me',
                targetId: 't',
            }).success
        ).toBe(true);

        expect(
            coreActionSchema.safeParse({ action: 'freeAlly', participantId: 'me' })
                .success
        ).toBe(false);
    });
});
