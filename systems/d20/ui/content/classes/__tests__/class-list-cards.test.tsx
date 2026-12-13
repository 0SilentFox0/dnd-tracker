// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BackgroundCard } from '../../backgrounds/BackgroundCard';
import { BackgroundsList } from '../../backgrounds/BackgroundsList';
import { ClassesList } from '../ClassesList';
import { ClassRow } from '../ClassRow';

import { useBackgroundsList } from '@/lib/hooks/backgrounds';
import { useClassesList } from '@/lib/hooks/classes';
import { ContentAccessProvider } from '@/lib/hooks/common';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { makeClass } from '@/lib/utils/characters/classes/__tests__/class-fixtures';
import type { BackgroundData } from '@/types/backgrounds';

enableRealIntl();
vi.mock('@/lib/hooks/classes', () => ({ useClassesList: vi.fn() }));
vi.mock('@/lib/hooks/backgrounds', () => ({ useBackgroundsList: vi.fn() }));
vi.mock('@/components/content-import/shared/ContentTransferButtons', () => ({
    ContentTransferButtons: ({ kind }: { kind: string }) => (
        <p>transfer:{kind}</p>
    ),
}));
vi.mock('../CreateClassDialog', () => ({
    CreateClassDialog: ({ open }: { open: boolean }) => (
        <p>class-dialog:{String(open)}</p>
    ),
}));
vi.mock('../../backgrounds/CreateBackgroundDialog', () => ({
    CreateBackgroundDialog: ({ open }: { open: boolean }) => (
        <p>bg-dialog:{String(open)}</p>
    ),
}));

const background = (over: Partial<BackgroundData> = {}): BackgroundData => ({
    id: 'b1',
    name: 'Acolyte',
    icon: null,
    description: null,
    choices: [],
    skillProficiencies: [],
    toolProficiencies: [],
    originFeatId: null,
    equipmentText: null,
    ...over,
});

describe('ClassRow', () => {
    afterEach(cleanup);

    it('shows hit die, caster type and the subclass count with names', () => {
        render(
            <ClassRow
                campaignId="c1"
                gameClass={makeClass({
                    name: 'Wizard',
                    hitDie: 6,
                    caster: 'full',
                    subclasses: [
                        { id: 's1', name: 'Evoker', icon: null },
                        { id: 's2', name: 'Abjurer', icon: null },
                    ] as never,
                })}
            />
        );
        expect(screen.getByText('d6')).toBeInTheDocument();
        expect(screen.getByText('Повний заклинач')).toBeInTheDocument();
        expect(screen.getByText('2 підкласи')).toBeInTheDocument();
        expect(screen.getByText('Evoker')).toBeInTheDocument();
        expect(screen.getByText('Abjurer')).toBeInTheDocument();
    });

    it('links to the editor', () => {
        const gameClass = makeClass({ id: 'k1', name: 'Rogue' });

        render(<ClassRow campaignId="c1" gameClass={gameClass} />);

        expect(
            screen.getByRole('link', { name: 'Редагувати' })
        ).toHaveAttribute('href', '/campaigns/c1/dm/classes/k1');
    });

    it('offers Open and no menu for read-only viewers', () => {
        render(
            <ContentAccessProvider canEdit={false}>
                <ClassRow
                    campaignId="c1"
                    gameClass={makeClass({ id: 'k1', name: 'Rogue' })}
                />
            </ContentAccessProvider>
        );

        expect(screen.getByRole('link', { name: 'Відкрити' })).toHaveAttribute(
            'href',
            '/campaigns/c1/dm/classes/k1'
        );
        expect(screen.queryByRole('link', { name: 'Редагувати' })).toBeNull();
        expect(screen.queryByRole('button')).toBeNull();
    });
});

describe('BackgroundCard', () => {
    afterEach(cleanup);

    it('shows choice labels and an overflow badge only when the background has choices', () => {
        const { rerender } = render(
            <BackgroundCard campaignId="c1" background={background()} />
        );

        expect(screen.queryByText('Skill')).toBeNull();
        expect(screen.queryByText('+1')).toBeNull();

        rerender(
            <BackgroundCard
                campaignId="c1"
                background={background({
                    choices: [
                        { id: 'a', label: 'Skill', count: 2 },
                        { id: 'b', label: 'Tool' },
                        { id: 'c', label: 'Language' },
                    ] as BackgroundData['choices'],
                })}
            />
        );
        expect(screen.getByText('Skill ×2')).toBeInTheDocument();
        expect(screen.getByText('Tool')).toBeInTheDocument();
        expect(screen.getByText('+1')).toBeInTheDocument();
    });

    it('links to the background editor', () => {
        render(<BackgroundCard campaignId="c1" background={background()} />);
        expect(screen.getByRole('link', { name: 'Acolyte' })).toHaveAttribute(
            'href',
            '/campaigns/c1/dm/backgrounds/b1'
        );
    });
});

