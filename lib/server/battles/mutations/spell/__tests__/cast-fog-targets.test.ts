import { describe, expect, it } from 'vitest';

import {
    answer,
    area,
    at,
    cast,
    casterOf,
    D20,
    fallen,
    far,
    foe,
    FOG,
    further,
    hurt,
    MAP,
    near,
    type Over,
    row,
    UNKNOWN,
    UNLIT,
    VEIL,
    withEffect,
} from './fog-fixtures';

import { participant } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { fogSightOfPlayers } from '@/lib/utils/battle/fog/participant-visibility';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

describe.each([
    ['d20', D20],
    ['wfrp', WFRP_RULES],
])('%s: a spell aimed by id at an enemy in the fog', (_name, rules) => {
    const hero = at(casterOf(rules), 1);

    const party = [hero, near, far, further];

    it('the fixture hides exactly the far enemies from the players', () => {
        expect([
            ...fogSightOfPlayers({ map: MAP, fog: FOG }, party).hiddenIds,
        ]).toEqual(['far', 'further']);
    });

    it.each([
        ['one target', row(), ['far']],
        ['one hidden among several', area(), ['near', 'far']],
        ['several shots', area({ projectiles: true }), ['near', 'far', 'far']],
        [
            'the first target of a chain',
            area({ chain: true, maxTargets: 2 }),
            ['far'],
        ],
        [
            'out of range as well',
            row({ targeting: { kind: 'enemy', range: 20 } }),
            ['far'],
        ],
    ])('%s: the answer for an unknown target', async (_n, spell, targetIds) => {
        const ghosts = targetIds.map((id) => (id === 'near' ? id : 'ghost'));

        expect(await answer(cast(rules, spell, party, { targetIds }))).toEqual(
            UNKNOWN
        );
        expect(
            await answer(cast(rules, spell, party, { targetIds: ghosts }))
        ).toEqual(UNKNOWN);
    });

    it('a preview gives nothing away either', async () => {
        expect(
            await answer(
                cast(rules, row(), party, { targetIds: ['far'], preview: true })
            )
        ).toEqual(UNKNOWN);
    });

    it.each([
        ['one', row()],
        ['an area', area()],
    ])(
        'a preview never tries for free where an invisible enemy is: %s',
        async (_n, spell) => {
            const veiled = withEffect(near, VEIL);

            const run = (over: Record<string, unknown>) =>
                answer(
                    cast(
                        rules,
                        spell,
                        [hero, veiled],
                        { targetIds: ['near'], ...over },
                        { fog: { ...FOG, mode: 'off' } }
                    )
                );

            expect(await run({ preview: true })).toEqual(UNKNOWN);
            expect(await run({})).toBe('accepted');
        }
    );

    it.each(UNLIT)('an enemy in %s gets the same answer', async (_n, over) => {
        for (const spell of [row(), area()])
            expect(
                await answer(
                    cast(
                        rules,
                        spell,
                        [hero, near, far],
                        { targetIds: ['far'] },
                        over
                    )
                )
            ).toEqual(UNKNOWN);
    });

    it('an invisible enemy out of range is refused without a word of the distance', async () => {
        const short = { kind: 'enemy', range: 20 };

        const party = [hero, near, withEffect(far, VEIL)];

        const open: Over = { fog: { ...FOG, mode: 'off' } };

        const sent = (targeting: object, targetIds: string[]) =>
            answer(cast(rules, row({ targeting }), party, { targetIds }, open));

        expect(await sent(short, ['far'])).toEqual(UNKNOWN);
        expect(
            await sent(
                { kind: 'area', side: 'enemy', maxTargets: 3, range: 20 },
                ['near', 'far']
            )
        ).toEqual(UNKNOWN);
        expect(await sent({ kind: 'enemy' }, ['far'])).toBe('accepted');
    });

    describe('a preview of an area over seen and hidden enemies', () => {
        const spell = row({
            targeting: {
                kind: 'template',
                shape: 'circle',
                size: 100,
                side: 'enemy',
                maxTargets: 5,
                range: 150,
            },
        });

        const preview = (over?: Over) =>
            cast(
                rules,
                spell,
                party,
                { targetCell: { x: 12, y: 2 }, preview: true },
                over
            );

        it('names only the seen ones to a player and changes nobody', async () => {
            const out = await preview();

            const shown = JSON.stringify(out.response);

            expect(shown).toContain('near');
            expect(shown).not.toMatch(/far|further/);
            expect(out.participants).toEqual(party);
        });

        it('names everyone to the DM', async () => {
            const out = await preview({ isDM: true, userId: 'dm' });

            expect(JSON.stringify(out.response)).toMatch(/further/);
        });
    });

    it('a visible enemy is hit', async () => {
        const out = await cast(rules, row(), party, { targetIds: ['near'] });

        expect(hurt(out)).toEqual(['near']);
    });

    it('the DM is not refused', async () => {
        const out = await cast(
            rules,
            row(),
            party,
            { targetIds: ['far'] },
            { isDM: true, userId: 'dm' }
        );

        expect(hurt(out)).toEqual(['far']);
    });

    it.each([
        ['another player', 'user-2'],
        ['the DM on the side of the players', 'dm'],
    ])(
        'an enemy seen only by a hero of %s is hit',
        async (_n, controlledBy) => {
            const scout = at(participant('scout', { controlledBy }), 19);

            const out = await cast(rules, row(), [...party, scout], {
                targetIds: ['far'],
            });

            expect(hurt(out)).toEqual(['far']);
        }
    );

    it.each<[string, Over]>([
        ['without a map', { map: null }],
        ['with the fog off', { fog: { ...FOG, mode: 'off' } }],
        [
            'on a cell the DM revealed',
            { fog: { ...FOG, mode: 'reveal', revealed: [[2, 18, 24]] } },
        ],
    ])('%s nothing changes', async (_n, over) => {
        const out = await cast(
            rules,
            row(),
            party,
            { targetIds: ['far'] },
            over
        );

        expect(hurt(out)).toEqual(['far']);
    });

    it('an ally out of sight and the caster stay targets', async () => {
        const heal = row({
            targeting: { kind: 'ally' },
            spellEffects: [{ kind: 'heal', amount: { spellRoll: 100 } }],
        });

        const ally = at(participant('ally', { controlledBy: 'dm' }), 28);

        for (const id of ['ally', 'hero'])
            expect(
                await answer(
                    cast(rules, heal, [...party, ally], { targetIds: [id] })
                )
            ).toBe('accepted');
    });

    it('a template hits everybody inside, also when the ids come with it', async () => {
        const blast = row({
            targeting: {
                kind: 'template',
                shape: 'circle',
                size: 15,
                side: 'all',
                maxTargets: 10,
            },
        });

        for (const targetIds of [[], ['far', 'further']])
            expect(
                hurt(
                    await cast(rules, blast, party, {
                        targetIds,
                        targetCell: { x: 21, y: 2 },
                    })
                ).sort()
            ).toEqual(['far', 'further']);
    });

    it('a spell for all enemies ignores the sent ids', async () => {
        const out = await cast(
            rules,
            row({ targeting: { kind: 'allEnemies' } }),
            party,
            { targetIds: ['far'] }
        );

        expect(hurt(out)).toEqual(['near', 'far', 'further']);
    });

    it('a chain started at a visible enemy still jumps into the fog', async () => {
        const next = at(foe('next'), 5);

        const chain = area({ chain: true, maxTargets: 2 });

        expect(
            fogSightOfPlayers({ map: MAP, fog: FOG }, [
                hero,
                near,
                next,
            ]).hiddenIds.has('next')
        ).toBe(true);
        expect(
            hurt(
                await cast(rules, chain, [hero, near, next], {
                    targetIds: ['near'],
                })
            )
        ).toEqual(['near', 'next']);
    });

    it('a body in sight is a target, a body in the fog is not', async () => {
        const raise = row({
            targeting: { kind: 'enemy', filter: { downed: true } },
        });

        const bodies = [hero, fallen(near), fallen(far)];

        expect(
            await answer(cast(rules, raise, bodies, { targetIds: ['near'] }))
        ).toBe('accepted');
        expect(
            await answer(cast(rules, raise, bodies, { targetIds: ['far'] }))
        ).toEqual(UNKNOWN);
    });
});
