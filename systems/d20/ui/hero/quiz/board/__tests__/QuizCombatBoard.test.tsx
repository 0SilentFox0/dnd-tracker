// @vitest-environment happy-dom
import { useState } from 'react';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuizCombatBoard } from '../QuizCombatBoard';

import {
    empty,
    featsById,
    refs,
    rogue,
    scores,
} from '@/systems/d20/__tests__/rules/choices/fixtures';
import { useQuizBoard } from '@/systems/d20/hooks/hero';
import type { ChoicesState } from '@/systems/d20/types/choices';
import type { Choice, FeatData } from '@/systems/d20/types/choices';
import type { Picks } from '@/types/characters/picks';

vi.mock('@/lib/hooks/artifacts', () => ({
    useArtifactRefs: () => ({
        data: [
            { slug: 'srd_dagger', name: 'Dagger', icon: '/dagger.webp' },
            { slug: 'srd_club', name: 'Club', icon: null },
        ],
    }),
}));

afterEach(cleanup);

const style = (id: string): Choice => ({
    id,
    label: id,
    level: 1,
    count: 1,
    kind: 'feat',
    featTypes: ['fightingStyle'],
});

const feat = (id: string): FeatData => ({
    ...featsById['f-alert'],
    id,
    name: id,
    type: 'fightingStyle',
    repeatable: false,
    choices: [],
});

const styles = { archery: feat('archery'), defense: feat('defense') };

const view = {
    ...refs,
    ready: true,
    race: null,
    classesById: {
        fighter: {
            ...rogue,
            id: 'fighter',
            subclasses: [],
            features: [
                {
                    ...rogue.features[0],
                    choices: [style('style-1'), style('style-7')],
                },
            ],
        },
    },
    featsById: styles,
    feats: Object.values(styles),
    spells: [],
};

const state: ChoicesState = {
    ...empty,
    classes: [
        {
            classId: 'fighter',
            level: 1,
            choices: { 'style-1': [{ id: 'archery' }] },
        },
    ],
};

function Harness() {
    const board = useQuizBoard({
        refs: view,
        state: { data: state, set: vi.fn() },
        hero: { level: 1, scores, skills: {}, classMode: true },
        issues: [
            {
                path: 'classes.fighter.style-7',
                code: 'FEAT_NOT_REPEATABLE',
                message: 'refused',
            },
        ],
    });

    return <QuizCombatBoard campaignId="c1" board={board} />;
}

