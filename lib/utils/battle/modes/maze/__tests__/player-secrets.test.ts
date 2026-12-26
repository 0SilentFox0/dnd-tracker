import { describe, expect, it } from 'vitest';

import { mazeOf } from './fixtures';

import { ParticipantSide } from '@/lib/constants/battle';
import { modeMoveZone } from '@/lib/utils/battle/modes/engine';
import { deriveMazeView } from '@/lib/utils/battle/modes/maze';
import {
    creature,
    DM,
    get,
    mutate,
    type State,
} from '@/lib/utils/battle/pipeline/__tests__/helpers/secrets';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { BattleMapConfig, MazeConfig } from '@/types/battle/grid';

const ME = { userId: 'u-me' };

const MATE = { userId: 'u-mate' };

const asDm = { isDM: true, userId: DM };

const ahead = { x: 6, y: 2 };

const behind = { x: 0, y: 6 };

const mapOf = (over: Partial<MazeConfig>): BattleMapConfig => ({
    cols: 10,
    rows: 8,
    background: null,
    opacity: 1,
    maze: mazeOf(over),
});

const mira = creature('mira', 'u-me', 3);

const facingWest = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x: 1, y: 6 }, facing: 'w' },
});

const party = [mira];

describe('the exit and the teleports of a maze', () => {
    it.each([false, true])(
        'GET: an exit nobody sees is not told, dark: %s',
        (dark) => {
            const state: State = {
                map: mapOf({ exit: behind, dark }),
                ps: party,
            };

            const { map } = get(state, ME);

            expect(map?.maze).toMatchObject({
                exit: null,
                exitUnseen: true,
                dark,
            });
            expect(get(state, asDm).map).toEqual(state.map);
        }
    );

    it('GET: an exit in sight of anybody of the party is told to all of them', () => {
        const map = mapOf({ exit: behind });

        const tom = facingWest(creature('tom', 'u-mate', 1));

        for (const view of [ME, MATE])
            expect(get({ map, ps: [mira, tom] }, view).map?.maze).toMatchObject(
                {
                    exit: behind,
                    exitUnseen: false,
                }
            );
    });

    it('GET: a player whose hero is dead learns no more than the party', () => {
        const map = mapOf({ exit: behind, teleports: [[ahead, behind]] });

        const maze = get({ map, ps: party }, MATE).map?.maze;

        expect(maze).toMatchObject({ exit: null, runes: [ahead] });
    });

    it('GET: a teleport is a rune in sight, never a pair', () => {
        const state = {
            map: mapOf({ exit: ahead, teleports: [[ahead, behind]] }),
            ps: party,
        };

        const { map } = get(state, ME);

        expect(map?.maze).toMatchObject({ teleports: [], runes: [ahead] });
        expect(JSON.stringify(map?.maze)).not.toContain(JSON.stringify(behind));
        expect(get(state, asDm).map?.maze?.teleports).toEqual([
            [ahead, behind],
        ]);
    });

    const before = {
        map: mapOf({ exit: behind, teleports: [[ahead, behind]] }),
        ps: party,
    };

    it.each<[string, State, boolean]>([
        [
            'a hero turns to the exit',
            { ...before, ps: [facingWest(mira)] },
            true,
        ],
        [
            'a hero walks on',
            { ...before, ps: [creature('mira', 'u-me', 4)] },
            false,
        ],
        [
            'the DM moves the unseen exit',
            {
                ...before,
                map: mapOf({ ...before.map.maze, exit: { x: 0, y: 7 } }),
            },
            false,
        ],
        [
            'the DM takes the exit away',
            { ...before, map: mapOf({ ...before.map.maze, exit: null }) },
            false,
        ],
        [
            'the DM unlinks the teleport',
            { ...before, map: mapOf({ ...before.map.maze, teleports: [] }) },
            false,
        ],
        [
            'the maze is built anew',
            {
                ...before,
                map: mapOf({ ...before.map.maze, walls: ['1:1|2:1'] }),
            },
            false,
        ],
        [
            'the maze goes dark',
            { ...before, map: mapOf({ ...before.map.maze, dark: true }) },
            false,
        ],
    ])('delta and frame: %s', (_, after, found) => {
        const { frame, answer, merged, fresh, dm } = mutate(before, after);

        for (const sent of [frame, answer('u-me')]) {
            expect(merged(ME, sent)).toHaveProperty('map', fresh(ME).map);
            expect(JSON.stringify(sent).includes('"exit":{')).toBe(found);
            expect(JSON.stringify(sent)).not.toContain('teleports":[[');
        }

        expect(merged(asDm, dm)).toHaveProperty('map', after.map);
    });

    it('a step that shows nothing new says nothing of the maze', () => {
        const { frame } = mutate(before, {
            ...before,
            ps: [creature('mira', 'u-me', 4)],
        });

        expect(JSON.stringify(frame)).not.toMatch(/maze|exit|runes/);
    });

    it('a player walks the maze without knowing where the exit is', () => {
        const walk = (state: State, view: object) => {
            const { map, initiativeOrder } = get(state, view);

            return modeMoveZone(map, {
                seen: initiativeOrder,
                mover: initiativeOrder[0],
                view:
                    map &&
                    deriveMazeView({
                        map,
                        participants: initiativeOrder,
                        userId: 'u-me',
                        isDM: false,
                        cellFeet: 5,
                    }),
            });
        };

        expect(walk(before, ME)?.steps.size).toBeGreaterThan(1);
        expect(walk(before, ME)).toEqual(walk(before, asDm));
        expect(
            walk({ ...before, map: mapOf({ exit: null }) }, ME)?.steps.size
        ).toBe(0);
    });

    it('an enemy that sees the exit does not tell the party', () => {
        const orc = facingWest(
            creature('orc', DM, 1, { side: ParticipantSide.ENEMY })
        );

        expect(
            get({ ...before, ps: [mira, orc] }, ME).map?.maze?.exit
        ).toBeNull();
    });
});

