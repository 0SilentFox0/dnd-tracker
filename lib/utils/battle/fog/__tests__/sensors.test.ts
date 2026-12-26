import { describe, expect, it } from 'vitest';

import { fogView } from '../fog-view';
import { fogSightOfPlayers } from '../participant-visibility';
import {
    dropDeadSensors,
    liveSensorsOf,
    pruneExpiredSensors,
} from '../sensors';

import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import {
    castIdFor,
    castsOnMap,
    uniqueCastId,
} from '@/lib/utils/battle/cast-tags';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, SpellSensor } from '@/types/battle/grid';

const unit = (
    id: string,
    controlledBy: string,
    x: number,
    over: { side?: string; status?: string; effects?: unknown[] } = {}
): BattleParticipant =>
    ({
        basicInfo: {
            id,
            controlledBy,
            side: over.side ?? ParticipantSide.ALLY,
        },
        combatStats: {
            gridSize: 1,
            status: over.status ?? CombatStatus.ACTIVE,
        },
        battleData: {
            position: { x, y: 2 },
            activeEffects: over.effects ?? [],
        },
    }) as unknown as BattleParticipant;

const sensor = (over: Partial<SpellSensor> = {}): SpellSensor => ({
    casterId: 'hero',
    spellId: 'eye',
    spellName: 'Arcane Eye',
    kind: 'sight',
    anchor: { cell: { x: 14, y: 2 } },
    radius: 2,
    untilRound: 5,
    ...over,
});

const baseMap: BattleMapConfig = {
    cols: 20,
    rows: 5,
    background: null,
    opacity: 1,
};

const withSensors = (
    sensors: Record<string, SpellSensor>,
    extra: Partial<BattleMapConfig> = {}
): BattleMapConfig => ({ ...baseMap, ...extra, sensors });

const view = (
    map: BattleMapConfig,
    participants: BattleParticipant[],
    viewerId: string,
    extra: {
        shareAllies?: boolean;
        mode?: 'vision' | 'reveal';
        revealed?: [number, number, number][];
    } = {}
) =>
    fogView({
        map,
        participants,
        mode: extra.mode ?? 'vision',
        viewerId,
        isDM: false,
        revealed: extra.revealed ?? [],
        radius: 2,
        shareAllies: extra.shareAllies,
        sensors: liveSensorsOf(map, participants),
        cellFeet: 5,
    });

describe('sensor in the fog view', () => {
    const hero = unit('hero', 'a', 1);

    const ally = unit('ally', 'b', 1);

    const enemy = unit('enemy', 'dm', 14, { side: ParticipantSide.ENEMY });

    it('opens cells around the sensor for its owner', () => {
        const map = withSensors({ s1: sensor() });

        const v = view(map, [hero, enemy], 'a');

        expect(v.visible.has(cellKey({ x: 14, y: 2 }))).toBe(true);
        expect(v.visibleIds.has('enemy')).toBe(true);
    });

    it('works in reveal mode too', () => {
        const map = withSensors({ s1: sensor() });

        const v = view(map, [hero, enemy], 'a', { mode: 'reveal' });

        expect(v.visibleIds.has('enemy')).toBe(true);
    });

    it('stops at a wall seen from the sensor side', () => {
        const map = withSensors(
            { s1: sensor({ radius: 4, anchor: { cell: { x: 12, y: 2 } } }) },
            { sightBlocked: [cellKey({ x: 13, y: 2 })] }
        );

        const v = view(map, [hero, enemy], 'a');

        expect(v.visible.has(cellKey({ x: 14, y: 2 }))).toBe(false);
        expect(v.visibleIds.has('enemy')).toBe(false);
    });

    it('another player sees it only with shared allies', () => {
        const map = withSensors({ s1: sensor() });

        const players = [hero, ally, enemy];

        expect(view(map, players, 'b').visibleIds.has('enemy')).toBe(false);
        expect(
            view(map, players, 'b', { shareAllies: true }).visibleIds.has(
                'enemy'
            )
        ).toBe(true);
    });

    it('a DM caster sensor does not help players', () => {
        const dmCaster = unit('dmmage', 'dm', 18, {
            side: ParticipantSide.ALLY,
        });

        const map = withSensors({
            s1: sensor({
                casterId: 'dmmage',
                anchor: { cell: { x: 14, y: 2 } },
            }),
        });

        const ctx = {
            map,
            fog: { mode: 'vision' as const, revealed: [], visionRadius: 2 },
            dmUserIds: null,
            cellFeet: 5,
        };

        const hidden = fogSightOfPlayers(ctx, [
            hero,
            dmCaster,
            enemy,
        ]).hiddenIds;

        expect(hidden.has('enemy')).toBe(true);
    });

    it('server redaction follows the player sensor', () => {
        const map = withSensors({ s1: sensor() });

        const ctx = {
            map,
            fog: { mode: 'vision' as const, revealed: [], visionRadius: 2 },
            dmUserIds: null,
            cellFeet: 5,
        };

        expect(
            fogSightOfPlayers(ctx, [hero, enemy]).hiddenIds.has('enemy')
        ).toBe(false);
        expect(
            fogSightOfPlayers({ ...ctx, map: baseMap, cellFeet: 5 }, [
                hero,
                enemy,
            ]).hiddenIds.has('enemy')
        ).toBe(true);
    });

    it('tokens sensor shows fixed enemies through fog, but not a hidden one', () => {
        const hiddenEnemy = unit('shy', 'dm', 15, {
            side: ParticipantSide.ENEMY,
            effects: [{ effects: [{ type: 'hidden' }] }],
        });

        const far = unit('far', 'dm', 19, { side: ParticipantSide.ENEMY });

        const map = withSensors({
            t: sensor({
                kind: 'tokens',
                anchor: { participantId: 'hero' },
                radius: 20,
                tokenIds: ['enemy', 'shy', 'far'],
            }),
        });

        const players = [hero, enemy, hiddenEnemy, far];

        const v = view(map, players, 'a');

        expect(v.visibleIds.has('enemy')).toBe(true);
        expect(v.visibleIds.has('far')).toBe(true);
        expect(v.visibleIds.has('shy')).toBe(false);
    });

    it('tokens radius limits which tokens are shown', () => {
        const hiddenEnemy = unit('shy', 'dm', 15, {
            side: ParticipantSide.ENEMY,
            effects: [{ effects: [{ type: 'hidden' }] }],
        });

        const far = unit('far', 'dm', 19, { side: ParticipantSide.ENEMY });

        const map = withSensors({
            t: sensor({
                kind: 'tokens',
                anchor: { participantId: 'hero' },
                radius: 14,
                tokenIds: ['enemy', 'shy', 'far'],
            }),
        });

        const v = view(map, [hero, enemy, hiddenEnemy, far], 'a');

        expect(v.visibleIds.has('enemy')).toBe(true);
        expect(v.visibleIds.has('far')).toBe(false);
    });

    it('a fallen anchor participant deactivates the sensor', () => {
        const fallen = unit('hero', 'a', 1, {
            status: CombatStatus.UNCONSCIOUS,
        });

        const map = withSensors({
            t: sensor({ anchor: { participantId: 'target' } }),
        });

        const target = unit('target', 'dm', 14, { status: CombatStatus.DEAD });

        expect(liveSensorsOf(map, [fallen, target])).toEqual([]);
    });

    it('off mode and maze maps are unchanged', () => {
        const map = withSensors({ s1: sensor() });

        const off = fogView({
            map,
            participants: [hero, enemy],
            mode: 'off',
            viewerId: 'a',
            isDM: false,
            revealed: [],
            radius: 2,
            sensors: liveSensorsOf(map, [hero, enemy]),
            cellFeet: 5,
        });

        expect(off.visible.size).toBe(map.cols * map.rows);

        const maze = { ...map, maze: {} as never };

        const v = view(maze, [hero, enemy], 'a');

        expect(v.visible.size).toBe(map.cols * map.rows);
    });
});

