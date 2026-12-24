import { describe, expect, it } from 'vitest';

import { caster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import { wfrpResistTest } from '../resist-test';

import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { mulberry32 } from '@/lib/utils/common/rng';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import type { ResistTestCtx } from '@/lib/utils/rules/systems/types';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleParticipant } from '@/types/battle';

const canon = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const withMod = (p: BattleParticipant, ...effects: object[]) => ({
    ...p,
    battleData: {
        ...p.battleData,
        resolvedAbilities: effects.map((e, i) =>
            resolved({
                id: `m${i}`,
                trigger: { event: 'passive' },
                effects: [e],
            } as never)
        ),
    },
});

const run = (
    target: BattleParticipant,
    over: Partial<ResistTestCtx> & { presetRoll: number }
) =>
    wfrpResistTest({
        target,
        caster: target,
        participants: [target],
        test: 'cool',
        castSl: 0,
        rules: WFRP_RULES,
        rng: mulberry32(1),
        ...over,
    });

describe('wfrpResistTest', () => {
    const me = caster({ base: { wp: 40 } });

    it('passes under the target, fails above it', () => {
        expect(run(me, { presetRoll: 30 }).passed).toBe(true);
        expect(run(me, { presetRoll: 70 }).passed).toBe(false);
    });

    it('wfrpTestMod on the test flips a borderline failure', () => {
        const over = {
            presetRoll: 45,
            difficulty: 'hard',
            rules: canon,
        };

        expect(run(me, over).passed).toBe(false);

        const boosted = withMod(me, {
            kind: 'wfrpTestMod',
            test: 'cool',
            sl: 3,
        });

        expect(run(boosted, { ...over, participants: [boosted] }).passed).toBe(
            true
        );
    });

    it('a resistInfluence mod applies to a Cool resist test only', () => {
        const over = { presetRoll: 45, difficulty: 'hard', rules: canon };

        const willful = withMod(me, {
            kind: 'wfrpTestMod',
            test: 'cool',
            sl: 3,
            when: 'resistInfluence',
        });

        expect(run(me, over).passed).toBe(false);
        expect(run(willful, { ...over, participants: [willful] }).passed).toBe(
            true
        );
        expect(
            run(willful, { ...over, test: 'wp', participants: [willful] })
                .passed
        ).toBe(false);
    });

    it('opposed compares the SL with the cast SL', () => {
        expect(
            run(me, {
                presetRoll: 20,
                opposed: true,
                castSl: 3,
                difficulty: 'challenging',
            }).passed
        ).toBe(false);
        expect(
            run(me, {
                presetRoll: 10,
                opposed: true,
                castSl: 3,
                difficulty: 'challenging',
            }).passed
        ).toBe(true);
    });

    it('an unknown test fails with a log line', () => {
        const r = run(me, { presetRoll: 10, test: 'nope' });

        expect(r.passed).toBe(false);
        expect(r.lines).toHaveLength(1);
    });

    it('a resistMagic group mod boosts the resist test only', () => {
        const over = { presetRoll: 45, difficulty: 'hard', rules: canon };

        const knot = withMod(me, {
            kind: 'wfrpTestMod',
            test: 'resistMagic',
            sl: 3,
        });

        expect(run(knot, { ...over, participants: [knot] }).passed).toBe(true);
        expect(run(me, over).passed).toBe(false);
    });
});
