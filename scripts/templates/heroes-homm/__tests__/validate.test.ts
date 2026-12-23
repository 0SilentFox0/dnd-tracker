import { describe, expect, it } from 'vitest';

import { heroesContentIssues } from '../validate';

import type { PackKind } from '@/lib/utils/templates/manifest';
import {
    type Pack,
    type PackRow,
    readPack,
} from '@/scripts/templates/lib/pack';

const issuesAfter = (change: (pack: Pack) => void) => {
    const pack = structuredClone(readPack('heroes-homm'));

    change(pack);

    return heroesContentIssues(pack).map(({ message }) => message);
};

const rowOf = (pack: Pack, kind: PackKind, slug: string): PackRow => {
    const row = pack.rows[kind]?.find((r) => r.slug === slug);

    if (!row) throw new Error(`${kind} "${slug}"`);

    return row;
};

describe('heroesContentIssues', () => {
    it('finds nothing in the pack', () =>
        expect(issuesAfter(() => undefined)).toEqual([]));

    it.each(['spells', 'skills', 'artifacts', 'artifact-sets'] as const)(
        'flags an empty description in %s',
        (kind) => {
            const [message] = issuesAfter(({ rows }) => {
                (rows[kind] as PackRow[])[0].description = ' ';
            });

            expect(message).toMatch(`${kind} "`);
            expect(message).toContain('empty description');
        }
    );

    it('flags a short appearance text of a spell, a skill and a racial passive', () =>
        expect(
            issuesAfter((pack) => {
                rowOf(pack, 'spells', 'slow').appearanceDescription = 'Slow.';
                rowOf(pack, 'skills', 'reward').appearanceDescription = 'Gold.';
                rowOf(pack, 'races', 'elves').passiveAbility = {
                    name: 'Eye',
                    description: 'Sees.',
                    appearanceDescription: 'Green.',
                };
            })
        ).toEqual([
            'spells "slow": appearanceDescription is shorter than 80 characters',
            'skills "reward": appearanceDescription is shorter than 80 characters',
            'races "elves": passiveAbility.appearanceDescription is shorter than 80 characters',
        ]));

    it('flags a race without a trait, without branches or with a repeated one', () =>
        expect(
            issuesAfter((pack) => {
                const elves = rowOf(pack, 'races', 'elves');

                elves.abilities = (elves.abilities as unknown[]).slice(0, 1);
                rowOf(pack, 'races', 'humans').availableSkills = [];
                rowOf(pack, 'races', 'mages').availableSkills = [
                    'Light',
                    'Light',
                ];
            }).sort()
        ).toEqual([
            'races "elves": no racial trait in abilities',
            'races "humans": empty availableSkills',
            'races "mages": branch "Light" repeats',
        ]));

    it('flags a unit without attacks, with a repeated ability id or a volley without falloff', () =>
        expect(
            issuesAfter((pack) => {
                const griffin = rowOf(pack, 'units', 'humans-griffin');

                const [first] = griffin.abilities as unknown[];

                griffin.abilities = [first, first];
                rowOf(pack, 'units', 'humans-peasant').attacks = [];
                rowOf(pack, 'units', 'humans-archer').attacks = [
                    { name: 'Volley', maxTargets: 2 },
                ];
            }).sort()
        ).toEqual([
            'units "humans-archer": a multi-target attack needs the multiTargetFalloff flag',
            'units "humans-griffin": ability id "unit-unlimited-retaliation" repeats',
            'units "humans-peasant": no attacks',
        ]));

    it('flags a tier outside 1-7 and an incomplete tier of a race', () =>
        expect(
            issuesAfter((pack) => {
                rowOf(pack, 'units', 'humans-angel').level = 8;
            })
        ).toEqual([
            'units "humans-angel": tier 8 is outside 1-7',
            'races "humans": tier 7 has 2 units, not 3',
        ]));

    it('flags a set with two artifacts and a set with a repeated slot', () => {
        const messages = issuesAfter(({ rows }) => {
            const pieces = (rows.artifacts as PackRow[]).filter(
                ({ setId }) => setId === 'Regalia of Dawn'
            );

            pieces[1].slot = pieces[0].slot;
            for (const piece of pieces.slice(2)) delete piece.setId;
        });

        expect(messages).toEqual([
            'artifact-sets "set-dawn-regalia": 2 artifacts, fewer than 3',
            expect.stringMatching(/"set-dawn-regalia": slot ".+" repeats/),
        ]);
    });
});
