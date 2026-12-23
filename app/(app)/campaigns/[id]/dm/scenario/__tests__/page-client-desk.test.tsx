// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
    page: {} as object,
    compact: false,
    push: vi.fn(),
}));

vi.mock('next/dynamic', () => ({
    default: () =>
        function Editor({
            desk,
        }: {
            desk?: { onActiveIndex: (i: number) => void };
        }) {
            return desk ? (
                <button onClick={() => desk.onActiveIndex(1)}>draft-second</button>
            ) : null;
        },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: state.push }) }));
vi.mock('@/components/common/states', () => ({
    LoadingState: () => null,
    QueryState: ({ children }: { children: (p: unknown) => ReactNode }) => (
        <>{children(state.page)}</>
    ),
}));
vi.mock('@/components/common/entity/ActionsMenu', () => ({
    ActionsMenu: ({ actions }: { actions: { label: string }[] }) => (
        <ul>
            {actions.map((a) => (
                <li key={a.label}>{a.label}</li>
            ))}
        </ul>
    ),
}));
vi.mock('@/components/scenario/desk/SceneChapters', () => ({
    SceneChapters: () => null,
}));
vi.mock('@/components/scenario/desk/SceneContextPanel', () => ({
    SceneContextPanel: () => null,
}));
vi.mock('@/components/scenario/desk/SceneLive', () => ({
    SceneLive: ({ children }: { children: ReactNode }) => (
        <div data-testid="live">{children}</div>
    ),
}));
vi.mock('@/components/scenario/page/ScenarioPageContent', () => ({
    ScenarioPageContent: () => <div data-testid="reading" />,
}));
vi.mock('@/components/world/WorldMapLink', () => ({
    WorldMapLink: () => null,
}));
vi.mock('@/lib/hooks/ai', () => ({
    useAiProposals: () => ({ pendingCount: 0, pending: [] }),
}));
vi.mock('@/lib/hooks/show', () => ({ useDeck: () => ({}) }));
vi.mock('@/lib/hooks/theme', () => ({ useAppDark: () => true }));
vi.mock('@/lib/hooks/common', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/common')>()),
    useMediaQuery: () => state.compact,
}));
vi.mock('@/lib/hooks/scenario/useScenarioPages', () => ({
    useScenarioPages: () => ({
        data: ['p0', 'p1', 'p2'].map((id, sortOrder) => ({
            id,
            kind: 'scene',
            arc: null,
            title: id,
            sortOrder,
        })),
    }),
}));
vi.mock('@/lib/hooks/scenario', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/scenario')>()),
    useScenarioPage: () => ({}),
    useGenerateScenarioSummary: () => ({ pendingPageId: null }),
    useScenarioPageActions: () => ({ isPending: false, updateMeta: vi.fn() }),
    useDeskLayout: () => ({
        ref: () => {},
        measured: true,
        scenesInDrawer: false,
        contextInDrawer: false,
    }),
    useScenarioPlay: () => ({ lookup: { show: null } }),
    useSectionProgress: () => ({ isPending: false }),
}));

import { ScenarioPageClient } from '../[pageId]/page-client';

const page = (kind: string, sections: number) => ({
    id: 'p1',
    kind,
    title: 'Gate',
    subtitle: null,
    status: 'ready',
    version: 1,
    content: {
        legend: [],
        sections: Array.from({ length: sections }, (_, i) => ({
            id: `s${i}`,
            title: `S${i}`,
            played: false,
            rows: [],
        })),
    },
});

const mount = (value: object, startEditing = false) => {
    state.page = value;

    return render(
        <ScenarioPageClient
            campaignId="c1"
            pageId="p1"
            playedPages={[]}
            aiEnabled
            startEditing={startEditing}
        />
    ).container;
};

const badge = (root: HTMLElement) => root.querySelector('.sd-badge')?.textContent;

const pager = (root: HTMLElement) => root.querySelector('.sd-secnav--bar');

const press = (code: string) =>
    act(() => {
        window.dispatchEvent(
            new KeyboardEvent('keydown', { code, key: code, cancelable: true })
        );
    });

beforeEach(() => {
    localStorage.clear();
    state.compact = false;
    vi.clearAllMocks();
});

afterEach(cleanup);

describe('ScenarioPageClient desk', () => {
    it('the badge names the chapter, with the section when there are any', () => {
        expect(badge(mount(page('scene', 0)))).toContain('scenes.chapter');
        cleanup();
        expect(badge(mount(page('scene', 2)))).toContain('badge.chapter');
    });

    it('the badge follows the draft section while editing', () => {
        const root = mount(page('scene', 2), true);

        const before = badge(root);

        fireEvent.click(screen.getByText('draft-second'));

        expect(badge(root)).not.toBe(before);
    });

    it('the pager is for reading a page of two sections or more', () => {
        expect(pager(mount(page('scene', 2)))).toBeTruthy();
        cleanup();
        expect(pager(mount(page('scene', 1)))).toBeNull();
        cleanup();
        expect(pager(mount(page('scene', 2), true))).toBeNull();
    });

    it('on a phone the bar actions fold into the menu', () => {
        const edit = 'scenario.pageBody.edit';

        mount(page('scene', 1));
        expect(screen.getByRole('button', { name: edit })).toBeTruthy();
        expect(screen.queryByText(edit)).toBeNull();
        cleanup();

        state.compact = true;
        mount(page('scene', 1));
        expect(screen.queryByRole('button', { name: edit })).toBeNull();
        expect(screen.getByText(edit)).toBeTruthy();
    });

    it('the theme button flips the book, not the app', () => {
        const root = mount(page('scene', 1));

        const book = root.querySelector<HTMLElement>('.scenario-book');

        expect(book?.dataset.theme).toBeUndefined();

        fireEvent.click(
            screen.getByRole('button', { name: 'scenario.pageBody.lightTheme' })
        );

        expect(book?.dataset.theme).toBe('light');
    });

    it('brackets walk the scenes while reading only', () => {
        mount(page('scene', 1));
        press('BracketRight');
        press('BracketLeft');
        expect(state.push.mock.calls).toEqual([
            ['/campaigns/c1/dm/scenario/p2'],
            ['/campaigns/c1/dm/scenario/p0'],
        ]);

        press('KeyE');
        press('BracketRight');
        expect(state.push).toHaveBeenCalledTimes(2);
    });

    it('only a scene gets the live layer and the played toggle', () => {
        mount(page('scene', 1));
        expect(screen.getByTestId('live')).toBeTruthy();
        expect(screen.getByText('scenarioDesk.sections.mark')).toBeTruthy();
        cleanup();

        mount(page('note', 1));
        expect(screen.queryByTestId('live')).toBeNull();
        expect(screen.queryByText('scenarioDesk.sections.mark')).toBeNull();
    });
});