describe('an ally of the DM the party does not see in a maze', () => {
    const petAt = (position: { x: number; y: number }) => {
        const p = creature('pet', DM, 0);

        return { ...p, battleData: { ...p.battleData, position } };
    };

    const hidden: State = { map: mapOf({}), ps: [mira, petAt(behind)] };

    const placeOf = (scene: unknown) =>
        (
            scene as { initiativeOrder: BattleParticipant[] }
        ).initiativeOrder.find((p) => p.basicInfo.id === 'pet')?.battleData
            .position;

    const cast = {
        id: 'e1',
        actionIndex: 1,
        round: 1,
        actorId: 'pet',
        actorName: 'pet',
        actorSide: 'ally',
        actionType: 'spell',
        targets: [],
        hpChanges: [],
        actionDetails: { aimCell: { x: 0, y: 5 } },
        resultText: '',
        timestamp: '2026-01-01',
    } as unknown as BattleAction;

    it('GET: the players get no cell, the DM does', () => {
        expect(placeOf(get(hidden, ME))).toBeUndefined();
        expect(placeOf(get(hidden, asDm))).toEqual(behind);
    });

    it('delta and frame: a step out of sight tells no cell', () => {
        const next = { x: 0, y: 5 };

        const { frame, answer, merged, fresh } = mutate(
            hidden,
            { ...hidden, ps: [mira, petAt(next)] },
            [{ ...cast, actionDetails: { aimCell: next } }]
        );

        for (const sent of [frame, answer('u-me')]) {
            expect(placeOf(merged(ME, sent))).toBeUndefined();
            expect(JSON.stringify(sent)).not.toContain(JSON.stringify(next));
            expect(JSON.stringify(sent)).not.toContain('aimCell');
        }

        expect(placeOf(fresh(ME))).toBeUndefined();
    });

    it('comes back into sight and is told, leaves it and is dropped', () => {
        const seen = { x: 5, y: 2 };

        const shown = { ...hidden, ps: [mira, petAt(seen)] };

        const comes = mutate(hidden, shown);

        const leaves = mutate(shown, hidden);

        expect(placeOf(comes.merged(ME, comes.frame))).toEqual(seen);
        expect(placeOf(leaves.merged(ME, leaves.frame))).toBeUndefined();
    });

    it('a player keeps the cell of a hero of another player and of the own summon', () => {
        const tom = facingWest(creature('tom', 'u-mate', 1));

        const summon = { ...creature('pet', 'u-me', 0) };

        expect(
            get({ map: mapOf({}), ps: [mira, tom] }, ME).initiativeOrder.map(
                (p) => !!p.battleData.position
            )
        ).toEqual([true, true]);
        expect(
            placeOf(get({ map: mapOf({}), ps: [mira, summon] }, ME))
        ).toBeDefined();
    });
});
