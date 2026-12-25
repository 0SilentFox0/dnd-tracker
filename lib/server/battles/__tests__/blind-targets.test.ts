import { describe, expect, it } from 'vitest';

import { get } from './support/unseen-world';

import '@/lib/test/install-systems';
import {
    answer,
    area,
    at,
    cast,
    casterOf,
    D20,
    far,
    FOG,
    hurt,
    MAP,
    near,
    type Over,
    row,
    UNKNOWN,
    UNLIT,
    VEIL,
    withEffect,
} from '@/lib/server/battles/mutations/spell/__tests__/fog-fixtures';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import { unseenPlaceReason } from '@/lib/utils/battle/validation/unseen-place';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleParticipant } from '@/types/battle';

const OFF = { ...FOG, mode: 'off' as const };

const LAMP = {
    x: 20,
    y: 2,
    radius: 2,
    color: '#ffffff',
    intensity: 1,
    flicker: 0,
};

const PLACES: [string, Over][] = [
    ['on a bright map', { fog: OFF }],
    [
        'under a lamp on a dark map',
        {
            fog: OFF,
            map: { ...MAP, ambientLight: 'darkness', lights: [LAMP] },
        },
    ],
    ['in the fog', {}],
    ...UNLIT.map(([name, over]): [string, Over] => [`in ${name}`, over]),
];

const veiled = withEffect(far, VEIL);

const revealed: BattleParticipant = {
    ...veiled,
    battleData: {
        ...veiled.battleData,
        activeEffects: [
            ...veiled.battleData.activeEffects,
            makeEffect('seen', {
                abilityEffects: [{ kind: 'flag', flag: 'revealed' } as never],
            }),
        ],
    },
};

const FOES: [string, BattleParticipant][] = [
    ['an enemy', far],
    ['an invisible enemy', veiled],
    ['an invisible enemy a spell has revealed', revealed],
];

const CASES = FOES.flatMap(([who, foe]) =>
    PLACES.map(([where, over]) => ({ name: `${who} ${where}`, foe, over }))
);

const offered = (
    hero: BattleParticipant,
    foe: BattleParticipant,
    { map = MAP, fog = FOG }: Over
) => {
    const scene = get(
        { map, fog, ps: [hero, near, foe] },
        { userId: 'user-1' }
    );

    const [actor, , target] = scene.initiativeOrder;

    return !unseenPlaceReason(
        {
            map: scene.map,
            mapState: scene.mapState,
            participants: scene.initiativeOrder,
            isDM: false,
        },
        actor,
        target
    );
};

describe.each([
    ['d20', D20],
    ['wfrp', WFRP_RULES],
])('%s: the list and the server agree whom a player may aim at', (_n, rules) => {
    const hero = at(casterOf(rules), 1);

    it.each(CASES)('$name', async ({ foe, over }) => {
        for (const spell of [row(), area()])
            expect(
                await answer(
                    cast(
                        rules,
                        spell,
                        [hero, near, foe],
                        { targetIds: ['far'] },
                        over
                    )
                )
            ).toEqual(offered(hero, foe, over) ? 'accepted' : UNKNOWN);
    });

    it.each(PLACES)(
        'an invisible enemy %s is offered and struck',
        async (_where, over) => {
            expect(offered(hero, veiled, over)).toBe(true);

            const out = await cast(
                rules,
                row(),
                [hero, near, veiled],
                { targetIds: ['far'] },
                over
            );

            expect(hurt(out)).toEqual(['far']);
        }
    );

    it.each(PLACES)(
        'a free preview tells nothing of an invisible enemy %s',
        async (_where, over) => {
            expect(
                await answer(
                    cast(
                        rules,
                        row(),
                        [hero, near, veiled],
                        { targetIds: ['far'], preview: true },
                        over
                    )
                )
            ).toEqual(UNKNOWN);
        }
    );

    it('a wall of a maze stops the spell, and the answer is the one of an unknown id', async () => {
        const walls = Array.from({ length: MAP.rows }, (_v, y) => `10:${y}:e`);

        expect(
            await answer(
                cast(
                    rules,
                    area(),
                    [hero, near, veiled],
                    { targetIds: ['far'] },
                    {
                        map: mazeMap(
                            { exit: { x: 0, y: 0 }, walls },
                            MAP.cols,
                            MAP.rows
                        ),
                    }
                )
            )
        ).toEqual(UNKNOWN);
    });

    it('an enemy of the DM still wants light to strike an invisible hero', async () => {
        const mage = at(
            {
                ...casterOf(rules),
                basicInfo: {
                    ...casterOf(rules).basicInfo,
                    side: near.basicInfo.side,
                    controlledBy: 'dm',
                },
            },
            1
        );

        const target = withEffect(
            at({ ...far, basicInfo: { ...far.basicInfo, side: hero.basicInfo.side } }, 20),
            VEIL
        );

        const [, dark] = UNLIT[0];

        expect(
            await answer(
                cast(
                    rules,
                    row(),
                    [mage, target],
                    { targetIds: ['far'] },
                    { ...dark, isDM: true, userId: 'dm' }
                )
            )
        ).not.toBe('accepted');
    });
});
