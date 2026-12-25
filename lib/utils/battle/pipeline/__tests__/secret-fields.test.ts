import { describe, expect, it } from 'vitest';

import { creature, DM, get, mutate, type State } from './helpers/secrets';

import { ParticipantSide } from '@/lib/constants/battle';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, DoorState } from '@/types/battle-grid';

const ME = { userId: 'u-me' };

const EDGE = '3:2|4:2';

const FAR = '5:2|6:2';

const hero = creature('mira', 'u-me', 1);

const mapWith = (
    doors: Record<string, DoorState>,
    extra: Partial<BattleMapConfig> = {}
): BattleMapConfig => ({
    cols: 20,
    rows: 6,
    background: null,
    opacity: 1,
    walls: [],
    doors,
    ...extra,
});

const shut = { open: false };

const barred = { open: false, locked: true };

const doorState = (
    base: Record<string, DoorState>,
    overlay: Record<string, DoorState> = {}
): State => ({
    map: mapWith(base),
    ps: [hero],
    mapState: { removedEdges: [], doors: overlay },
});

describe('the lock of a door', () => {
    it.each([
        ['on the map', doorState({ [EDGE]: barred, [FAR]: shut })],
        ['set in play', doorState({ [EDGE]: shut, [FAR]: shut }, { [EDGE]: barred })],
    ])('GET: a player sees a closed door, the DM a locked one: %s', (_, state) => {
        const mine = get(state, ME);

        expect(JSON.stringify(mine)).not.toContain('locked');
        expect(mine.map?.doors).toEqual({ [EDGE]: shut, [FAR]: shut });
        expect(mine.mapState?.doors).toEqual({});
        expect(JSON.stringify(get(state, { isDM: true, userId: DM }))).toContain(
            'locked'
        );
    });

    it.each<[string, State, State, boolean]>([
        ['locks', doorState({ [EDGE]: shut }), doorState({ [EDGE]: shut }, { [EDGE]: barred }), false],
        ['unlocks', doorState({ [EDGE]: barred }), doorState({ [EDGE]: barred }, { [EDGE]: shut }), false],
        ['opens a locked', doorState({ [EDGE]: barred }), doorState({ [EDGE]: barred }, { [EDGE]: { open: true } }), true],
        ['shuts and locks', doorState({ [EDGE]: shut }, { [EDGE]: { open: true } }), doorState({ [EDGE]: shut }, { [EDGE]: barred }), true],
    ])('the DM %s a door: the players hear of it only when it moves', (_, before, after, heard) => {
        const { frame, answer, merged, fresh, dm } = mutate(before, after);

        for (const sent of [frame, answer('u-me')]) {
            expect(JSON.stringify(sent)).not.toContain('locked');
            expect(JSON.stringify(sent).includes(EDGE)).toBe(heard);
            expect(merged(ME, sent)).toHaveProperty(
                'mapState',
                fresh(ME).mapState
            );
        }

        expect(merged({ isDM: true, userId: DM }, dm)).toHaveProperty(
            'mapState',
            after.mapState
        );
    });
});

const ogre = (over: Partial<BattleParticipant['basicInfo']> = {}) => {
    const p = creature('ogre', DM, 3, {
        side: ParticipantSide.ENEMY,
        xp: 450,
        ...over,
    });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            attacks: [
                {
                    name: 'Club',
                    type: 'melee',
                    attackBonus: 6,
                    damageDice: '2d8+4',
                    extraDamage: { dice: '3d6', type: 'fire' },
                } as never,
            ],
        },
    };
};

describe('what an enemy is worth and how hard it hits', () => {
    const map = mapWith({});

    const state = { map, ps: [hero, ogre()] };

    it('GET: neither the experience nor any damage of an attack', () => {
        const [, foe] = get(state, ME).initiativeOrder;

        expect(foe.basicInfo).not.toHaveProperty('xp');
        expect(foe.battleData.attacks[0]).toMatchObject({
            name: 'Club',
            damageDice: '',
            attackBonus: 0,
        });
        expect(JSON.stringify(foe)).not.toMatch(/3d6|450/);

        const [, whole] = get(state, { isDM: true, userId: DM }).initiativeOrder;

        expect(JSON.stringify(whole)).toMatch(/450.*3d6/);
    });

    it('GET: the controller of the creature keeps both', () => {
        const mine = { map, ps: [hero, ogre({ controlledBy: 'u-me' })] };

        expect(JSON.stringify(get(mine, ME).initiativeOrder[1])).toMatch(
            /450.*3d6/
        );
    });

    it('delta and frame: an enemy that comes or changes brings neither', () => {
        const came = mutate({ map, ps: [hero] }, state);

        const changed = mutate(state, {
            map,
            ps: [hero, { ...ogre({ xp: 700 }) }],
        });

        for (const { frame, answer } of [came, changed])
            expect(JSON.stringify([frame, answer('u-me')])).not.toMatch(
                /3d6|"xp"/
            );

        expect(JSON.stringify(came.dm)).toMatch(/450.*3d6/);
    });
});