describe('QuizCombatBoard', () => {
    it('does not offer a style taken in another row and marks the refused one', () => {
        render(<Harness />);

        const [first, second] = screen.getAllByRole('radio', {
            name: /archery/,
        });

        expect(first).toBeEnabled();
        expect(second).toBeDisabled();
        expect(screen.getByRole('alert')).toHaveTextContent('refused');
    });

    const weapon = (id: string, name: string) => ({
        id,
        name,
        description: `${name} notes`,
        abilities: [],
    });

    const armed: Choice[] = [
        {
            id: 'weapon-mastery',
            label: 'Mastery',
            level: 1,
            count: 2,
            kind: 'option',
            options: [
                weapon('club', 'Club'),
                weapon('dagger', 'Dagger'),
                weapon('whip', 'Whip'),
            ],
        },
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
                    kit: {
                        items: [{ artifact: 'srd_dagger', quantity: 2 }],
                        gp: 5,
                    },
                },
                {
                    id: 'b',
                    name: 'Package B',
                    abilities: [],
                    kit: { items: [], gp: 55 },
                },
            ],
        },
        style('style-1'),
    ];

    const duelist: FeatData = {
        ...feat('duelist'),
        icon: '/duelist.webp',
        description: 'One blade',
        choices: [
            {
                id: 'stance',
                label: 'Stance',
                level: 1,
                count: 1,
                kind: 'option',
                options: [weapon('high', 'High'), weapon('low', 'Low')],
            },
        ],
    };

    const armedView = {
        ...view,
        classesById: {
            fighter: {
                ...view.classesById.fighter,
                features: [{ ...rogue.features[0], choices: armed }],
            },
        },
        featsById: { ...styles, duelist },
        feats: [...Object.values(styles), duelist],
    };

    function Armed() {
        const [data, set] = useState<ChoicesState>({
            ...empty,
            classes: [{ classId: 'fighter', level: 1 }],
        });

        const board = useQuizBoard({
            refs: armedView,
            state: { data, set },
            hero: { level: 1, scores, skills: {}, classMode: true },
        });

        return (
            <>
                <QuizCombatBoard campaignId="c1" board={board} />
                <output data-testid="picks">
                    {JSON.stringify(data.classes[0].choices ?? {})}
                </output>
            </>
        );
    }

    const picks = () =>
        JSON.parse(screen.getByTestId('picks').textContent ?? '{}') as Picks;

    const panel = () => {
        const aside = document.querySelector<HTMLElement>('.quiz-panel');

        if (!aside) throw new Error('no panel');

        return within(aside);
    };

    const panelTitle = () => panel().getByRole('heading').textContent;

    it('opens on the kit, shows the package under the pointer and drops the picked one', () => {
        render(<Armed />);

        expect(
            screen
                .getAllByRole('heading', { level: 3 })
                .map((h) => h.textContent)
        ).toEqual(['Starting Equipment', 'style-1', 'Mastery']);
        expect(panelTitle()).toBe('Starting Equipment');
        expect(
            panel().getByText('characterQuiz.board.kitHint')
        ).toBeInTheDocument();

        const a = screen.getByRole('radio', { name: 'Package A' });

        fireEvent.mouseEnter(a);
        expect(panelTitle()).toBe('Package A');
        expect(panel().getByText('×2')).toBeInTheDocument();
        fireEvent.mouseLeave(a.closest('.quiz-tiles') as Element);
        expect(panelTitle()).toBe('Starting Equipment');

        fireEvent.click(screen.getByRole('radio', { name: 'Package B' }));
        fireEvent.click(a);
        expect(picks()['starting-equipment']).toEqual([{ id: 'a' }]);
        fireEvent.click(a);
        expect(picks()['starting-equipment']).toEqual([]);
    });

    it('lists weapons, those of the kit first, up to the allowed number', () => {
        render(<Armed />);
        fireEvent.click(screen.getByRole('radio', { name: 'Package A' }));
        fireEvent.click(
            screen.getAllByRole('button', {
                name: 'characterQuiz.board.pickWeapon',
            })[0]
        );

        expect(panelTitle()).toBe('Mastery');
        expect(panel().getByText('0 / 2')).toBeInTheDocument();
        expect(
            panel()
                .getAllByRole('group')
                .map((g) => [
                    g.getAttribute('aria-label'),
                    within(g).getAllByRole('checkbox').length,
                ])
        ).toEqual([
            ['characterQuiz.board.fromKit', 1],
            ['characterQuiz.board.otherWeapons', 2],
        ]);

        const box = (name: RegExp) => panel().getByRole('checkbox', { name });

        fireEvent.click(box(/Whip/));
        fireEvent.click(box(/Dagger/));
        expect(picks()['weapon-mastery']).toEqual([
            { id: 'whip' },
            { id: 'dagger' },
        ]);
        expect(box(/Club/)).toBeDisabled();
        fireEvent.click(box(/Whip/));
        expect(picks()['weapon-mastery']).toEqual([{ id: 'dagger' }]);
        expect(
            screen.getByRole('button', { name: /Dagger/ })
        ).toHaveAttribute('aria-expanded', 'true');
    });

    it('a picked style shows its own choices in the panel', () => {
        render(<Armed />);

        const tile = screen.getByRole('radio', { name: /duelist/ });

        fireEvent.mouseEnter(tile);
        expect(panelTitle()).toBe('duelist');
        expect(panel().getByText('One blade')).toBeInTheDocument();
        expect(panel().queryByText('Stance')).toBeNull();

        fireEvent.click(tile);
        // the question comes before the long text, or a low window hides it
        expect(
            panel()
                .getByText('Stance')
                .compareDocumentPosition(panel().getByText('One blade'))
        ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        fireEvent.click(panel().getByRole('option', { name: /Low/ }));
        expect(picks()['style-1']).toEqual([
            { id: 'duelist', picks: { stance: [{ id: 'low' }] } },
        ]);
    });

    it('a style built into the class asks for its cantrips in the panel', () => {
        const builtIn: Choice = {
            ...style('style-1'),
            options: [weapon('blessed-warrior', 'Blessed Warrior')],
        };

        function Paladin() {
            const [data, set] = useState<ChoicesState>({
                ...empty,
                classes: [{ classId: 'fighter', level: 1 }],
            });

            const board = useQuizBoard({
                refs: {
                    ...armedView,
                    classesById: {
                        fighter: {
                            ...armedView.classesById.fighter,
                            features: [
                                { ...rogue.features[0], choices: [builtIn] },
                            ],
                        },
                    },
                },
                state: { data, set },
                hero: { level: 1, scores, skills: {}, classMode: true },
            });

            return <QuizCombatBoard campaignId="c1" board={board} />;
        }

        render(<Paladin />);
        fireEvent.click(screen.getByRole('radio', { name: 'Blessed Warrior' }));

        const own = within(
            panel().getByRole('region', { name: 'Blessed Warrior' })
        );

        expect(own.getByText('0 / 2')).toBeInTheDocument();
    });
});