const classesList = (over: Partial<ReturnType<typeof useClassesList>> = {}) =>
    ({
        classes: [],
        visible: [],
        groups: [],
        stats: { classes: 0, subclasses: 0, features: 0 },
        rail: { selected: null, select: vi.fn() },
        search: {
            query: { value: '', set: vi.fn() },
            items: [],
            isActive: false,
        },
        isLoading: false,
        createDialog: { open: false, setOpen: vi.fn() },
        actions: { createClass: vi.fn(), deleteClass: vi.fn() },
        ...over,
    }) as unknown as ReturnType<typeof useClassesList>;

describe('ClassesList', () => {
    beforeEach(() => vi.mocked(useClassesList).mockReset());
    afterEach(cleanup);

    it('shows the empty state for an editor, with create and transfer controls', () => {
        vi.mocked(useClassesList).mockReturnValue(classesList());
        render(<ClassesList campaignId="c1" />);
        expect(screen.getByText('Ще немає класів')).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /Новий клас/ })
        ).toBeInTheDocument();
        expect(screen.getByText('transfer:classes')).toBeInTheDocument();
        expect(screen.getByText('class-dialog:false')).toBeInTheDocument();
    });

    it('shows loading instead of the empty state while the first load runs', () => {
        vi.mocked(useClassesList).mockReturnValue(
            classesList({ isLoading: true })
        );
        render(<ClassesList campaignId="c1" />);
        expect(screen.queryByText('Ще немає класів')).toBeNull();
    });

    it('opens the create dialog through the list hook', () => {
        const list = classesList();

        vi.mocked(useClassesList).mockReturnValue(list);
        render(<ClassesList campaignId="c1" />);
        screen.getByRole('button', { name: /Новий клас/ }).click();
        expect(list.createDialog.setOpen).toHaveBeenCalledWith(true);
    });
});

const bgList = (items: BackgroundData[], isLoading = false) =>
    ({
        items,
        isLoading,
        stats: { backgrounds: items.length, choices: 0, skills: 0 },
        search: { query: { value: '', set: vi.fn() }, items },
        createDialog: { open: false, setOpen: vi.fn() },
        create: vi.fn(),
        remove: vi.fn(),
    }) as unknown as ReturnType<typeof useBackgroundsList>;

describe('ClassesList catalog', () => {
    beforeEach(() => vi.mocked(useClassesList).mockReset());
    afterEach(cleanup);

    it('shows the banner stats, caster rail and rows once classes exist', () => {
        const wizard = makeClass({ id: 'w', name: 'Wizard', caster: 'full' });

        vi.mocked(useClassesList).mockReturnValue(
            classesList({
                classes: [wizard],
                visible: [wizard],
                groups: [{ name: 'full', items: [wizard] }],
                stats: { classes: 1, subclasses: 4, features: 9 },
            })
        );
        render(<ClassesList campaignId="c1" />);
        expect(screen.getByRole('group').textContent).toContain('9');
        expect(screen.getByRole('tree').textContent).toContain(
            'Повний заклинач'
        );
        expect(screen.getByRole('heading', { name: 'Wizard' })).toBeTruthy();
    });

    it('shows the search empty state when the filter hides everything', () => {
        const wizard = makeClass({ id: 'w', name: 'Wizard' });

        vi.mocked(useClassesList).mockReturnValue(
            classesList({ classes: [wizard], visible: [] })
        );
        render(<ClassesList campaignId="c1" />);
        expect(screen.queryByText('Wizard')).toBeNull();
    });
});

describe('BackgroundsList', () => {
    beforeEach(() => vi.mocked(useBackgroundsList).mockReset());
    afterEach(cleanup);

    it('empty editor view offers creation; the cards render when items exist', () => {
        vi.mocked(useBackgroundsList).mockReturnValue(bgList([]));

        const { rerender } = render(<BackgroundsList campaignId="c1" />);

        expect(screen.getByText('Ще немає передісторій')).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /Нова передісторія/ })
        ).toBeInTheDocument();
        expect(screen.getByText('transfer:backgrounds')).toBeInTheDocument();

        vi.mocked(useBackgroundsList).mockReturnValue(bgList([background()]));
        rerender(<BackgroundsList campaignId="c1" />);
        expect(screen.getByText('Acolyte')).toBeInTheDocument();
        expect(screen.getByText('1 у кампанії')).toBeInTheDocument();
    });
});
