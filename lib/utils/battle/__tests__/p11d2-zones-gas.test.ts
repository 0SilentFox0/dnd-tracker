import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { burnZones, disperseGas } from '@/lib/utils/battle/spell/zones/dissipate';
import { moveZone } from '@/lib/utils/battle/spell/zones/move';
import { zoneCasterTurnStart } from '@/lib/utils/battle/spell/zones/schedule';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { zoneSchema } from '@/lib/utils/spells/model/zone/schema-factory';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, SpellZoneRuntime } from '@/types/battle/grid';

const at = (id: string, x: number, y = 0, side = ParticipantSide.ALLY): BattleParticipant => {
    const p = makeParticipant({ id, side });

    return { ...p, battleData: { ...p.battleData, position: { x, y } } };
};

const cellsAround = (cx: number, cy: number, r: number) =>
    Array.from({ length: (2 * r + 1) ** 2 }, (_, i) => ({
        x: cx - r + (i % (2 * r + 1)),
        y: cy - r + Math.floor(i / (2 * r + 1)),
    }));

const zoneMap = (
    zones: Record<string, { cells: { x: number; y: number }[]; zone: Partial<SpellZoneRuntime> }>
): BattleMapConfig => {
    const terrain: Record<string, unknown> = {};

    const spellZones: Record<string, unknown> = {};

    for (const [id, { cells, zone }] of Object.entries(zones)) {
        for (const c of cells) terrain[`${c.x}:${c.y}`] = { kind: 'hazard', zoneId: id };

        const centre = cells[Math.floor(cells.length / 2)];

        spellZones[id] = {
            casterId: 'c',
            spellId: 's',
            spellName: id,
            side: 'all',
            triggers: {},
            centre,
            offsets: cells.map((c) => ({ x: c.x - centre.x, y: c.y - centre.y })),
            ...zone,
        };
    }

    return { cols: 40, rows: 40, background: null, opacity: 0.3, terrain, spellZones } as unknown as BattleMapConfig;
};

describe('ZONE-DISPERSE', () => {
    it('removes gas cells in the radius, keeps non-gas zones and far gas cells', () => {
        const map = zoneMap({
            fog: { cells: cellsAround(10, 10, 2), zone: { gas: true } },
            web: { cells: cellsAround(10, 20, 1), zone: {} },
        });

        const out = disperseGas(map, { x: 10, y: 10 }, 1);

        expect(out.cells).toBe(9);
        expect(Object.keys(out.map.terrain ?? {}).filter((k) => out.map.terrain?.[k].zoneId === 'fog')).toHaveLength(16);
        expect(Object.values(out.map.terrain ?? {}).filter((c) => c.zoneId === 'web')).toHaveLength(9);
        expect(out.map.spellZones?.fog.offsets).toHaveLength(16);
    });

    it('drops the zone when every cell is dispersed', () => {
        const map = zoneMap({ fog: { cells: cellsAround(10, 10, 1), zone: { gas: true } } });

        expect(disperseGas(map, { x: 10, y: 10 }, 5).map.spellZones).toBeUndefined();
    });
});

describe('ZONE-BURN', () => {
    const ctx = { round: 1, rng: () => 0.5, rules: DEFAULT_RULES };

    it('burns the covered web cells and hurts who stands there', () => {
        const map = zoneMap({ web: { cells: cellsAround(10, 10, 1), zone: { burnsOn: ['fire'] } } });

        const victim = at('v', 10, 10);

        const bystander = at('b', 30, 30);

        const out = burnZones({ map, participants: [at('c', 0, 0), victim, bystander], cells: new Set(['10:10']), ctx });

        if (!out) throw new Error('no burn');

        expect(out.map.terrain?.['10:10']).toBeUndefined();
        expect(out.map.terrain?.['9:9']).toBeDefined();
        expect(out.participants[1].combatStats.currentHp).toBeLessThan(victim.combatStats.currentHp);
        expect(out.participants[2].combatStats.currentHp).toBe(bystander.combatStats.currentHp);
    });

    it('leaves zones without burnsOn alone', () => {
        const map = zoneMap({ web: { cells: cellsAround(10, 10, 1), zone: {} } });

        expect(burnZones({ map, participants: [at('v', 10, 10)], cells: new Set(['10:10']), ctx })).toBeNull();
    });
});

describe('ZONE-DRIFT-CHOICE', () => {
    const cloud = (steer?: true): BattleMapConfig =>
        zoneMap({
            cloud: {
                cells: cellsAround(10, 10, 1),
                zone: { move: { feet: 10, by: 'drift', ...(steer && { steer }) }, castRound: 1 },
            },
        });

    const caster = at('c', 4, 10);

    const move = (map: BattleMapConfig, to: { x: number; y: number }, round = 2) =>
        moveZone({
            map,
            participants: [caster],
            zoneId: 'cloud',
            actorId: 'c',
            correction: false,
            onTurn: true,
            to,
            round,
            rng: () => 0.5,
            rules: DEFAULT_RULES,
        });

    const drift = (map: BattleMapConfig) =>
        zoneCasterTurnStart({ map, casterId: 'c', participants: [caster], round: 3, rng: () => 0.5, rules: DEFAULT_RULES });

    it('stores the heading once per turn and drifts that way', () => {
        const steered = move(cloud(true), { x: 10, y: 0 });

        expect(steered.ok).toBe(true);

        if (!steered.ok) return;

        expect(steered.map.spellZones?.cloud.steerDir).toEqual({ dx: 0, dy: -1 });
        expect(steered.map.spellZones?.cloud.centre).toEqual({ x: 10, y: 10 });
        expect(move(steered.map, { x: 10, y: 0 }).ok).toBe(false);

        const drifted = drift(steered.map).map;

        expect(drifted?.spellZones?.cloud.centre).toEqual({ x: 10, y: 8 });
    });

    it('without steer the cloud drifts away from the caster as before and cannot be steered', () => {
        expect(move(cloud(), { x: 10, y: 0 }).ok).toBe(false);
        expect(drift(cloud()).map?.spellZones?.cloud.centre).toEqual({ x: 12, y: 10 });
    });
});

describe('zone schema fields', () => {
    const schema = zoneSchema(z.number());

    it('accepts gas, burnsOn and steer on a drift move', () => {
        expect(
            schema.safeParse({ gas: true, burnsOn: ['fire'], move: { feet: 10, by: 'drift', steer: true } }).success
        ).toBe(true);
    });

    it('rejects steer on a non-drift move and unknown burn types', () => {
        expect(schema.safeParse({ move: { feet: 10, by: 'action', steer: true } }).success).toBe(false);
        expect(schema.safeParse({ burnsOn: ['cold'] }).success).toBe(false);
    });
});
