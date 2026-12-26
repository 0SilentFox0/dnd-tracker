import { describe, expect, it } from 'vitest';

import { caster } from './fixtures';

import { mulberry32 } from '@/lib/utils/common/rng';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import type { CastTestCtx } from '@/lib/utils/rules/systems/types';
import { spentFortune } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import { wfrpPersist } from '@/systems/wfrp/rules/state-parts';
import { wfrpRoundOrder } from '@/systems/wfrp/rules/turn/round-order';
import { wfrpCastTest } from '@/systems/wfrpmagic/rules/cast-test';
import type { BattleParticipant } from '@/types/battle';

const omen = (over: object = {}) =>
    ({
        id: 's',
        name: 'Omen Glance',
        level: 1,
        groupId: null,
        definition: {
            effects: [
                {
                    kind: 'wfrpFortune',
                    pool: 'fortune',
                    gain: 1,
                    perSl: 2,
                    ...over,
                },
            ],
        },
    }) as unknown as CastTestCtx['spell'];

const canonRules = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const cast = (
    me: BattleParticipant,
    spell: CastTestCtx['spell'],
    extra: Partial<CastTestCtx> = {},
    presetRoll = 5
) => {
    const r = wfrpCastTest({
        caster: me,
        spell,
        magic: { cn: 0, kind: 'petty', overcast: null },
        rules: WFRP_RULES,
        rng: mulberry32(1),
        presetRoll,
        round: 1,
        ...extra,
    });

    return { r, after: r.casterUpdate ? r.casterUpdate(me) : me };
};

const hook = (p: BattleParticipant, round: number) =>
    wfrpRoundOrder({
        participants: [p],
        round,
        rng: mulberry32(1),
        rules: WFRP_RULES,
    }).participants[0];

describe('wfrpFortune', () => {
    it('grants gain plus one per perSl on success', () => {
        const me = withWfrpState(caster(), { fortune: 1 });

        const { r, after } = cast(me, omen());

        expect(r.success).toBe(true);
        expect(wfrpState(after).fortune).toBe(
            1 + 1 + Math.floor(Math.max(0, r.margin) / 2)
        );
        expect(wfrpState(after).fortuneTemp).toBeUndefined();
    });

    it('a failed cast changes nothing', () => {
        const me = withWfrpState(caster(), { fortune: 1 });

        const { after } = cast(me, omen(), {}, 99);

        expect(wfrpState(after).fortune).toBe(1);
    });

    it('rounds records a temporary grant that expires back', () => {
        const me = withWfrpState(caster(), { fortune: 1 });

        const { r, after } = cast(me, omen({ rounds: 3 }));

        const n = 1 + Math.floor(Math.max(0, r.margin) / 2);

        expect(wfrpState(after).fortune).toBe(1 + n);
        expect(wfrpState(after).fortuneTemp).toEqual([
            { pool: 'fortune', n, untilRound: 4 },
        ]);
        expect(wfrpState(hook(after, 3)).fortune).toBe(1 + n);

        const done = wfrpState(hook(after, 4));

        expect(done.fortune).toBe(1);
        expect(done.fortuneTemp).toBeUndefined();
    });

    it('spent points are not taken back twice and the pool never goes below 0', () => {
        const temp = withWfrpState(caster(), {
            fortune: 1,
            fortuneTemp: [{ pool: 'fortune', n: 3, untilRound: 2 }],
        });

        expect(wfrpState(hook(temp, 2)).fortune).toBe(0);
    });

    it('fate is its own pool only where the edition splits them', () => {
        const spell = omen({ pool: 'fate', gain: 1, perSl: undefined });

        const me = withWfrpState(caster(), { fate: 2, fortune: 0 });

        const split = cast(me, spell, { rules: canonRules }).after;

        expect(wfrpState(split).fate).toBe(3);
        expect(wfrpState(split).fortune).toBe(0);

        const merged = cast(me, spell).after;

        expect(wfrpState(merged).fortune).toBe(1);
        expect(wfrpState(merged).fate).toBe(2);
    });

    it('spent points come out of the temporary grant first, so expiry leaves the permanent pool', () => {
        const me = withWfrpState(caster(), {
            fortune: 5,
            fortuneTemp: [{ pool: 'fortune', n: 3, untilRound: 2 }],
        });

        const spent = withWfrpState(me, spentFortune(me, 3));

        expect(wfrpState(spent).fortune).toBe(2);
        expect(wfrpState(spent).fortuneTemp).toBeUndefined();
        expect(wfrpState(hook(spent, 2)).fortune).toBe(2);
    });

    it('a partial spend leaves the unspent temporary remainder to expire', () => {
        const me = withWfrpState(caster(), {
            fortune: 5,
            fortuneTemp: [{ pool: 'fortune', n: 3, untilRound: 2 }],
        });

        const spent = withWfrpState(me, spentFortune(me, 1));

        expect(wfrpState(spent).fortuneTemp).toEqual([
            { pool: 'fortune', n: 2, untilRound: 2 },
        ]);
        expect(wfrpState(hook(spent, 2)).fortune).toBe(2);
    });

    it('battle end persists the pool without the unexpired temporary grant', () => {
        const { after } = cast(
            withWfrpState(caster(), { fortune: 1 }),
            omen({ rounds: 30 })
        );

        expect(wfrpState(after).fortune).toBeGreaterThan(1);

        const saved = wfrpPersist({ participant: after } as never, {
            resources: {},
        } as never);

        expect(saved.resources?.fortune).toBe(1);
    });
});
