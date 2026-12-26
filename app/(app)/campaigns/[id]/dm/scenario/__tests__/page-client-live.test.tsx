// @vitest-environment happy-dom
import { type ReactNode, useEffect } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    drawer: false,
    hostMounts: vi.fn(),
    hostUnmounts: vi.fn(),
    showSlide: vi.fn(),
    send: vi.fn(async () => true),
    flush: vi.fn(async () => true),
    finish: vi.fn(async () => {}),
}));

const page = vi.hoisted(() => ({
    id: 'p1',
    kind: 'scene',
    title: 'Сцена',
    version: 1,
    status: 'ready',
    content: { legend: [], sections: [] },
}));

vi.mock('next/dynamic', async () => {
    const React = await import('react');

    return {
        default: (loader: () => Promise<unknown>) => {
            const Lazy = React.lazy(async () => {
                const mod = (await loader()) as {
                    default?: React.ComponentType;
                };

                return { default: mod.default ?? (mod as never) };
            });

            return (props: object) => (
                <React.Suspense fallback={null}>
                    <Lazy {...props} />
                </React.Suspense>
            );
        },
    };
});
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/components/common/states', () => ({
    LoadingState: () => null,
    QueryState: ({ children }: { children: (p: unknown) => ReactNode }) => (
        <>{children(page)}</>
    ),
}));
vi.mock('@/components/scenario', () => ({
    ScenarioBar: ({
        menu,
        panel,
        actions,
    }: {
        menu: { label: string; onSelect?: () => void }[];
        panel?: { onOpen: () => void };
        actions: ReactNode;
    }) => (
        <div>
            {actions}
            {panel && <button onClick={panel.onOpen}>bar-panel</button>}
            {menu.map((m) => (
                <button key={m.label} onClick={m.onSelect}>
                    {m.label}
                </button>
            ))}
        </div>
    ),
    ScenarioBook: ({ children }: { children: ReactNode }) => (
        <div className="scenario-book">{children}</div>
    ),
}));
vi.mock('@/components/scenario/editor', () => ({
    default: function Editor({
        onDraftReady,
        desk,
    }: {
        onDraftReady: (d: object) => void;
        desk: { formCarry?: object };
    }) {
        useEffect(() => {
            onDraftReady({ flush: mocks.flush, finish: mocks.finish });
        }, [onDraftReady]);

        return <div data-testid="editor" data-carry={!!desk.formCarry} />;
    },
}));
vi.mock('@/components/scenario/desk/SceneBanner', () => ({
    SceneBanner: ({ tools }: { tools: ReactNode }) => <div>{tools}</div>,
}));
vi.mock('@/components/scenario/desk/SceneChapters', () => ({
    SceneChapters: () => null,
}));
vi.mock('@/components/scenario/desk/SceneContextPanel', () => ({
    SceneContextPanel: ({ layout }: { layout: string }) => (
        <div data-testid="context">{layout}</div>
    ),
}));
vi.mock('@/components/scenario/desk/DeskKeysDialog', () => ({
    DeskKeysDialog: () => null,
}));
vi.mock('@/components/scenario/desk/SceneEntities', () => ({
    SceneEntities: () => <div data-testid="entities" />,
}));
vi.mock('@/components/scenario/page/ScenarioSummaryPanel', () => ({
    ScenarioSummaryPanel: () => <div data-testid="summary" />,
}));
vi.mock('@/components/onboarding/OnboardingHint', () => ({
    OnboardingHint: () => null,
}));
vi.mock('@/components/scenario/page/ScenarioPageContent', () => ({
    ScenarioPageContent: () => null,
}));
vi.mock('@/components/scenario/editor/dialogs/VersionsDialog', () => ({
    VersionsDialog: () => <div data-testid="versions" />,
}));
vi.mock('@/components/scenario/book/ReaderSettings', () => ({
    ReaderSettings: () => null,
}));
vi.mock('@/components/world/WorldMapLink', () => ({
    WorldMapLink: () => null,
}));
vi.mock('@/components/ai', () => ({
    AiPanel: () => <div data-testid="ai-panel" />,
    AiProposalCard: () => null,
    AiResizeHandle: () => null,
}));
vi.mock('@/components/ai/proposals/AiProposalBadge', () => ({
    AiProposalBadge: () => null,
}));
vi.mock('@/lib/hooks/common', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/common')>()),
    useNotify: () => vi.fn(),
}));
vi.mock('@/lib/hooks/ai', () => ({
    useAiProposals: () => ({ pendingCount: 0, pending: [] }),
    useAiPanelWidth: () => ({ width: 420 }),
}));
vi.mock('@/components/audio/AudioDock', () => ({
    AudioDock: () => {
        useEffect(() => {
            mocks.hostMounts();

            return mocks.hostUnmounts;
        }, []);

        return null;
    },
}));
vi.mock('@/components/audio/AudioPlayerProvider', () => ({
    AudioPlayerProvider: ({ children }: { children: ReactNode }) => (
        <>{children}</>
    ),
}));
vi.mock('@/lib/hooks/audio', () => ({
    usePlayerAudio: () => ({ state: null, dm: null }),
}));
vi.mock('@/lib/hooks/show', async () => ({
    useShowKeys: (await import('@/lib/hooks/show/playback/useShowKeys')).useShowKeys,
    useShowAudioHost: () => ({}),
    usePusherShowSync: () => {},
    useDeck: () => ({}),
}));
vi.mock('@/lib/hooks/scenario', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/scenario')>()),
    useScenarioPage: () => ({}),
    useGenerateScenarioSummary: () => ({
        pendingPageId: null,
        generate: vi.fn(),
    }),
    useScenarioPages: () => ({ data: [] }),
    useScenarioPageActions: () => ({ isPending: false, updateMeta: vi.fn() }),
    useDeskLayout: () => ({
        ref: () => {},
        measured: true,
        scenesInDrawer: mocks.drawer,
        contextInDrawer: mocks.drawer,
    }),
    useScreenChange: () => null,
    useScenarioPlay: () => ({
        lookup: { show: null },
        nextRow: { id: 'r' },
        showSlide: mocks.showSlide,
        locateRow: vi.fn(),
        control: { send: mocks.send, pending: false },
    }),
    useSceneNeighbours: () => ({}),
    useSectionCollapse: () => ({
        showPlayed: false,
        setShowPlayed: vi.fn(),
        isExpanded: () => true,
        expand: vi.fn(),
    }),
    useSectionProgress: () => ({
        setPlayed: vi.fn(),
        setRevealed: vi.fn(),
        isPending: false,
    }),
}));

