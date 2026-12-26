import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { teleportTo } from '@/lib/utils/battle/spell/cast/movement/move-self';
import { resolveSpellTargets } from '@/lib/utils/battle/spell/targeting/resolve';
import { spellBlockedBy } from '@/lib/utils/battle/spell/zones/missile';
import { teleportBlocked } from '@/lib/utils/battle/spell/zones/teleport';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, SpellZoneRuntime } from '@/types/battle/grid';

const at = (
    id: string,
    x: number,
    side: BattleParticipant['basicInfo']['side'] = ParticipantSide.ALLY
): BattleParticipant => {
    const p = makeParticipant({ id, side });

    return { ...p, battleData: { ...p.battleData, position: { x, y: 0 } } };
};

const mapWith = (cells: string[], zone: Partial<SpellZoneRuntime>): BattleMapConfig =>
    ({
        cols: 40,
        rows: 5,
        background: null,
        opacity: 0.3,
        terrain: Object.fromEntries(cells.map((k) => [k, { kind: 'hazard', zoneId: 'z' }])),
        spellZones: {
            z: { casterId: 'c', spellId: 's', spellName: 'Ward', side: 'all', triggers: {}, dc: 15, ...zone },
        },
    }) as unknown as BattleMapConfig;

const ward = ['10:0', '11:0', '12:0'];

const gate = (roll: number) => ({ rules: DEFAULT_RULES, rng: () => roll, round: 1 });

describe('teleport-blocking zones', () => {
    const mover = at('m', 2);

    it('blocks a teleport into a zone and out of it, by direction', () => {
        const into = mapWith(ward, { blocksTeleport: { dir: 'in' } });

        expect(teleportBlocked(into, [mover], mover, { x: 2, y: 0 }, { x: 11, y: 0 }).blocked).toBe(true);
        expect(teleportBlocked(into, [mover], mover, { x: 2, y: 0 }, { x: 20, y: 0 }).blocked).toBe(false);

        const inside = at('i', 11);

        expect(teleportBlocked(into, [inside], inside, { x: 11, y: 0 }, { x: 2, y: 0 }).blocked).toBe(false);

        const out = mapWith(ward, { blocksTeleport: { dir: 'out' } });

        expect(teleportBlocked(out, [inside], inside, { x: 11, y: 0 }, { x: 2, y: 0 }).blocked).toBe(true);
        expect(teleportBlocked(out, [inside], inside, { x: 10, y: 0 }, { x: 12, y: 0 }).blocked).toBe(false);
    });

    it('a save lets the mover through on success only', () => {
        const cage = mapWith(ward, { blocksTeleport: { dir: 'out', save: 'charisma' } });

        const inside = at('i', 11);

        expect(teleportBlocked(cage, [inside], inside, { x: 11, y: 0 }, { x: 2, y: 0 }, gate(0.99)).blocked).toBe(false);
        expect(teleportBlocked(cage, [inside], inside, { x: 11, y: 0 }, { x: 2, y: 0 }, gate(0.01)).blocked).toBe(true);
        expect(teleportBlocked(cage, [inside], inside, { x: 11, y: 0 }, { x: 2, y: 0 }).blocked).toBe(true);
    });

    it('a type filter spares other creatures', () => {
        const circle = mapWith(ward, { blocksTeleport: { dir: 'in', who: { tags: ['fiend'] } } });

        const fiend = at('f', 2);

        fiend.abilities.creatureType = 'fiend';

        expect(teleportBlocked(circle, [fiend], fiend, { x: 2, y: 0 }, { x: 11, y: 0 }, gate(0.5)).blocked).toBe(true);
        expect(teleportBlocked(circle, [mover], mover, { x: 2, y: 0 }, { x: 11, y: 0 }, gate(0.5)).blocked).toBe(false);
    });

    it('teleportTo leaves the mover in place when warded', () => {
        const map = mapWith(ward, { blocksTeleport: { dir: 'in' } });

        const r = teleportTo(map, [mover], 'm', { x: 11, y: 0 }, { gate: gate(0.5) });

        expect(r.participants[0].battleData.position).toEqual({ x: 2, y: 0 });
        expect(JSON.stringify(r.message)).toContain('teleportWarded');
    });
});

describe('spell-blocking zones (tiny hut)', () => {
    const hut = mapWith(ward, { blocksSpells: { maxLevel: 3 } });

    const caster = at('c', 2);

    const inside = at('i', 11, ParticipantSide.ENEMY);

    it('shuts out spells of level 3 or lower across the boundary, not higher ones', () => {
        expect(spellBlockedBy(hut, caster, inside, 1)).toBe(true);
        expect(spellBlockedBy(hut, caster, inside, 3)).toBe(true);
        expect(spellBlockedBy(hut, caster, inside, 4)).toBe(false);
    });

    it('lets spells fly inside the zone and outside it, but not through it', () => {
        const mate = at('m', 12);

        expect(spellBlockedBy(hut, inside, mate, 1)).toBe(false);
        expect(spellBlockedBy(hut, caster, at('o', 5), 1)).toBe(false);
        expect(spellBlockedBy(hut, caster, at('far', 20), 1)).toBe(true);
    });

    it('a cast from inside to outside is stopped too', () => {
        expect(spellBlockedBy(hut, inside, caster, 2)).toBe(true);
    });

    it('target resolution drops the warded creature', () => {
        const res = resolveSpellTargets(
            [caster, inside],
            caster,
            { id: 'fire-bolt', groupId: null, level: 1 },
            { kind: 'enemy', range: 120 } as never,
            ['i'],
            { map: hut, rules: DEFAULT_RULES }
        );

        expect(res.ok).toBe(false);

        const high = resolveSpellTargets(
            [caster, inside],
            caster,
            { id: 'fire-bolt', groupId: null, level: 1 },
            { kind: 'enemy', range: 120 } as never,
            ['i'],
            { map: hut, rules: DEFAULT_RULES, castLevel: 4 }
        );

        expect(high.ok).toBe(true);
    });
});
