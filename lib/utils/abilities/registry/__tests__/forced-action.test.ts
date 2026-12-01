import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { Effect } from '@/lib/utils/abilities/schema';
import type { ForcedActionKind } from '@/lib/utils/abilities/schema/kinds';
import { resetTurnState } from '@/lib/utils/battle/turn/turn-state';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

function force(
    action: ForcedActionKind,
    opts: {
        event?: AbilityEvent;
        target?: BattleParticipant;
        grantedBy?: { casterId: string; effectId: string };
        rng?: number;
    } = {}
) {
    const target =
        opts.target ??
        makeParticipant({ id: 't', side: ParticipantSide.ENEMY });

    const effect: Effect = { kind: 'forcedAction', action, target: 'self' };

    const ability = {
        ...resolved({
            trigger: { event: 'turnStart' },
            effects: [effect],
        }),
        ...(opts.grantedBy && { grantedBy: opts.grantedBy }),
    };

    return applyEffect({
        participants: [makeParticipant({ id: 'o' }), target],
        ability,
        effectIndex: 0,
        ownerId: 't',
        effect,
        targetIds: ['t'],
        event: opts.event ?? { type: 'turnStart', actorId: 't' },
        ctx: { round: 1, rng: seq(opts.rng ?? 0.5), rules: DEFAULT_RULES },
    });
}

const tOf = (r: ReturnType<typeof force>) => r.participants[1];

describe('forcedAction', () => {
    it('halt at own turn start sets state and spends the action pool', () => {
        const t = tOf(force('halt'));

        expect(t.battleData.forcedAction?.action).toBe('halt');
        expect(t.actionFlags.hasUsedAction).toBe(true);
        expect(t.actionFlags.hasUsedBonusAction).toBe(true);
        expect(t.battleData.pendingExtraActions).toBe(0);
    });

    it('ignores turnStart of another participant', () => {
        const r = force('halt', {
            event: { type: 'turnStart', actorId: 'o' },
        });

        expect(tOf(r).battleData.forcedAction).toBeUndefined();
        expect(JSON.stringify(r.messages)).toContain('forcedActionIgnored');
    });

    it('keeps the first forced action', () => {
        const first = tOf(force('halt'));

        const r = force('flee', { target: first });

        expect(tOf(r).battleData.forcedAction?.action).toBe('halt');
        expect(JSON.stringify(r.messages)).toContain('forcedActionAlready');
    });

    it('normal does not touch flags', () => {
        const t = tOf(force('normal'));

        expect(t.battleData.forcedAction).toBeUndefined();
        expect(t.actionFlags.hasUsedAction).toBe(false);
    });

    it('flee grants base movement as extra movement', () => {
        const t = tOf(force('flee'));

        expect(t.battleData.extraMovement).toBeGreaterThan(0);
    });

    it('prone applies the prone condition', () => {
        const t = tOf(force('prone'));

        expect(
            t.battleData.activeEffects.some((e) =>
                e.effects.some((x) => x.type === 'prone')
            )
        ).toBe(true);
    });

    it('wander picks a deterministic direction', () => {
        const a = tOf(force('wander', { rng: 0 }));

        const b = tOf(force('wander', { rng: 0 }));

        expect(['n', 'e', 's', 'w']).toContain(
            a.battleData.forcedAction?.direction
        );
        expect(a.battleData.forcedAction?.direction).toBe(
            b.battleData.forcedAction?.direction
        );
    });

    it('takes sourceId from grantedBy', () => {
        const t = tOf(
            force('approach', {
                grantedBy: { casterId: 'o', effectId: 'e' },
            })
        );

        expect(t.battleData.forcedAction?.sourceId).toBe('o');
    });

    it('resetTurnState clears forced and restricted actions', () => {
        const t = tOf(force('halt'));

        const data = resetTurnState(
            {
                ...t,
                battleData: {
                    ...t.battleData,
                    restrictedActions: { only: ['attack'] } as never,
                },
            },
            { rules: DEFAULT_RULES }
        );

        expect(data.forcedAction).toBeUndefined();
        expect(data.restrictedActions).toBeUndefined();
    });

    it('a later grantAction refresh does not undo a forced turn', () => {
        const t = tOf(force('flee'));

        const effect: Effect = {
            kind: 'grantAction',
            target: 'self',
            refreshAction: true,
            refreshBonusAction: true,
            extraActions: 1,
        } as Effect;

        const r = applyEffect({
            participants: [makeParticipant({ id: 'o' }), t],
            ability: resolved({
                trigger: { event: 'turnStart' },
                effects: [effect],
            }),
            effectIndex: 0,
            ownerId: 't',
            effect,
            targetIds: ['t'],
            event: { type: 'turnStart', actorId: 't' },
            ctx: { round: 1, rng: seq(0.5), rules: DEFAULT_RULES },
        });

        const after = r.participants[1];

        expect(after.actionFlags.hasUsedAction).toBe(true);
        expect(after.actionFlags.hasUsedBonusAction).toBe(true);
        expect(after.battleData.pendingExtraActions).toBe(0);
    });
});
