import { describe, expect, it } from 'vitest';

import { runWithCritChoice } from '../run-with-crit-choice';
import type { CritPicker, CritTriggerInfo } from '../types';

import { ParticipantSide } from '@/lib/constants/battle';
import { context } from '@/lib/server/battles/__tests__/mutations/fixtures';
import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import {
    flowOf,
    hit,
    mk,
    shieldSpell,
    wizard,
} from '@/lib/utils/battle/reaction/__tests__/helpers';

const spells = new Map([['shield', shieldSpell]]);

const base = context();

const ctx = {
    ...base,
    participants: [mk('foe', ParticipantSide.ENEMY), wizard()],
};

const crit: CritTriggerInfo = {
    source: 'attack',
    kind: 'success',
    actorId: 'foe',
    targetId: 'wiz',
};

const run =
    (triggers: { react?: boolean; crit?: boolean }) =>
    ({ crit: pick }: { crit: CritPicker }): MutationResult => {
        if (triggers.crit) pick(crit);

        if (triggers.react) pick.react?.(flowOf(ctx.participants), hit());

        return {
            participants: ctx.participants,
            pending: ctx.pending,
            events: [{ type: 'attack', round: 1, resultText: 'ok' }],
        };
    };

const opts = (over: Partial<Parameters<typeof runWithCritChoice>[1]> = {}) => ({
    action: 'attack' as const,
    actorId: 'foe',
    request: { attackerId: 'foe' },
    enabled: true,
    reactions: { spells },
    run: run({ react: true }),
    ...over,
});

describe('runWithCritChoice reactions', () => {
    it('an unanswered offer opens a reaction window', async () => {
        const out = await runWithCritChoice(ctx, opts());

        const pending = out.scene?.pendingChoice;

        expect(out.participants).toBe(ctx.participants);
        expect(pending?.shown).toMatchObject({ kind: 'reaction' });
        expect(pending?.hidden).toMatchObject({
            key: 'react:hitAgainst:wiz:0',
            seed: expect.any(Number),
            reactionChoices: {},
        });
    });

    it('a resume with a new unanswered trigger accumulates the choices', async () => {
        const choices = {
            'react:hitAgainst:wiz:0': [
                { reactorId: 'wiz', optionId: 'spell:shield', slotLevel: 1 },
            ],
        };

        const out = await runWithCritChoice(
            ctx,
            opts({
                resume: { seed: 7, choices: {}, reactionChoices: choices },
                run: ({ crit: pick }) => {
                    pick.react?.(flowOf(ctx.participants), hit());
                    pick.react?.(flowOf(ctx.participants), hit());

                    return run({})({ crit: pick });
                },
            })
        );

        expect(out.scene?.pendingChoice?.hidden).toMatchObject({
            key: 'react:hitAgainst:wiz:1',
            reactionChoices: choices,
            critResume: { choices: {} },
        });
    });

    it('critAnswered:false replays into the crit pause keeping reaction choices', async () => {
        const out = await runWithCritChoice(
            ctx,
            opts({
                resume: {
                    seed: 7,
                    choices: {},
                    reactionChoices: { 'react:hitAgainst:wiz:0': [] },
                    critAnswered: false,
                },
                run: run({ crit: true, react: true }),
            })
        );

        expect(out.scene?.pendingChoice?.shown).toMatchObject({
            action: 'attack',
            triggers: [{ key: 'attack:foe:wiz:0' }],
        });
        expect(out.scene?.pendingChoice?.hidden).toMatchObject({
            reactionChoices: { 'react:hitAgainst:wiz:0': [] },
        });
    });

    it('a resume with everything answered clears the pending', async () => {
        const out = await runWithCritChoice(
            ctx,
            opts({
                resume: {
                    seed: 7,
                    choices: {},
                    reactionChoices: { 'react:hitAgainst:wiz:0': [] },
                },
            })
        );

        expect(out.scene?.pendingChoice).toBeNull();
    });

    it('without opts.reactions the picker has no react', async () => {
        let seen: CritPicker | undefined;

        await runWithCritChoice(
            ctx,
            opts({
                reactions: undefined,
                run: ({ crit: pick }) => {
                    seen = pick;

                    return run({})({ crit: pick });
                },
            })
        );

        expect(seen?.react).toBeUndefined();
    });
});
