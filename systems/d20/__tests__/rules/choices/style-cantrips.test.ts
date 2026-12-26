import { describe, expect, it } from 'vitest';

import { empty, refs as base, rogue, scores } from './fixtures';

import classes from '@/data/templates/srd-5.2/classes.json';
import uk from '@/data/templates/srd-5.2/i18n/uk.json';
import { broughtBy, walkOwners } from '@/systems/d20/rules/choices/engine';
import { pendingCount } from '@/systems/d20/rules/choices/pending';
import { planChoices } from '@/systems/d20/rules/choices/plan';
import { choiceSelections } from '@/systems/d20/rules/choices/selections/selections';
import { levelUpChoiceDefs } from '@/systems/d20/rules/choices/sources/class-choices';
import { heroChoiceOwners, prunePicks } from '@/systems/d20/rules/choices/walk';
import { wizardSteps } from '@/systems/d20/rules/choices/wizard';
import { boardDone, boardItems } from '@/systems/d20/rules/quiz/board';
import type { ChoicesState } from '@/systems/d20/types/choices';
import type { ClassFeature, GameClassData } from '@/systems/d20/types/classes';
import type { ChoicePick } from '@/types/characters/picks';

const STYLE = 'fighting-style-2';

const templateClass = (slug: string, id: string): GameClassData => ({
    ...rogue,
    id,
    name: id,
    features: classes.find((c) => c.slug === slug)!
        .features as unknown as ClassFeature[],
});

const paladin = templateClass('srd-2024_paladin', 'paladin');

const ranger = templateClass('srd-2024_ranger', 'ranger');

const cantrip = (id: string, list: string) => ({
    id,
    name: id,
    level: 0,
    lists: [list],
});

const spellsById = {
    ...base.spellsById,
    'sp-flame': cantrip('sp-flame', 'Cleric'),
    'sp-wisp': cantrip('sp-wisp', 'Druid'),
};

const refs = {
    ...base,
    race: null,
    classesById: { paladin, ranger },
    spellsById,
    feats: Object.values(base.featsById),
};

const hero = { level: 2, classMode: true, scores };

const withStyle = (
    pick: ChoicePick | undefined,
    classId = 'paladin'
): ChoicesState => ({
    ...empty,
    classes: [
        {
            classId,
            level: 2,
            ...(pick && { choices: { [STYLE]: [pick] } }),
        },
    ],
});

const blessed = (...ids: string[]): ChoicePick => ({
    id: 'blessed-warrior',
    picks: { cantrips: ids.map((id) => ({ id })) },
});

const druidic = (...ids: string[]): ChoicePick => ({
    id: 'druidic-warrior',
    picks: { cantrips: ids.map((id) => ({ id })) },
});

const plan = (
    after: ChoicesState,
    requireComplete = false,
    known: Parameters<typeof planChoices>[0]['refs'] = refs,
    before: ChoicesState = {
        ...empty,
        classes: after.classes.map(({ classId, level }) => ({
            classId,
            level,
        })),
    }
) =>
    planChoices({
        before,
        after,
        refs: known,
        classMode: true,
        isDM: false,
        level: 2,
        scores,
        skills: {},
        requireComplete,
    });

const codeOf = (r: ReturnType<typeof planChoices>) =>
    r.ok ? null : [r.code, r.issues[0].path];

const ukNameOf = (slug: 'cleric' | 'druid') =>
    uk[`classes/srd-2024_${slug}/name`].text;

const localized = {
    ...refs,
    spellsById: {
        'uk-flame': cantrip('uk-flame', ukNameOf('cleric')),
        'uk-light': cantrip('uk-light', ukNameOf('cleric')),
        'uk-wisp': cantrip('uk-wisp', ukNameOf('druid')),
        'uk-thorn': cantrip('uk-thorn', ukNameOf('druid')),
    },
};

