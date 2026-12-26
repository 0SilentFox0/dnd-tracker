import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { dynamicTextRef } from '@/lib/utils/battle/kit';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import type { WfrpConditionKey } from '@/systems/wfrp/rules/conditions/catalog';
import { conditionLevel } from '@/systems/wfrp/rules/conditions/levels';
import { wfrpLoreAttribute } from '@/systems/wfrpmagic/rules/attribute/attribute';
import { applyWfrpCleanse, type WfrpCleanseEffect } from '@/systems/wfrpmagic/rules/attribute/cleanse';
import {
    psychologyState,
    withPsychologyState,
} from '@/systems/wfrppsychology/rules/state';
import type { BattleParticipant } from '@/types/battle';

const afflicted = (
    id: string,
    conditions: Partial<Record<WfrpConditionKey, number>>
): BattleParticipant =>
    Object.entries(conditions).reduce(
        (p, [key, levels]) =>
            applyWfrpConditionTo(p, {
                key: key as WfrpConditionKey,
                levels,
                round: 1,
                sourceName: dynamicTextRef('x'),
            }).participant,
        makeParticipant({ id })
    );

const cleanse = (over: Partial<WfrpCleanseEffect>): WfrpCleanseEffect => ({
    kind: 'wfrpCleanse',
    conditions: ['fatigued'],
    levels: 1,
    affects: 'targets',
    ...over,
});

const levelsOf = (
    r: { participants: BattleParticipant[] },
    id: string,
    key: WfrpConditionKey
) =>
    conditionLevel(
        r.participants.find((p) => p.basicInfo.id === id) as BattleParticipant,
        key
    );

describe('applyWfrpCleanse', () => {
    it('reduces each listed condition by the levels', () => {
        const ps = [afflicted('t', { fatigued: 2, stunned: 1 })];

        const r = applyWfrpCleanse(
            ps,
            cleanse({ conditions: ['fatigued', 'stunned'] }),
            { targetIds: ['t'], sl: 0 }
        );

        expect(levelsOf(r, 't', 'fatigued')).toBe(1);
        expect(levelsOf(r, 't', 'stunned')).toBe(0);
        expect(r.messages).toHaveLength(2);
    });

    it("'all' clears every level", () => {
        const ps = [afflicted('t', { bleeding: 3 })];

        const r = applyWfrpCleanse(
            ps,
            cleanse({ conditions: ['bleeding'], levels: 'all' }),
            { targetIds: ['t'], sl: 0 }
        );

        expect(levelsOf(r, 't', 'bleeding')).toBe(0);
    });

    it('self cleanses the caster whether or not it is a target', () => {
        const ps = [
            afflicted('c', { fatigued: 1 }),
            afflicted('t', { fatigued: 1 }),
        ];

        const r = applyWfrpCleanse(ps, cleanse({ affects: 'self' }), {
            casterId: 'c',
            targetIds: ['t'],
            sl: 0,
        });

        expect(levelsOf(r, 'c', 'fatigued')).toBe(0);
        expect(levelsOf(r, 't', 'fatigued')).toBe(1);
    });

    it("'any' removes one level of the worst condition and never unconscious", () => {
        const ps = [afflicted('t', { prone: 1, bleeding: 2, unconscious: 1 })];

        const r = applyWfrpCleanse(ps, cleanse({ conditions: 'any' }), {
            targetIds: ['t'],
            sl: 0,
        });

        expect(levelsOf(r, 't', 'bleeding')).toBe(1);
        expect(levelsOf(r, 't', 'prone')).toBe(1);
        expect(levelsOf(r, 't', 'unconscious')).toBe(1);
    });

    it("'any' with only unconscious does nothing", () => {
        const ps = [afflicted('t', { unconscious: 1 })];

        const r = applyWfrpCleanse(ps, cleanse({ conditions: 'any' }), {
            targetIds: ['t'],
            sl: 0,
        });

        expect(r.participants).toBe(ps);
    });

    it('perSl adds a level per N SL', () => {
        const ps = [afflicted('t', { fatigued: 5 })];

        const r = applyWfrpCleanse(ps, cleanse({ perSl: 2 }), {
            targetIds: ['t'],
            sl: 4,
        });

        expect(levelsOf(r, 't', 'fatigued')).toBe(2);
    });

    it("'psychology' removes broken and fear", () => {
        const base = afflicted('t', { broken: 1 });

        const ps = [withPsychologyState(base, { fear: { s: { rating: 2, sl: 0, round: 1 } } })];

        const r = applyWfrpCleanse(ps, cleanse({ conditions: 'psychology' }), {
            targetIds: ['t'],
            sl: 0,
        });

        const t = r.participants[0];

        expect(conditionLevel(t, 'broken')).toBe(0);
        expect(psychologyState(t).fear).toBeUndefined();
        expect(r.messages).toContainEqual({
            message: 'wfrpPsychology.log.fearCleansed',
            params: { target: 't' },
        });
    });
});

describe('wfrpLoreAttribute with a cleanse effect', () => {
    const magic = { cn: 4, kind: 'arcane', overcast: null } as const;

    it('cleanses the cast targets', () => {
        const ps = [afflicted('t', { fatigued: 1 })];

        const r = wfrpLoreAttribute(ps, ['t'], magic, 1, undefined, {
            sl: 0,
            casterId: 'c',
            effects: [cleanse({})],
        });

        expect(levelsOf(r, 't', 'fatigued')).toBe(0);
    });

    it('ignores unrelated effects', () => {
        const ps = [afflicted('t', { fatigued: 1 })];

        const r = wfrpLoreAttribute(ps, ['t'], magic, 1, undefined, {
            effects: [{ kind: 'heal' }],
        });

        expect(r.participants).toBe(ps);
    });

    it('reports the levels removed as the item count', () => {
        const r = applyWfrpCleanse(
            [afflicted('t', { poisoned: 3 })],
            cleanse({ conditions: ['poisoned'], levels: 1, perSl: 2 }),
            { targetIds: ['t'], sl: 2 }
        );

        expect(r.removed).toBe(2);
        expect(levelsOf(r, 't', 'poisoned')).toBe(1);
    });
});
