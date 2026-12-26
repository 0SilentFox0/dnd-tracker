import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { withScale } from '@/lib/utils/abilities/engine/core/scales/state';
import { scaleValue } from '@/lib/utils/abilities/engine/core/scales/value';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import { effectIssues } from '@/lib/utils/abilities/schema/effects/effect-issues';
import { ModifyStatSchema } from '@/lib/utils/abilities/schema/effects/modifier';
import { ChangeScaleSchema } from '@/lib/utils/abilities/schema/effects/scale';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import en from '@/messages/en/abilities.json';
import uk from '@/messages/uk/abilities.json';
import type { BattleParticipant } from '@/types/battle';

const hero = (): BattleParticipant => {
    const p = makeParticipant({ id: 'p', level: 2 });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            scales: { fatigue: { value: 0, min: -5, max: 5 } },
        },
    };
};

const timedScale = {
    kind: 'modifyStat',
    stat: 'scale',
    scale: 'fatigue',
    flat: { formula: 'hero_level' },
    duration: { rounds: 2 },
} as const;

describe('scale effects', () => {
    it('refuse a percent', () => {
        const parsed = ModifyStatSchema.safeParse({
            ...timedScale,
            percent: 10,
        });

        expect(parsed.success).toBe(false);
    });

    it('refuse a fractional change and round what a formula gives', () => {
        const change = {
            kind: 'changeScale',
            scale: 'fatigue',
            op: 'add',
        };

        expect(
            ChangeScaleSchema.safeParse({ ...change, amount: 1.5 }).success
        ).toBe(false);
        expect(
            ChangeScaleSchema.safeParse({ ...change, amount: 2 }).success
        ).toBe(true);
        expect(
            withScale(hero(), 'fatigue', 1.5).battleData.scales?.fatigue.value
        ).toBe(2);
    });

    it('settle a formula when a timed change lands', () => {
        const [after] = applyEffect({
            participants: [hero()],
            ability: resolved({ trigger: { event: 'action' }, effects: [] }),
            effectIndex: 0,
            ownerId: 'p',
            effect: timedScale,
            targetIds: ['p'],
            event: { type: 'action', actorId: 'p', targetIds: ['p'] },
            ctx: { round: 1, rng: () => 0.5, rules: DEFAULT_RULES },
        } as never).participants;

        expect(scaleValue(after, 'fatigue').value).toBe(2);
    });

    it('name the missing duration with a text that exists', () => {
        const [issue] = effectIssues(
            { ...timedScale, duration: undefined } as never,
            { event: 'turnStart' } as never,
            false
        );

        expect(issue?.message).toBe('abilities.validation.scaleNeedsDuration');
        expect(en.validation).toHaveProperty('scaleNeedsDuration');
        expect(uk.validation).toHaveProperty('scaleNeedsDuration');
    });
});

describe('the veil of a check', () => {
    it('is the strictest of the label and the scales its formulas name', () => {
        const rules = {
            ...DEFAULT_RULES,
            scales: {
                list: [
                    { id: 'open', visibleTo: 'all' },
                    { id: 'doom', visibleTo: 'dm' },
                ],
            },
        } as never;

        const [roller] = applyEffect({
            participants: [hero()],
            ability: resolved({ trigger: { event: 'action' }, effects: [] }),
            effectIndex: 0,
            ownerId: 'p',
            effect: {
                kind: 'check',
                dice: '1d20',
                scale: 'open',
                bonus: { formula: 'scale_doom' },
                atLeast: 10,
                success: [],
            },
            targetIds: ['p'],
            event: { type: 'action', actorId: 'p', targetIds: ['p'] },
            ctx: { round: 1, rng: () => 0.5, rules },
        } as never).participants;

        expect(roller?.battleData.pendingChecks?.[0]).toMatchObject({
            veil: 'dm',
        });
    });
});