describe('fighting styles that teach cantrips', () => {
    it('the class rows of a published template are enough: the level-up asks for two cantrips of the right list', () => {
        const asked = [
            [paladin, 'blessed-warrior'],
            [ranger, 'druidic-warrior'],
        ] as const;

        expect(
            asked.map(([cls, id]) => {
                const style = levelUpChoiceDefs(cls, null, 2).find(
                    (c) => c.id === STYLE
                )!;

                const [choice] = broughtBy(style, { id }, refs)!.choices;

                return [choice.kind, choice.count, choice.spells];
            })
        ).toEqual(
            ['Cleric', 'Druid'].map((list) => [
                'spell',
                2,
                {
                    lists: expect.arrayContaining([list]),
                    minLevel: 0,
                    maxLevel: 0,
                },
            ])
        );
    });

    it('a Ukrainian campaign names its spell lists in Ukrainian: the same cantrips fit', () => {
        const full = [
            withStyle(blessed('uk-flame', 'uk-light')),
            withStyle(druidic('uk-wisp', 'uk-thorn'), 'ranger'),
        ];

        expect(full.map((s) => codeOf(plan(s, false, localized)))).toEqual([
            null,
            null,
        ]);
        expect(
            codeOf(plan(withStyle(blessed('uk-wisp')), false, localized))?.[0]
        ).toBe('SPELL_NOT_IN_LIST');
    });

    it('the server takes only cantrips of that list, two at most', () => {
        expect(
            codeOf(plan(withStyle(blessed('sp-guidance', 'sp-flame'))))
        ).toBe(null);
        expect(
            codeOf(plan(withStyle(druidic('sp-guidance', 'sp-wisp'), 'ranger')))
        ).toBe(null);

        const at = `classes.paladin.${STYLE}.0.cantrips`;

        expect(codeOf(plan(withStyle(blessed('sp-wisp'))))).toEqual([
            'SPELL_NOT_IN_LIST',
            at,
        ]);
        expect(codeOf(plan(withStyle(blessed('sp-cure'))))).toEqual([
            'SPELL_NOT_IN_LIST',
            at,
        ]);
        expect(codeOf(plan(withStyle(blessed('nope'))))).toEqual([
            'CHOICE_UNKNOWN',
            at,
        ]);
        expect(
            codeOf(
                plan(withStyle(blessed('sp-flame', 'sp-guidance', 'sp-flame')))
            )
        ).toEqual(['CHOICE_COUNT', at]);
    });

    it('the picked cantrips are spells of the class', () => {
        const state = withStyle(blessed('sp-guidance', 'sp-flame'));

        const out = choiceSelections({
            ...state,
            race: null,
            classes: [{ ...state.classes[0], class: paladin, subclass: null }],
            featsById: refs.featsById,
            level: 2,
        });

        expect(out.spells.map((s) => [s.spellId, s.source])).toEqual(
            ['sp-guidance', 'sp-flame'].map((id) => [
                id,
                {
                    message: 'characterProfile.sheet.spellOrigin.class',
                    params: { name: 'paladin' },
                },
            ])
        );
        expect(out.options).toContainEqual(
            expect.objectContaining({ names: ['Blessed Warrior'] })
        );
    });

    it('a hero who took the style before is asked on the sheet', () => {
        const old = withStyle({ id: 'blessed-warrior' });

        const visits = walkOwners(heroChoiceOwners(old, refs, hero), refs);

        expect(
            pendingCount(
                visits.filter((v) => v.path.includes(STYLE)),
                refs
            )
        ).toBe(2);

        const steps = (s: ChoicesState) =>
            wizardSteps(s, refs, hero).map((x) => x.key);

        expect(steps(old)).toContain(`classes.paladin.${STYLE}`);
        expect(
            steps(withStyle(blessed('sp-guidance', 'sp-flame')))
        ).not.toContain(`classes.paladin.${STYLE}`);
    });

    it.each([
        ['blessed-warrior', 'paladin', blessed('uk-flame', 'uk-light')],
        ['druidic-warrior', 'ranger', druidic('uk-wisp', 'uk-thorn')],
    ])(
        'a stored %s of a Ukrainian campaign can close both choices',
        (id, classId, full) => {
            const stored = withStyle({ id }, classId);

            const done = withStyle(full, classId);

            const open = (s: ChoicesState) =>
                pendingCount(
                    walkOwners(
                        heroChoiceOwners(s, localized, hero),
                        localized
                    ).filter((v) => v.path.includes(STYLE)),
                    localized
                );

            expect([open(stored), open(done)]).toEqual([2, 0]);
            expect(codeOf(plan(done, false, localized, stored))).toBeNull();
        }
    );

    it('cleaning the picks keeps the cantrips and drops unknown ones', () => {
        const { state, dropped } = prunePicks(
            withStyle(blessed('sp-guidance', 'gone')),
            refs,
            { level: 2 }
        );

        expect(state.classes[0].choices).toEqual({
            [STYLE]: [blessed('sp-guidance')],
        });
        expect(dropped).toBe(1);
    });

    it('the quiz is not done with the style until both are picked', () => {
        const done = (state: ChoicesState) => {
            const items = boardItems(state, refs, hero, { origin: '' });

            return boardDone(
                items.combat.filter((i) => i.kind === 'style'),
                state,
                refs,
                hero
            );
        };

        expect(done(withStyle(blessed('sp-guidance')))).toBe(false);
        expect(done(withStyle(blessed('sp-guidance', 'sp-flame')))).toBe(true);
    });
});

it('a feat whose own choices are open keeps its step in the wizard', () => {
    const initiate = {
        ...base.featsById['f-mi'],
        type: 'fightingStyle' as const,
    };

    const own = { ...refs, featsById: { 'f-mi': initiate } };

    expect(
        wizardSteps(withStyle({ id: 'f-mi' }), own, hero).map((x) => x.key)
    ).toContain(`classes.paladin.${STYLE}`);
});