describe('sensor lifecycle', () => {
    const map = withSensors({
        old: sensor({ untilRound: 3 }),
        live: sensor({ untilRound: 4 }),
    });

    it('prunes only expired sensors; the boundary round stays', () => {
        expect(pruneExpiredSensors(map, 3)).toBeNull();

        const pruned = pruneExpiredSensors(map, 4);

        expect(Object.keys(pruned?.sensors ?? {})).toEqual(['live']);
        expect(pruneExpiredSensors(pruned as BattleMapConfig, 4)).toBeNull();
        expect(
            pruneExpiredSensors(pruned as BattleMapConfig, 5)?.sensors
        ).toBeUndefined();
    });

    it('drops sensors whose concentration is no longer live or whose caster left', () => {
        const tag = { casterId: 'hero', castId: 'c1' };

        const m = withSensors({
            held: sensor({ concentrationOf: tag }),
            free: sensor(),
            orphan: sensor({ casterId: 'gone' }),
        });

        const hero = unit('hero', 'a', 1);

        const out = dropDeadSensors(m, [hero], () => false);

        expect(Object.keys(out?.sensors ?? {})).toEqual(['free']);
        expect(
            dropDeadSensors(
                withSensors({ free: sensor() }),
                [hero],
                () => false
            )
        ).toBeNull();
        expect(
            Object.keys(dropDeadSensors(m, [hero], () => true)?.sensors ?? {})
        ).toEqual(['held', 'free']);
    });

    it('castsOnMap lists zone, terrain and sensor casts', () => {
        const tag = (castId: string) => ({ casterId: 'hero', castId });

        const m: BattleMapConfig = {
            ...baseMap,
            spellZones: { z: { concentrationOf: tag('a') } as never },
            terrain: {
                '1,1': { damage: { concentrationOf: tag('b') } } as never,
            },
            sensors: { s: sensor({ concentrationOf: tag('c') }) },
        };

        expect([...castsOnMap(m)].sort()).toEqual(['a', 'b', 'c']);
        expect(castsOnMap(null).size).toBe(0);
    });

    it('uniqueCastId sees a sensor key', () => {
        const id = castIdFor('hero', 'eye', 1, 0);

        const m = withSensors({ [`${id}#sensor0`]: sensor() });

        expect(uniqueCastId([], m, 'hero', 'eye', 1)).toBe(
            castIdFor('hero', 'eye', 1, 1)
        );
    });
});
