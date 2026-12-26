// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { sheetFixture } from '@/components/character-profile/__tests__/sheet-fixture';
import { makeClass } from '@/systems/d20/__tests__/rules/classes/class-fixtures';
import { buildClassProgression } from '@/systems/d20/rules/classes/progression';
import { PathTab } from '@/systems/d20/ui/hero/path/PathTab';
import type { CharacterSheet } from '@/types/characters/sheet';

const current = vi.hoisted(() => ({
    sheet: null as unknown as CharacterSheet,
}));

vi.mock('@/components/character-profile/ProfileContext', () => ({
    useProfile: () => ({
        campaignId: 'c1',
        characterId: 'h1',
        sheet: current.sheet,
        canEdit: true,
    }),
}));
vi.mock('next/dynamic', () => ({
    default: () => (props: { open: boolean }) =>
        props.open ? <div data-testid="choices-dialog" /> : null,
}));
vi.mock('@/systems/d20/ui/hero/level-up/ClassLevelUpDialog', () => ({
    ClassLevelUpDialog: (p: { startNew?: boolean }) => (
        <div
            data-testid="class-level-up-dialog"
            data-start-new={String(!!p.startNew)}
        />
    ),
}));

const cls = makeClass({
    id: 'f',
    color: null,
    features: [
        {
            level: 4,
            abilities: [],
            choices: [
                { id: 'asi4', label: 'ASI', level: 4, count: 1, kind: 'feat' },
            ],
        },
    ],
});

const openStates = (root: HTMLElement) =>
    Array.from(root.querySelectorAll('section > [data-slot="disclosure"]')).map(
        (d) =>
            d.querySelector('[data-state]')?.getAttribute('data-state') ===
            'open'
    );

describe('PathTab class map', () => {
    afterEach(cleanup);

    it('renders the path timeline instead of the old table and opens choices on pick', () => {
        current.sheet = {
            ...sheetFixture,
            classProgression: [
                buildClassProgression(cls, { classId: 'f', level: 4 }),
            ],
            choices: {
                pending: 1,
                canEdit: true,
                lineage: null,
                feats: [],
                options: [],
                spellSources: {},
                expertise: [],
            },
        };
        render(<PathTab />);

        expect(screen.getByText('Fighter')).toBeTruthy();
        expect(
            screen.getByText('characterProfile.path.level {"level":4}')
        ).toBeTruthy();
        expect(screen.queryByText('Вміння класу та підкласу')).toBeNull();
        fireEvent.click(screen.getAllByRole('button', { name: /ASI/ })[0]);

        expect(screen.getByTestId('choices-dialog')).toBeTruthy();
    });

    it('renders nothing for a hero without classes', () => {
        current.sheet = sheetFixture;

        const { container } = render(<PathTab />);

        expect(container).toBeEmptyDOMElement();
    });

    describe('multiclass sections', () => {
        const wiz = (id: string) =>
            makeClass({ id, name: id, color: null, features: [] });

        const sheetWith = (
            classes: ReturnType<typeof buildClassProgression>[]
        ) => ({
            ...sheetFixture,
            classProgression: classes,
            choices: {
                pending: 0,
                canEdit: true,
                lineage: null,
                feats: [],
                options: [],
                spellSources: {},
                expertise: [],
            },
        });

        it('two classes stay open, three quiet ones collapse, the one with open picks stays open', () => {
            const quiet = (id: string) =>
                buildClassProgression(wiz(id), { classId: id, level: 3 });

            current.sheet = sheetWith([quiet('a'), quiet('b')]);

            const { container, unmount } = render(<PathTab />);

            expect(openStates(container)).toEqual([true, true]);
            unmount();

            current.sheet = sheetWith([quiet('a'), quiet('b'), quiet('c')]);

            const three = render(<PathTab />);

            expect(openStates(three.container)).toEqual([false, false, false]);
            three.unmount();

            current.sheet = sheetWith([
                quiet('a'),
                quiet('b'),
                buildClassProgression(cls, { classId: 'f', level: 4 }),
            ]);

            const waiting = render(<PathTab />);

            expect(openStates(waiting.container)).toEqual([false, false, true]);
        });

        it('the add-class button exists only with a level-up target and opens the dialog on the new-class choice', () => {
            current.sheet = sheetWith([
                buildClassProgression(cls, { classId: 'f', level: 4 }),
            ]);

            const view = render(<PathTab />);

            expect(
                screen.queryByRole('button', { name: /addClass/ })
            ).toBeNull();
            view.unmount();

            const levelUp = {
                character: {
                    campaignId: 'c1',
                    id: 'h1',
                    entries: [{ classId: 'f', level: 4 }],
                },
                onLeveled: vi.fn(),
            };

            render(<PathTab levelUp={levelUp} />);
            fireEvent.click(screen.getByRole('button', { name: /addClass/ }));

            expect(
                screen.getByTestId('class-level-up-dialog').dataset.startNew
            ).toBe('true');
        });
    });
});
