import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { BattleSceneState } from '@/lib/utils/battle/store';
import { advanceTurn } from '@/lib/utils/battle/turn';
import { applyDOTEffects } from '@/lib/utils/battle/turn/effects';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect } from '@/types/battle';

const scene: BattleSceneState = {
    id: 'b1',
    campaignId: 'c1',
    status: 'active',
    round: 1,
    turnIndex: 0,
    version: 1,
    eventSeq: 0,
    pendingChoice: null,
    startedAt: null,
    completedAt: null,
};

const base = createMockParticipant();

const withEffects = (effects: ActiveEffect[]) => {
    const hero = createMockParticipant({
        basicInfo: { ...base.basicInfo, id: 'hero' },
    });

    const other = createMockParticipant({
        basicInfo: { ...base.basicInfo, id: 'other' },
    });

    return [
        {
            ...hero,
            combatStats: { ...hero.combatStats, currentHp: 40, maxHp: 40 },
            battleData: { ...hero.battleData, activeEffects: effects },
        },
        other,
    ];
};

const hpAfter = (effects: ActiveEffect[], rng: () => number) =>
    advanceTurn({
        rules: DEFAULT_RULES,
        participants: withEffects(effects),
        pending: [],
        scene,
        rng,
    }).participants.find((p) => p.basicInfo.id === 'hero')!.combatStats
        .currentHp;

const dot = (
    tick?: 'turnEnd' | 'failedSave',
    over: Partial<ActiveEffect> = {}
) =>
    makeEffect('dot', {
        type: 'debuff',
        armed: true,
        duration: 3,
        dotDamage: {
            damagePerRound: 7,
            damageType: 'acid',
            ...(tick && { tick }),
        },
        ...over,
    });

describe('dot tick timing', () => {
    it('tick turnEnd hurts at the end of the bearer turn', () => {
        expect(hpAfter([dot('turnEnd')], () => 0)).toBe(33);
    });

    it('a dot without tick waits for the start of the bearer next turn', () => {
        expect(hpAfter([dot()], () => 0)).toBe(40);
    });

    it('tick failedSave hurts only when the linked save fails', () => {
        const anchor = (dc: number) =>
            makeEffect('fear', {
                type: 'condition',
                armed: true,
                duration: 5,
                effects: [{ type: 'frightened', value: 1 }],
                saveEnds: { ability: 'wisdom', dc },
            });

        const linked = dot('failedSave', { linkedTo: 'fear' });

        expect(hpAfter([anchor(30), linked], () => 0)).toBe(33);

        const passed = hpAfter([anchor(1), linked], () => 0.99);

        expect(passed).toBe(40);
    });

    it('the start-of-turn pass leaves tick dots alone', () => {
        const [hero] = withEffects([dot('turnEnd'), dot('failedSave'), dot()]);

        expect(
            applyDOTEffects(hero, {
                rules: DEFAULT_RULES,
                participants: [hero],
            }).damage
        ).toBe(7);
    });
});

describe('weakened dice ticks', () => {
    const diceDot = (weakenPercent?: number) =>
        applyDOTEffects(
            withEffects([
                dot(undefined, {
                    dotDamage: {
                        damagePerRound: 5,
                        dice: '2d6',
                        damageType: 'acid',
                        ...(weakenPercent && { weakenPercent }),
                    },
                }),
            ])[0],
            { rules: DEFAULT_RULES, participants: [], rng: () => 0.99 }
        ).damage;

    it('a rerolled tick is cut by the stored percent', () => {
        expect(diceDot()).toBe(12);
        expect(diceDot(30)).toBe(9);
    });
});
