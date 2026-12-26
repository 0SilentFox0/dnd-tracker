import { describe, expect, it } from 'vitest';

import { trait } from '../../traits/__tests__/fixtures';
import { applyWfrpCondition, applyWfrpConditionTo } from '../apply';
import { conditionLevel } from '../levels';

import { ParticipantSide } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { hasMomentum } from '@/systems/wfrp/rules/combat/momentum';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { canonRules } from '@/systems/wfrp/rules/combat/resolve-attack/__tests__/fixtures';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import type { BattleParticipant } from '@/types/battle';

const src = textRef('battleWfrp.log.removed', { target: 'x', condition: 'y' });

const PASS = () => 0.04;

const FAIL = () => 0.99;

const bearer = (...effects: unknown[]): BattleParticipant => {
    const p = makeParticipant({
        id: 'a',
        side: ParticipantSide.ALLY,
        abilities: [trait(effects, { key: 't' })],
    });

    return {
        ...p,
        abilities: {
            ...p.abilities,
            ...wfrpAbilitiesOf({
                ...DEFAULT_CHARACTERISTICS,
                base: { ...DEFAULT_CHARACTERISTICS.base, ag: 40, i: 40, wp: 40 },
            }),
        },
    };
};

const apply = (
    p: BattleParticipant,
    key: 'broken' | 'bleeding' | 'prone' | 'stunned' | 'surprised' | 'fatigued',
    over: { levels?: number; rng?: () => number } = {}
) =>
    applyWfrpConditionTo(p, {
        key,
        round: 1,
        sourceName: src,
        rules: canonRules,
        ...over,
    });

const guard = (condition: string, extra: object) => ({
    kind: 'wfrpConditionGuard',
    condition,
    ...extra,
});

describe('wfrpConditionGuard reduce', () => {
    it('stout-heart: first Broken per battle loses one level', () => {
        const p = bearer(guard('broken', { reduce: 1, per: 'encounter' }));

        const first = apply(p, 'broken', { levels: 2 });

        expect(conditionLevel(first.participant, 'broken')).toBe(1);

        const second = apply(first.participant, 'broken', { levels: 2 });

        expect(conditionLevel(second.participant, 'broken')).toBe(3);
    });

    it('a fresh participant gets the guard again', () => {
        const p = bearer(guard('broken', { reduce: 1, per: 'encounter' }));

        apply(p, 'broken', { levels: 2 });

        expect(
            conditionLevel(apply(p, 'broken', { levels: 2 }).participant, 'broken')
        ).toBe(1);
    });

    it('slow-to-bleed: Bleeding 1 is not applied and Momentum stays', () => {
        const p = withWfrpState(
            bearer(guard('bleeding', { reduce: 1, per: 'always' })),
            { momentum: true }
        );

        const r = apply(p, 'bleeding');

        expect(conditionLevel(r.participant, 'bleeding')).toBe(0);
        expect(hasMomentum(r.participant)).toBe(true);
        expect(r.messages).toHaveLength(1);

        const two = apply(p, 'bleeding', { levels: 2 });

        expect(conditionLevel(two.participant, 'bleeding')).toBe(1);
    });

    it('a different condition is untouched', () => {
        const p = bearer(guard('bleeding', { reduce: 1, per: 'always' }));

        expect(
            conditionLevel(apply(p, 'stunned').participant, 'stunned')
        ).toBe(1);
    });
});

describe('wfrpConditionGuard test', () => {
    const spring = guard('prone', { testSkill: 'athletics' });

    it('spring-back: a passed test avoids Prone', () => {
        const r = apply(bearer(spring), 'prone', { rng: PASS });

        expect(conditionLevel(r.participant, 'prone')).toBe(0);
        expect(r.messages).toHaveLength(1);
    });

    it('a failed test or no rng leaves Prone', () => {
        expect(
            conditionLevel(
                apply(bearer(spring), 'prone', { rng: FAIL }).participant,
                'prone'
            )
        ).toBe(1);

        expect(
            conditionLevel(apply(bearer(spring), 'prone').participant, 'prone')
        ).toBe(1);
    });

    it('danger-sense: a DM-applied Surprised rolls Intuition', () => {
        const p = bearer(guard('surprised', { testSkill: 'intuition' }));

        const input = {
            key: 'surprised',
            round: 1,
            sourceName: src,
            rules: canonRules,
        };

        const avoided = applyWfrpCondition([p], 'a', { ...input, rng: PASS });

        expect(conditionLevel(avoided.participants[0], 'surprised')).toBe(0);

        const hit = applyWfrpCondition([p], 'a', { ...input, rng: FAIL });

        expect(conditionLevel(hit.participants[0], 'surprised')).toBe(1);
    });
});

describe('resolute', () => {
    const resolute = { kind: 'wfrpTalent', talent: 'resolute' };

    it('a passed Cool test keeps Momentum, a failed one loses it', () => {
        const p = withWfrpState(bearer(resolute), { momentum: true });

        const kept = apply(p, 'stunned', { rng: PASS });

        expect(conditionLevel(kept.participant, 'stunned')).toBe(1);
        expect(hasMomentum(kept.participant)).toBe(true);

        expect(
            hasMomentum(apply(p, 'stunned', { rng: FAIL }).participant)
        ).toBe(false);
    });

    it('without rng or the talent Momentum is lost', () => {
        const p = withWfrpState(bearer(resolute), { momentum: true });

        expect(hasMomentum(apply(p, 'stunned').participant)).toBe(false);

        const plain = withWfrpState(bearer(), { momentum: true });

        expect(
            hasMomentum(apply(plain, 'stunned', { rng: PASS }).participant)
        ).toBe(false);
    });
});
