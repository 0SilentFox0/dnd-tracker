import { describe, expect, it } from 'vitest';

import { spellLimitError } from '../limit-error';
import {
    recordSpellUse,
    spellLimitBlock,
    spellLimitLine,
    spellUsageKey,
} from '../limits';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { resetUsage } from '@/lib/utils/abilities/engine/core/run/usage';
import { D20 } from '@/lib/utils/battle/reaction/__tests__/helpers';
import { processStartOfTurn } from '@/lib/utils/battle/turn/start/turn-start';
import {
    SpellCastingTimeSchema,
    type SpellLimits,
} from '@/lib/utils/spells/model/schema';

const key = spellUsageKey('s');

const base = () => makeParticipant({ id: 'c' });

const use = (limits: SpellLimits, round = 1) =>
    recordSpellUse(base(), 's', limits, round, 'Spell');

describe('spell limits', () => {
    it('no limits: no block and the same participant back', () => {
        const p = base();

        expect(spellLimitBlock(p, 's', undefined, 1)).toBeNull();
        expect(recordSpellUse(p, 's', undefined, 1, 'x')).toBe(p);
    });

    it('recharge: blocks after use, creates the pool, recharges on turn start', () => {
        const used = use({ recharge: 5 });

        expect(spellLimitBlock(used, 's', { recharge: 5 }, 1)).toEqual({
            reason: 'recharge',
            min: 5,
        });
        expect(used.battleData.pools?.[key]).toMatchObject({
            max: 1,
            recharge: 5,
        });

        // rollDie(6) with rng 0.8 -> 5
        const ok = processStartOfTurn(used, 2, [used], seq(0.8), null, D20);

        expect(spellLimitBlock(ok.participant, 's', { recharge: 5 }, 2)).toBeNull();
        expect(ok.rechargeMessages[0]).toMatchObject({
            message: 'battleLog.turn.recharged',
        });

        // rng 0.5 -> 4
        const no = processStartOfTurn(used, 2, [used], seq(0.5), null, D20);

        expect(spellLimitBlock(no.participant, 's', { recharge: 5 }, 2)).not.toBeNull();
    });

    it('perTurn: blocked until the owner turn resets', () => {
        const used = use({ perTurn: 1 });

        expect(spellLimitBlock(used, 's', { perTurn: 1 }, 1)).toEqual({
            reason: 'untilTurn',
        });
        expect(
            spellLimitBlock(resetUsage(used, 'turn'), 's', { perTurn: 1 }, 1)
        ).toBeNull();
    });

    it('cooldownRounds 1: blocked next round, free the round after', () => {
        const used = use({ cooldownRounds: 1 }, 3);

        expect(spellLimitBlock(used, 's', { cooldownRounds: 1 }, 4)).toEqual({
            reason: 'cooldown',
            rounds: 1,
        });
        expect(spellLimitBlock(used, 's', { cooldownRounds: 1 }, 5)).toBeNull();
    });

    it('perBattle: exhausted', () => {
        expect(spellLimitBlock(use({ perBattle: 1 }), 's', { perBattle: 1 }, 1)).toEqual({
            reason: 'exhausted',
        });
    });

    it('maps blocks to errors and lines', () => {
        expect(spellLimitError({ reason: 'recharge', min: 4 })).toMatchObject({
            code: 'ability_limit',
            message: API_ERRORS.SPELL_RECHARGING,
            params: { min: 4 },
        });
        expect(spellLimitError({ reason: 'untilTurn' }).message).toBe(
            API_ERRORS.SPELL_UNTIL_NEXT_TURN
        );
        expect(spellLimitError({ reason: 'exhausted' }).message).toBe(
            API_ERRORS.BATTLE_USES_EXHAUSTED
        );
        expect(spellLimitError({ reason: 'cooldown', rounds: 2 })).toMatchObject({
            message: API_ERRORS.ABILITY_COOLDOWN,
            params: { rounds: 2 },
        });
        expect(spellLimitLine({ reason: 'cooldown', rounds: 2 })).toEqual({
            message: 'battleWizards.spell.book.limit.cooldown',
            params: { rounds: 2 },
        });
    });

    it('schema: old casting valid, recharge 7 rejected', () => {
        expect(SpellCastingTimeSchema.safeParse({ rounds: 3 }).success).toBe(true);
        expect(
            SpellCastingTimeSchema.safeParse({ limits: { recharge: 5 } }).success
        ).toBe(true);
        expect(
            SpellCastingTimeSchema.safeParse({ limits: { recharge: 7 } }).success
        ).toBe(false);
    });
});
