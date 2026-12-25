import { describe, expect, it } from 'vitest';

import { creature, DM, get, mutate, type State } from './helpers/secrets';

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
