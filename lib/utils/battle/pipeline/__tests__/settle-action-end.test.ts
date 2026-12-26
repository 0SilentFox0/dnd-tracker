import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { BattleStatus, ParticipantSide } from '@/lib/constants/battle';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { edgeKeyBetween } from '@/lib/utils/battle/grid/obstacles/edge-keys';
import { composeEffectiveMap } from '@/lib/utils/battle/map-storage/effective-map';
import { withBaseDoors } from '@/lib/utils/battle/map-storage/persisted-map';
import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { settlePhase } from '@/lib/utils/battle/pipeline/run-battle-mutation/settle';
import type { LoadedBattle } from '@/lib/utils/battle/store';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { grappleKey } from '@/systems/d20/rules/actions/grapple/links';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, BattleMapState } from '@/types/battle/grid';

const rules = {
    ...DEFAULT_RULES,
    actions: { ...DEFAULT_RULES.actions, enabled: true },
    concentration: { enabled: true, dcCap: null },
};

const loadedWith = (
    participants: BattleParticipant[],
    map: BattleMapConfig,
    mapState?: BattleMapState
): LoadedBattle => ({
    scene: {
        id: 'b1',
        campaignId: 'c1',
        status: BattleStatus.ACTIVE,
        round: 2,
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
        rules,
        critChoiceByDm: false,
        map,
        ...(mapState && { mapState }),
        createdAt: new Date(0),
    },
    participants,
    pending: [],
    isDM: true,
});

const settle = (
    loaded: LoadedBattle,
    participants = loaded.participants,
    scene?: MutationResult['scene']
) =>
    settlePhase({
        loaded,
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

const holder = placed('holder', {
    side: ParticipantSide.ALLY,
    at: { x: 1, y: 1 },
});

const held = (by: string): BattleParticipant => {
    const p = placed('held', { at: { x: 2, y: 1 } });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect('grappled', { abilityKey: grappleKey(by) }),
            ],
        },
    };
};

const foe = placed('foe', { at: { x: 8, y: 8 } });

const stillHeld = (out: MutationResult) =>
    out.participants
        .find((p) => p.basicInfo.id === 'held')!
        .battleData.activeEffects.some((e) => !!e.abilityKey);

const edge = edgeKeyBetween('square', { x: 1, y: 1 }, { x: 2, y: 1 }) as string;

const doorMap = testMap(10, 10, {
    doors: { [edge]: { open: false } },
});

const state = (open: boolean): BattleMapState => ({
    removedEdges: [],
    doors: { [edge]: { open } },
});

describe('the map change of the same action', () => {
    it('lets go when a door closes between the holder and the target', () => {
        const loaded = loadedWith(
            [holder, held('holder'), foe],
            composeEffectiveMap(doorMap, state(true)),
            state(true)
        );

        const out = settle(loaded, undefined, { mapState: state(false) });

        expect(stillHeld(out)).toBe(false);
    });

    it('lets go when the door goes back to its closed base state', () => {
        const loaded = loadedWith(
            [holder, held('holder'), foe],
            composeEffectiveMap(doorMap, state(true)),
            state(true)
        );

        const out = settle(loaded, undefined, {
            mapState: { removedEdges: [], doors: {} },
        });

        expect(stillHeld(out)).toBe(false);
    });

    it('keeps the hold through an open door when the walls are repainted', () => {
        const effective = composeEffectiveMap(doorMap, state(true));

        const loaded = loadedWith(
            [holder, held('holder'), foe],
            effective,
            state(true)
        );

        const out = settle(loaded, undefined, {
            map: { ...withBaseDoors(effective), opacity: 0.9 },
        });

        expect(stillHeld(out)).toBe(true);
    });
});

describe('the order of the end of an action', () => {
    it('lets a summon vanish before the grapples are checked', () => {
        const spirit: BattleParticipant = {
            ...holder,
            basicInfo: { ...holder.basicInfo, id: 'spirit' },
            battleData: {
                ...holder.battleData,
                summonLife: {
                    casterId: 'holder',
                    spellId: 's',
                    expiresRound: 1,
                },
            },
        };

        const caster = placed('holder', {
            side: ParticipantSide.ALLY,
            at: { x: 5, y: 5 },
        });

        const loaded = loadedWith(
            [spirit, caster, held('spirit'), foe],
            testMap()
        );

        const out = settle(loaded);

        expect(
            out.participants.find((p) => p.basicInfo.id === 'spirit')!.battleData
                .dismissed
        ).toBe(true);
        expect(stillHeld(out)).toBe(false);
    });

    it('takes a dead zone off the map before creatures come back to it', () => {
        const cell = { x: 4, y: 4 };

        const map = testMap(10, 10, {
            terrain: { [cellKey(cell)]: { kind: 'wall', zoneId: 'z' } },
            spellZones: {
                z: {
                    casterId: 'foe',
                    spellId: 's',
                    spellName: 'S',
                    side: 'all',
                    triggers: {},
                    concentrationOf: { casterId: 'foe', castId: 'gone' },
                },
            },
        });

        const gone = placed('gone', { at: cell });

        const away: BattleParticipant = {
            ...gone,
            battleData: {
                ...gone.battleData,
                activeEffects: [
                    makeEffect('banished', { offMap: { mode: 'banish' } }),
                ],
            },
        };

        const loaded = loadedWith([away, foe], map);

        const out = settle(loaded, [gone, foe]);

        expect(out.scene?.map?.spellZones?.z).toBeUndefined();
        expect(out.participants[0].battleData.position).toEqual(cell);
    });
});
