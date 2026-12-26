import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { BattleStatus, ParticipantSide } from '@/lib/constants/battle';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import {
    type MapModeDefinition,
    registerTestMode,
} from '@/lib/utils/battle/modes';
import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { settlePhase } from '@/lib/utils/battle/pipeline/run-battle-mutation/settle';
import type { LoadedBattle } from '@/lib/utils/battle/store';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const EYE = { casterId: 'seer', castId: 'seer:eye@1#0' };

const CLOUD = { casterId: 'mage', castId: 'mage:cloud@1#0' };

const cloudCell = cellKey({ x: 7, y: 7 });

const map = testMap(10, 10, {
    sensors: {
        eye: {
            casterId: EYE.casterId,
            spellId: 'eye',
            spellName: 'Eye',
            kind: 'sight',
            anchor: { cell: { x: 4, y: 4 } },
            radius: 4,
            untilRound: 9,
            concentrationOf: EYE,
        },
    },
    terrain: { [cloudCell]: { kind: 'hazard', zoneId: 'cloud' } },
    spellZones: {
        cloud: {
            casterId: CLOUD.casterId,
            spellId: 'cloud',
            spellName: 'Cloud',
            side: 'all',
            triggers: {},
            concentrationOf: CLOUD,
        },
    },
});

const ally = (id: string, y: number) =>
    placed(id, { side: ParticipantSide.ALLY, at: { x: 0, y } });

const holding = (p: BattleParticipant, castId: string): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: [
            makeEffect('concentration', {
                concentration: { castId, spellName: 'x', tracksEffects: true },
            }),
        ],
    },
});

const seer = ally('seer', 0);

const mage = ally('mage', 2);

const seerHolds = holding(seer, EYE.castId);

const mageHolds = holding(mage, CLOUD.castId);

const foe = placed('foe', { at: { x: 9, y: 9 } });

const loaded: LoadedBattle = {
    scene: {
        id: 'b1',
        campaignId: 'c1',
        status: BattleStatus.ACTIVE,
        round: 1,
        turnIndex: 0,
        version: 1,
        eventSeq: 0,
        pendingChoice: null,
        startedAt: null,
        completedAt: null,
    },
    meta: {
        name: 'Battle',
        description: null,
        setup: [],
        friendlyFire: false,
        rules: {
            ...DEFAULT_RULES,
            concentration: { enabled: true, dcCap: null },
        },
        critChoiceByDm: false,
        map,
        createdAt: new Date(0),
    },
    participants: [seerHolds, mageHolds, foe],
    pending: [],
    isDM: true,
};

const settle = (
    participants: BattleParticipant[],
    scene?: MutationResult['scene'],
    from = loaded
) =>
    settlePhase({
        loaded: from,
        withPlan: {
            participants,
            pending: [],
            events: [],
            ...(scene && { scene }),
        },
        isDryRun: false,
        rng: () => 0.5,
        skipGrantExpiry: false,
    });

describe('the map handed from step to step in settlePhase', () => {
    it('leaves the map alone while both casters concentrate', () => {
        expect(settle(loaded.participants).scene?.map).toBeUndefined();
    });

    it('drops only the sensor when its caster lost concentration', () => {
        const out = settle([seer, mageHolds, foe]).scene?.map;

        expect(out?.sensors).toBeUndefined();
        expect(out?.spellZones).toEqual(map.spellZones);
        expect(out?.terrain).toEqual(map.terrain);
    });

    it('drops only the zone when its caster lost concentration', () => {
        const out = settle([seerHolds, mage, foe]).scene?.map;

        expect(out?.sensors).toEqual(map.sensors);
        expect(out?.spellZones?.cloud).toBeUndefined();
        expect(out?.terrain?.[cloudCell]).toBeUndefined();
    });

    it('drops the sensor and the zone when both lost concentration at once', () => {
        const out = settle([seer, mage, foe]).scene?.map;

        expect(out?.sensors).toBeUndefined();
        expect(out?.spellZones?.cloud).toBeUndefined();
        expect(out?.terrain?.[cloudCell]).toBeUndefined();
    });

    it('does the same on the map the mutation itself changed', () => {
        const out = settle([seer, mage, foe], {
            map: { ...map, opacity: 0.9 },
        }).scene?.map;

        expect(out?.opacity).toBe(0.9);
        expect(out?.sensors).toBeUndefined();
        expect(out?.spellZones?.cloud).toBeUndefined();
    });

    it('does not bring back a map the mutation removed', () => {
        expect(settle([seer, mage, foe], { map: null }).scene?.map).toBeNull();
    });
});

describe('the map handed to the hooks of a map mode', () => {
    type FakeMap = BattleMapConfig & { fake?: true };

    const seen: Record<string, BattleMapConfig> = {};

    const fake: MapModeDefinition<true> = {
        key: 'fake',
        configOf: (m) => (m as FakeMap | null | undefined)?.fake ?? null,
        withConfig: (m) => m,
        server: {
            afterMutation: vi.fn(({ map: handed, result }) => {
                seen.afterMutation = handed;

                return result;
            }),
            afterSettle: vi.fn(({ map: handed, result }) => {
                seen.afterSettle = handed;

                return result;
            }),
        },
        engine: {},
        client: {},
    };

    let off = () => {};

    afterEach(() => off());

    it('has no sensor that placement has just dropped', () => {
        off = registerTestMode(fake as MapModeDefinition<unknown>);

        const fakeMap: FakeMap = { ...map, fake: true };

        settle([seer, mageHolds, foe], undefined, {
            ...loaded,
            meta: { ...loaded.meta, map: fakeMap },
        });

        expect(seen.afterMutation.spellZones).toEqual(map.spellZones);
        expect(seen.afterMutation.sensors).toBeUndefined();
        expect(seen.afterSettle.sensors).toBeUndefined();
    });
});
