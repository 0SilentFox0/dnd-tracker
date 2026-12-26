import { describe, expect, it } from 'vitest';

import { lightHiddenIds } from '../light-hidden';

import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, MapLight } from '@/types/battle/grid';

const darkvision = resolved({
    trigger: { event: 'passive' },
    effects: [
        {
            kind: 'flag',
            flag: 'sense',
            sense: 'darkvision',
            range: 60,
        } as never,
    ],
});

const lamp: MapLight = {
    x: 5,
    y: 0,
    radius: 3,
    color: '#ffffff',
    intensity: 1,
    flicker: 0,
};

const dark = testMap(30, 30, { ambientLight: 'darkness' });

const of = (p: BattleParticipant, controlledBy: string): BattleParticipant => ({
    ...p,
    basicInfo: { ...p.basicInfo, controlledBy },
});

const fallen = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    combatStats: { ...p.combatStats, status: CombatStatus.DEAD },
});

const hero = of(
    placed('hero', { side: ParticipantSide.ALLY, at: { x: 0, y: 0 } }),
    'u1'
);

const foe = of(placed('foe', { at: { x: 5, y: 0 } }), CONTROLLED_BY_DM);

const hidden = (
    map: BattleMapConfig | null,
    ps: BattleParticipant[],
    userIds: string[] = ['u1'],
    shareAllies = false
) => [...lightHiddenIds(map, ps, { userIds, shareAllies, dmUserIds: null }, 5)];

describe('lightHiddenIds', () => {
    it('is empty on a bright map', () => {
        expect(hidden(testMap(30), [hero, foe])).toEqual([]);
    });

    it('hides a distant enemy in the dark', () => {
        expect(hidden(dark, [hero, foe])).toEqual(['foe']);
    });

    it('shows the enemy under a lamp', () => {
        expect(hidden({ ...dark, lights: [lamp] }, [hero, foe])).toEqual([]);
    });

    it('shows the enemy when a creature of the side has darkvision, if the side shares its sight', () => {
        const seer = placed('seer', {
            side: ParticipantSide.ALLY,
            at: { x: 1, y: 0 },
            abilities: [darkvision],
        });

        expect(hidden(dark, [hero, seer, foe], ['u1'], true)).toEqual([]);
        expect(hidden(dark, [hero, seer, foe])).toEqual(['foe']);
        expect(hidden(dark, [hero, of(seer, 'u1'), foe])).toEqual([]);
    });

    it('never hides allies or the viewers themselves', () => {
        const ally = placed('ally', {
            side: ParticipantSide.ALLY,
            at: { x: 9, y: 0 },
        });

        expect(hidden(dark, [hero, ally])).toEqual([]);
        expect(hidden(dark, [fallen(hero), ally])).toEqual([]);
    });

    it('an enemy given to a player keeps its place, and its fellows are known only while it stands', () => {
        const pawn = of(placed('pawn', { at: { x: 20, y: 20 } }), 'u2');

        expect(hidden(dark, [hero, pawn, foe], ['u1', 'u2'], true)).toEqual([]);
        expect(
            hidden(dark, [hero, fallen(pawn), foe], ['u1', 'u2'], true)
        ).toEqual(['foe']);
    });

    it('leaves visibility to an active map mode', () => {
        const maze = {
            ...dark,
            maze: { walls: [], exit: null, difficulty: 'easy' },
        } as never;

        expect(hidden(maze, [hero, foe])).toEqual([]);
    });

    it('hides nothing from the DM', () => {
        expect(lightHiddenIds(dark, [hero, foe], null, 5).size).toBe(0);
        expect(lightHiddenIds(dark, [foe], null, 5).size).toBe(0);
    });

    it('hides every enemy when nobody of the party stands on the map', () => {
        const lost = of(placed('lost', { side: ParticipantSide.ALLY }), 'u1');

        const near = of(
            placed('near', { at: { x: 1, y: 0 } }),
            CONTROLLED_BY_DM
        );

        for (const party of [[], [lost], [fallen(hero)]])
            expect(hidden(dark, [...party, near, foe])).toEqual([
                'near',
                'foe',
            ]);
    });

    it('without a creature of their own standing a player looks through the party', () => {
        const mate = of(
            placed('mate', { side: ParticipantSide.ALLY, at: { x: 4, y: 0 } }),
            'u2'
        );

        const wolf = of(
            placed('wolf', { side: ParticipantSide.ALLY, at: { x: 0, y: 1 } }),
            'u1'
        );

        expect(hidden(dark, [hero, mate, foe])).toEqual(['foe']);
        expect(hidden(dark, [fallen(hero), mate, foe])).toEqual([]);
        expect(hidden(dark, [fallen(hero), wolf, mate, foe])).toEqual(['foe']);
    });

    it('ignores participants without a position and a missing map', () => {
        expect(hidden(dark, [hero, placed('off')])).toEqual([]);
        expect(hidden(null, [hero, foe])).toEqual([]);
    });
});
