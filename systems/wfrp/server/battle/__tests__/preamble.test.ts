import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CombatStatus } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    context,
    goblin,
    hero,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import {
    BattleAccessError,
    BattleRuleError,
} from '@/lib/utils/battle/store/errors';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import {
    applyChanges,
    assertParticipantMomentum,
    reject,
    requireCanon,
    requireOwnTurnActor,
} from '@/systems/wfrp/server/battle/preamble';

const rulesOf = (preset: 'canon5e' | 'legacy') =>
    RulesetSchema.parse({ ...WFRP_RULES, edition: { preset } });

const ctxWith = (preset: 'canon5e' | 'legacy', over = {}) => {
    const c = context(over);

    return { ...c, meta: { ...c.meta, rules: rulesOf(preset) } };
};

const caught = (fn: () => unknown) => {
    try {
        fn();
    } catch (e) {
        return e;
    }

    return undefined;
};

describe('reject', () => {
    it('is an action_rejected rule error carrying the message', () => {
        const e = reject('nope');

        expect(e).toBeInstanceOf(BattleRuleError);
        expect(e.code).toBe('action_rejected');
        expect(e.message).toBe('nope');
    });
});

describe('requireCanon', () => {
    it('passes for canon actions', () => {
        expect(() => requireCanon(ctxWith('canon5e'))).not.toThrow();
    });

    it('refuses other editions with an invalid_target error', () => {
        const e = caught(() => requireCanon(ctxWith('legacy')));

        expect(e).toBeInstanceOf(BattleRuleError);
        expect((e as BattleRuleError).code).toBe('invalid_target');
        expect((e as BattleRuleError).message).toBe(
            WFRP_ERRORS.MOMENTUM_UNSUPPORTED
        );
    });
});

describe('assertParticipantMomentum', () => {
    it('passes for the participant momentum model', () => {
        expect(() =>
            assertParticipantMomentum(ctxWith('canon5e'))
        ).not.toThrow();
    });

    it('refuses the scene momentum model', () => {
        const e = caught(() => assertParticipantMomentum(ctxWith('legacy')));

        expect(e).toBeInstanceOf(BattleRuleError);
        expect((e as BattleRuleError).code).toBe('invalid_target');
        expect((e as BattleRuleError).message).toBe(
            WFRP_ERRORS.MOMENTUM_UNSUPPORTED
        );
    });
});

describe('requireOwnTurnActor', () => {
    it('returns the owner whose turn it is', () => {
        const actor = requireOwnTurnActor(ctxWith('canon5e'), 'hero');

        expect(actor.basicInfo.id).toBe('hero');
    });

    it('404s on a participant outside the battle', () => {
        const e = caught(() =>
            requireOwnTurnActor(ctxWith('canon5e'), 'ghost')
        );

        expect(e).toBeInstanceOf(BattleAccessError);
        expect((e as BattleAccessError).status).toBe(404);
        expect((e as BattleAccessError).message).toBe(
            API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE
        );
    });

    it('403s when someone else controls the participant', () => {
        const e = caught(() =>
            requireOwnTurnActor(
                ctxWith('canon5e', { userId: 'stranger' }),
                'hero'
            )
        );

        expect(e).toBeInstanceOf(BattleAccessError);
        expect((e as BattleAccessError).status).toBe(403);
        expect((e as BattleAccessError).message).toBe(API_ERRORS.FORBIDDEN);
    });

    it('403s out of turn for a player', () => {
        const e = caught(() =>
            requireOwnTurnActor(
                ctxWith('canon5e', {
                    scene: { ...context().scene, turnIndex: 1 },
                }),
                'hero'
            )
        );

        expect((e as BattleAccessError).status).toBe(403);
    });

    it('rejects an inactive actor with the given message', () => {
        const down = {
            ...hero,
            combatStats: {
                ...hero.combatStats,
                currentHp: 0,
                status: CombatStatus.DEAD,
            },
        };

        const e = caught(() =>
            requireOwnTurnActor(
                ctxWith('canon5e', { participants: [down, goblin] }),
                'hero',
                'custom'
            )
        );

        expect(e).toBeInstanceOf(BattleRuleError);
        expect((e as BattleRuleError).code).toBe('action_rejected');
        expect((e as BattleRuleError).message).toBe('custom');
    });

    it('lets the DM act for a participant on its turn, and defaults the message', () => {
        const dm = ctxWith('canon5e', { isDM: true, userId: 'dm' });

        expect(requireOwnTurnActor(dm, 'hero').basicInfo.id).toBe('hero');

        const down = {
            ...hero,
            combatStats: {
                ...hero.combatStats,
                currentHp: 0,
                status: CombatStatus.DEAD,
            },
        };

        const e = caught(() =>
            requireOwnTurnActor({ ...dm, participants: [down, goblin] }, 'hero')
        );

        expect((e as BattleRuleError).message).toBe(API_ERRORS.ACTION_USED);
    });
});

describe('applyChanges', () => {
    it('swaps in the changed participants and logs one ability event', () => {
        const ctx = ctxWith('canon5e');

        const hurt = {
            ...goblin,
            combatStats: { ...goblin.combatStats, currentHp: 1 },
        };

        const out = applyChanges(
            ctx,
            hero,
            [hurt],
            textRef('battleWfrp.log.aimed', {})
        );

        expect(out.participants[0]).toBe(hero);
        expect(out.participants[1]).toBe(hurt);
        expect(out.pending).toBe(ctx.pending);
        expect(out.events).toHaveLength(1);
    });
});
