import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { reachable } from '@/lib/utils/battle/grid/movement/path';
import { barrierBlocks } from '@/lib/utils/battle/spell/zones/barrier';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleMapConfig, SpellZoneRuntime } from '@/types/battle/grid';

const caster = placed('c', { side: ParticipantSide.ALLY, at: { x: 5, y: 0 } });

const mapWith = (
    barrier: SpellZoneRuntime['barrier'],
    cells: string[]
): BattleMapConfig =>
    testMap(8, 1, {
        terrain: Object.fromEntries(
            cells.map((k) => [k, { kind: 'hazard' as const, zoneId: 'z' }])
        ),
        spellZones: {
            z: {
                casterId: 'c',
                spellId: 's',
                spellName: 'S',
                side: 'enemies',
                triggers: {},
                barrier,
            },
        },
    });

describe('zone barriers', () => {
    it('enemies/enter blocks enemy, lets ally', () => {
        const map = mapWith({ blocks: 'enter', who: 'enemies' }, ['3:0']);

        const enemy = placed('e', { at: { x: 0, y: 0 } });

        const ally = placed('a', {
            side: ParticipantSide.ALLY,
            at: { x: 0, y: 0 },
        });

        expect(
            reachable(map, [caster, enemy], enemy, 7, {
                rules: DEFAULT_RULES,
            }).has('3:0')
        ).toBe(false);
        expect(
            reachable(map, [caster, ally], ally, 7, {
                rules: DEFAULT_RULES,
            }).has('3:0')
        ).toBe(true);
        expect(
            barrierBlocks(
                map,
                [caster, enemy],
                enemy,
                { x: 2, y: 0 },
                { x: 3, y: 0 }
            )
        ).toBe(true);
    });

    it('all/both traps the occupant', () => {
        const map = mapWith({ blocks: 'both', who: 'all' }, ['1:0', '2:0']);

        const inside = placed('e', { at: { x: 1, y: 0 } });

        const reach = reachable(map, [inside], inside, 7, {
            rules: DEFAULT_RULES,
        });

        expect(reach.has('2:0')).toBe(true);
        expect(reach.has('0:0')).toBe(false);
        expect(reach.has('3:0')).toBe(false);
    });

    it('tags barrier blocks only matching creatures', () => {
        const map = mapWith({ blocks: 'enter', who: { tags: ['fiend'] } }, [
            '3:0',
        ]);

        const fiend = placed('f', { at: { x: 0, y: 0 } });

        fiend.abilities.race = 'Fiend';

        const orc = placed('o', { at: { x: 0, y: 0 } });

        expect(
            reachable(map, [fiend], fiend, 7, { rules: DEFAULT_RULES }).has(
                '3:0'
            )
        ).toBe(false);
        expect(
            reachable(map, [orc], orc, 7, { rules: DEFAULT_RULES }).has('3:0')
        ).toBe(true);
    });

    it('a barrier with a test stays absolute without a rule system test', () => {
        const map = mapWith(
            {
                blocks: 'enter',
                who: { tags: ['fiend'] },
                test: { test: 'cool', difficulty: 'hard' },
            },
            ['3:0']
        );

        const fiend = placed('f', { at: { x: 0, y: 0 } });

        fiend.abilities.race = 'Fiend';

        expect(
            barrierBlocks(map, [fiend], fiend, { x: 2, y: 0 }, { x: 3, y: 0 })
        ).toBe(true);
    });

    it('no barriers leaves paths unchanged', () => {
        const plain = testMap(8, 1);

        const zones = testMap(8, 1, {
            spellZones: {
                z: {
                    casterId: 'c',
                    spellId: 's',
                    spellName: 'S',
                    side: 'enemies',
                    triggers: {},
                },
            },
        });

        const m = placed('m', { at: { x: 0, y: 0 } });

        expect([
            ...reachable(zones, [m], m, 7, { rules: DEFAULT_RULES }),
        ]).toEqual([...reachable(plain, [m], m, 7, { rules: DEFAULT_RULES })]);
    });
});

describe('barrier who tags by creature type', () => {
    it('matches abilities.creatureType', () => {
        const map = mapWith({ blocks: 'enter', who: { tags: ['undead'] } }, [
            '3:0',
        ]);

        const undead = placed('u', { at: { x: 0, y: 0 } });

        undead.abilities.creatureType = 'Undead';

        const orc = placed('o', { at: { x: 0, y: 0 } });

        expect(
            reachable(map, [undead], undead, 7, { rules: DEFAULT_RULES }).has(
                '3:0'
            )
        ).toBe(false);
        expect(
            reachable(map, [orc], orc, 7, { rules: DEFAULT_RULES }).has('3:0')
        ).toBe(true);
    });
});