import { ScenarioPageClient } from '../[pageId]/page-client';

const press = (code: string) =>
    act(() => {
        window.dispatchEvent(
            new KeyboardEvent('keydown', { code, key: code, cancelable: true })
        );
    });

const click = (name: string) =>
    fireEvent.click(screen.getAllByRole('button', { name })[0]);

const mount = () =>
    render(
        <ScenarioPageClient
            campaignId="c1"
            pageId="p1"
            playedPages={[]}
            aiEnabled
        />
    );

const nextSlideWorks = () => {
    mocks.showSlide.mockClear();
    press('KeyN');
    expect(mocks.showSlide).toHaveBeenCalledOnce();
};

const hostNeverRemounted = () => {
    expect(mocks.hostMounts).toHaveBeenCalledOnce();
    expect(mocks.hostUnmounts).not.toHaveBeenCalled();
};

beforeEach(() => {
    localStorage.clear();
    mocks.drawer = false;
    vi.clearAllMocks();
});

afterEach(cleanup);

describe('ScenarioPageClient live layer', () => {
    it('keeps keys and the audio host under the AI sheet and in focus mode', async () => {
        mount();
        expect(screen.getByTestId('context').textContent).toBe('rail');

        click('scenario.pageBody.openAi');
        expect(await screen.findByTestId('ai-panel')).toBeTruthy();
        nextSlideWorks();

        click('scenarioDesk.focus.on');
        expect(screen.queryByTestId('context')).toBeNull();
        nextSlideWorks();
        hostNeverRemounted();
    });

    it('keeps them with the context drawer closed, one right sheet at a time', async () => {
        mocks.drawer = true;
        mount();
        expect(screen.queryByTestId('context')).toBeNull();
        nextSlideWorks();

        click('bar-panel');
        expect(screen.getByTestId('context').textContent).toBe('sheet');
        nextSlideWorks();

        click('scenarioDesk.entities.title');
        expect(screen.getByTestId('entities')).toBeTruthy();
        expect(screen.queryByTestId('context')).toBeNull();

        click('scenario.summary.title');
        expect(screen.getByTestId('summary')).toBeTruthy();
        expect(screen.queryByTestId('entities')).toBeNull();

        click('scenario.pageBody.openAi');
        expect(await screen.findByTestId('ai-panel')).toBeTruthy();
        expect(screen.queryByTestId('summary')).toBeNull();

        press('KeyH');
        expect(screen.getByTestId('context')).toBeTruthy();
        expect(screen.queryByTestId('ai-panel')).toBeNull();
        hostNeverRemounted();
    });

    it('hides the wide rail with H and remembers it', () => {
        const view = mount();

        press('KeyH');
        expect(screen.queryByTestId('context')).toBeNull();
        nextSlideWorks();
        hostNeverRemounted();

        view.unmount();
        mount();
        expect(screen.queryByTestId('context')).toBeNull();

        click('bar-panel');
        expect(screen.getByTestId('context')).toBeTruthy();
    });

    it('keeps show keys and the audio host in edit mode', async () => {
        const view = mount();

        click('scenario.pageBody.edit');
        expect(await screen.findByTestId('editor')).toBeTruthy();
        expect(screen.queryByTestId('context')).toBeNull();
        // the context zone now holds the inspector slot
        expect(view.container.querySelector('.sd-inspector-slot')).toBeTruthy();

        nextSlideWorks();
        hostNeverRemounted();
    });

    it('hands the editor a place to keep unsaved page fields over a remount', async () => {
        mount();
        click('scenario.pageBody.edit');

        const editor = await screen.findByTestId('editor');

        expect(editor.getAttribute('data-carry')).toBe('true');
    });

    it('leaves edit mode with E through the draft, not around it', async () => {
        mount();
        click('scenario.pageBody.edit');
        await screen.findByTestId('editor');

        press('KeyE');

        expect(mocks.finish).toHaveBeenCalledOnce();
        expect(screen.getByTestId('editor')).toBeTruthy();
    });

    it('opens versions in edit mode only after a successful flush', async () => {
        mount();
        click('scenario.pageBody.edit');
        await screen.findByTestId('editor');

        mocks.flush.mockResolvedValueOnce(false);
        await act(async () => click('scenario.pageBody.versions'));
        expect(screen.queryByTestId('versions')).toBeNull();

        await act(async () => click('scenario.pageBody.versions'));
        expect(mocks.flush).toHaveBeenCalledTimes(2);
        expect(screen.getByTestId('versions')).toBeTruthy();
    });
});
