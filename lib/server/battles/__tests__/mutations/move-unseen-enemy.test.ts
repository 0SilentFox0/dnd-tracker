import { describe, expect, it } from 'vitest';

import { moveMutation } from '@/lib/server/battles/mutations/move/move-mutation';
import {
    answer,
    at,
    casterOf,
    contextOf,
    D20,
    foe,
    FOG,
    MAP,
    type Over,
    VEIL,
    withEffect,
} from '@/lib/server/battles/mutations/spell/__tests__/fog-fixtures';
import { partySightOf } from '@/lib/utils/battle/fog/party-sight';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const BEYOND_REACH = { x: 25, y: 2 };

const walker = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    combatStats: { ...p.combatStats, speed: 60 },
});

const hero = walker(at(casterOf(D20), 1));

const lurker = at(foe('lurker'), 6);

/** Behind the wall next to the hero: a turn in a maze is shorter than the sight */
const cornered = at(foe('lurker'), 1, 1);

const MAZE = mazeMap(
    { exit: { x: 0, y: 0 }, walls: ['1:1:s'] },
    MAP.cols,
    MAP.rows
);

const OPEN: Over = { fog: { ...FOG, mode: 'off' } };

const CASES: [string, BattleParticipant, Over][] = [
    ['the fog', lurker, {}],
    [
        'the dark',
        lurker,
        { ...OPEN, map: { ...MAP, ambientLight: 'darkness' } },
    ],
    ['a maze', cornered, { map: MAZE }],
    ['its invisibility', withEffect(lurker, VEIL), OPEN],
];

describe.each(CASES)(
    'a hero walks into an enemy hidden by %s',
    (_n, enemy, over) => {
        const ctx = contextOf(D20, [hero, enemy], over);

        const go = (to: { x: number; y: number }) =>
            answer(
                Promise.resolve().then(() =>
                    moveMutation(ctx, { participantId: 'hero', to })
                )
            );

        it('the players are not told where it is', () => {
            const { hiddenIds } = partySightOf(
                {
                    map: over.map ?? MAP,
                    fog: over.fog ?? FOG,
                    dmUserIds: null,
                    cellFeet: 5,
                },
                ctx.participants
            );

            expect([...hiddenIds]).toEqual(['lurker']);
        });

        it('is told no more than of a cell too far away, and stays where it was', async () => {
            const spot = enemy.battleData.position!;

            const refused = await go(spot);

            expect(refused).toMatchObject({ code: 'action_rejected' });
            expect(refused).toEqual(await go(BEYOND_REACH));
            expect(ctx.participants[0]).toBe(hero);
            expect(await go({ ...spot, x: spot.x + 1 })).toBe('accepted');
        });
    }
);

describe('a hero walks over difficult ground of a zone the player is not sent', () => {
    const map = {
        ...MAP,
        terrain: Object.fromEntries(
            Array.from({ length: MAP.rows }, (_, y) =>
                Array.from({ length: 12 }, (_, x) => [
                    `${x + 3}:${y}`,
                    { kind: 'hazard' as const, difficult: true as const },
                ])
            ).flat()
        ),
    };

    const ctx = contextOf(D20, [hero, lurker], { map });

    const { y } = hero.battleData.position!;

    const go = (x: number) =>
        answer(
            Promise.resolve().then(() =>
                moveMutation(ctx, { participantId: 'hero', to: { x, y } })
            )
        );

    it('pays the true cost, and a cell out of reach is refused like any other', async () => {
        expect(await go(5)).toBe('accepted');
        expect(await go(12)).toEqual(await go(25));
    });
});
