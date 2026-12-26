// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    empty,
    featsById,
    refs,
    rogue,
    scores,
    sorcerer,
    spells,
} from '@/systems/d20/__tests__/rules/choices/fixtures';
import type { ChoiceRefsView } from '@/systems/d20/hooks/hero';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';
import type { ChoicesState } from '@/systems/d20/types/choices';
import type { GameClassData } from '@/systems/d20/types/classes';
import { ChoicesEditor } from '@/systems/d20/ui/hero/choices/character/ChoicesEditor';

const view = { ...refs, ready: true, feats: Object.values(featsById), spells };

const kitClass: GameClassData = {
    ...sorcerer,
    id: 'cls-kit',
    features: [
        {
            level: 1,
            abilities: [],
            choices: [
                {
                    id: 'starting-equipment',
                    label: 'Starting Equipment',
                    level: 1,
                    count: 1,
                    kind: 'option',
                    atCreation: true,
                    options: [
                        {
                            id: 'a',
                            name: 'Package A',
                            abilities: [],
                            kit: { items: [], gp: 5 },
                        },
                    ],
                },
            ],
        },
    ],
};

const sage: BackgroundData = {
    id: 'sage',
    name: 'Sage',
    icon: null,
    description: 'A scholar',
    originFeatId: 'f-mi',
    equipmentText: 'A book',
    skillProficiencies: ['arcana', 'history'],
    toolProficiencies: ['Ink', 'Quill'],
    choices: [{ id: 'lore', label: 'Lore', level: 1, count: 1, kind: 'skill' }],
};

const kitView = {
    ...view,
    classesById: { ...view.classesById, [kitClass.id]: kitClass },
};

function Harness({
    initial,
    classMode,
    level = 1,
    refs: harnessRefs = view,
    only,
}: {
    initial: ChoicesState;
    classMode: boolean;
    level?: number;
    refs?: ChoiceRefsView;
    only?: { classId: string; level: number; multiclass?: boolean };
}) {
    const [data, set] = useState<ChoicesState>(initial);

    return (
        <>
            <ChoicesEditor
                state={{ data, set }}
                refs={harnessRefs}
                hero={{ level, scores, skills: {}, classMode }}
                check={{
                    issues: [
                        {
                            path: 'raceChoices.keen-senses',
                            code: 'SKILL_NOT_ALLOWED',
                            message: API_ERRORS.SKILL_NOT_ALLOWED,
                        },
                    ],
                }}
                only={only}
            />
            <output data-testid="json">{JSON.stringify(data)}</output>
        </>
    );
}

const json = () =>
    JSON.parse(screen.getByTestId('json').textContent ?? '{}') as ChoicesState;

describe('ChoicesEditor', () => {
    afterEach(cleanup);

    it('race section without class mode; server issue under its choice', () => {
        render(<Harness initial={empty} classMode={false} />);

        expect(
            screen.getByRole('heading', {
                name: 'choices.editor.race {"name":"Elf"}',
            })
        ).toBeTruthy();
        expect(
            screen.queryByRole('heading', { name: 'choices.editor.originFeat' })
        ).toBeNull();
        fireEvent.click(screen.getByRole('checkbox', { name: /Wood Elf/ }));

        expect(json().raceChoices).toEqual({
            'elven-lineage': [{ id: 'wood-elf' }],
        });
        expect(screen.getByText(API_ERRORS.SKILL_NOT_ALLOWED)).toBeTruthy();
    });

    it('class mode: origin feat and class sections', () => {
        render(
            <Harness
                initial={{
                    ...empty,
                    classes: [{ classId: sorcerer.id, level: 1 }],
                }}
                classMode
            />
        );

        fireEvent.click(screen.getByRole('radio', { name: /Alert/ }));

        expect(json().feats).toEqual([{ id: 'f-alert', source: 'origin' }]);
        expect(
            screen.getByRole('heading', { name: 'Sorcerer 1' })
        ).toBeTruthy();
    });

    it('never offers the starting equipment: it is granted at creation', () => {
        render(
            <Harness
                initial={{
                    ...empty,
                    classes: [{ classId: kitClass.id, level: 1 }],
                }}
                classMode
                refs={kitView}
            />
        );

        expect(screen.queryByText('Starting Equipment')).toBeNull();
    });

    it('a background replaces a free origin feat and brings its own', () => {
        render(
            <Harness
                initial={{
                    ...empty,
                    backgroundId: 'sage',
                    feats: [
                        { id: 'f-asi', source: 'dm' },
                        { id: 'f-alert', source: 'origin' },
                    ],
                }}
                classMode
                refs={{ ...view, backgroundsById: { sage } }}
            />
        );

        const section = screen
            .getByRole('heading', { name: 'choices.editor.background' })
            .closest('section');

        expect(section?.textContent).toContain(
            'A scholargameTerms.dndSkills.arcana, gameTerms.dndSkills.historyInk, QuillA bookchoices.editor.originFirst'
        );
        expect(
            screen.getByText(
                'choices.editor.backgroundFeat {"name":"Magic Initiate"}'
            )
        ).toBeTruthy();
        expect(screen.getByText('Cantrips')).toBeTruthy();
        expect(
            screen.queryByRole('heading', { name: 'choices.editor.originFeat' })
        ).toBeNull();

        fireEvent.click(
            screen.getByRole('button', { name: 'choices.editor.replaceOrigin' })
        );

        expect(json().feats).toEqual([{ id: 'f-asi', source: 'dm' }]);
        expect(screen.queryByRole('alert')).not.toHaveTextContent(
            'choices.editor.originFirst'
        );
    });

    it('an origin feat is swapped without touching the others', () => {
        render(
            <Harness
                initial={{
                    ...empty,
                    feats: [
                        { id: 'f-alert', source: 'origin' },
                        { id: 'f-asi', source: 'dm' },
                    ],
                }}
                classMode
            />
        );

        fireEvent.click(screen.getByRole('radio', { name: /Magic Initiate/ }));

        expect(json().feats).toEqual([
            { id: 'f-asi', source: 'dm' },
            { id: 'f-mi', source: 'origin' },
        ]);
    });

    it('a level-up shows one class: picks of the new level and growing ones', () => {
        render(
            <Harness
                initial={{
                    ...empty,
                    classes: [
                        { classId: rogue.id, level: 1 },
                        { classId: sorcerer.id, level: 4 },
                    ],
                }}
                classMode
                level={5}
                only={{ classId: sorcerer.id, level: 4, multiclass: true }}
            />
        );

        expect(
            screen.getAllByRole('heading').map((h) => h.textContent)
        ).toEqual(['Sorcerer 4']);
        expect(screen.getByText('Cantrips')).toBeTruthy();
        expect(screen.getByText('Metamagic')).toBeTruthy();
        expect(
            screen.getAllByText('Ability Score Improvement').length
        ).toBeGreaterThan(0);
        expect(screen.queryByText('Prepared Spells')).toBeNull();

        fireEvent.click(screen.getByRole('checkbox', { name: /Quickened/ }));

        expect(json().classes).toEqual([
            { classId: rogue.id, level: 1 },
            {
                classId: sorcerer.id,
                level: 4,
                choices: { metamagic: [{ id: 'quickened' }] },
            },
        ]);
    });
});
