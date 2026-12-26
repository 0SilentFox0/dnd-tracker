import { describe, expect, it } from 'vitest';

import {
    completion,
    ogre,
    rolledBack,
    saveFrom,
    type SettlementWorld,
    settlementWorld,
} from './fixtures/settlement-world';

import '@/lib/test/install-systems';
import { BattleStatus, ParticipantSide } from '@/lib/constants/battle';
import { withScales } from '@/lib/utils/abilities/build/scales';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { SCALE_COLORS, ScaleSchema } from '@/lib/utils/rules/scales/schema';
import type { BattleParticipant } from '@/types/battle';

const scale = (id: string, over: object = {}) =>
    ScaleSchema.parse({
        id,
        name: id,
        enabled: true,
        color: SCALE_COLORS[0],
        appliesTo: 'all',
        min: -10,
        max: 10,
        start: 0,
        visibleTo: 'allies',
        keep: 'always',
        recovery: [],
        fear: false,
        thresholds: [],
        ...over,
    });

const rules = (persistResources: boolean): Ruleset => ({
    ...DEFAULT_RULES,
    outOfCombat: { ...DEFAULT_RULES.outOfCombat, persistResources },
    scales: {
        list: [
            scale('fatigue', {
                recovery: [{ on: 'battleEnd', to: -1 }],
            }),
            scale('rage', { keep: 'battle' }),
        ],
    },
});

const hero = (fatigue: number): BattleParticipant => {
    const p = createMockParticipant();

    return {
        ...p,
        basicInfo: {
            ...p.basicInfo,
            id: 'h',
            sourceId: 'ch',
            sourceType: 'character',
            side: ParticipantSide.ALLY,
        },
        combatStats: { ...p.combatStats, currentHp: 1 },
        battleData: {
            ...p.battleData,
            scales: {
                fatigue: { value: fatigue, min: -10, max: 10 },
                rage: { value: 4, min: -10, max: 10 },
            },
        },
    };
};

const complete = (w: SettlementWorld, r: Ruleset, value: number) =>
    saveFrom(w, {
        from: BattleStatus.ACTIVE,
        rules: r,
        participants: [hero(value), ogre()],
        outcome: completion('victory'),
    });

const rollback = (w: SettlementWorld, r: Ruleset, value: number) =>
    saveFrom(w, {
        from: BattleStatus.COMPLETED,
        rules: r,
        participants: [hero(value), ogre()],
        outcome: rolledBack,
    });

const resources = (w: SettlementWorld) => w.state.characters[0]!.resources;

describe('scales after a battle', () => {
    it('reach the sheet and the next battle', async () => {
        const w = settlementWorld();

        await complete(w, rules(true), 4);

        const next = withScales(
            createMockParticipant(),
            { resources: resources(w) },
            rules(true),
            'heroes'
        );

        expect(next.battleData.scales?.fatigue?.value).toBe(3);
    });

    it('are the only thing written without kept resources', async () => {
        const w = settlementWorld({ resources: { hp: 9 } });

        await complete(w, rules(false), 4);

        expect(resources(w)).toEqual({ hp: 9, scales: { fatigue: 3 } });
    });

    it('come back with a rollback and are not doubled by the next completion', async () => {
        const w = settlementWorld({ resources: { scales: { fatigue: -5 } } });

        await complete(w, rules(false), 4);
        await rollback(w, rules(false), 4);

        expect(resources(w)).toEqual({ scales: { fatigue: -5 } });

        await complete(w, rules(false), 4);

        expect(resources(w)).toEqual({ scales: { fatigue: 3 } });
    });

    it('leave no trace of a number that was not there before', async () => {
        const w = settlementWorld();

        await complete(w, rules(false), 4);
        await rollback(w, rules(false), 4);

        expect(resources(w)).toEqual({});
    });

    it('keep a number set by hand after the completion', async () => {
        const w = settlementWorld();

        await complete(w, rules(false), 4);
        w.state.characters[0]!.resources = { scales: { fatigue: 7 } };
        await rollback(w, rules(false), 4);

        expect(resources(w)).toEqual({ scales: { fatigue: 7 } });
    });

    it('store nothing for a hero who never left the start', async () => {
        const w = settlementWorld();

        await complete(w, rules(false), 1);

        expect(resources(w)).toEqual({});
    });
});
