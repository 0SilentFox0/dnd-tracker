// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const proposals = {
    all: [],
    pending: [{ id: 'a' }, { id: 'b' }],
    pendingCount: 2,
    byId: vi.fn(),
    apply: vi.fn(),
    reject: vi.fn(),
    isApplying: false,
    refresh: vi.fn(),
};

const page = {
    id: 'p1',
    kind: 'info',
    title: 'Сторінка',
    version: 1,
    content: { legend: [], sections: [] },
};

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
vi.mock('@/components/scenario/page/ScenarioAiPanel', () => ({
    ScenarioAiPanel: () => <div data-testid="ai-panel" />,
}));

const useAiProposals = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/ai', () => ({ useAiProposals }));
vi.mock('@/components/ai', () => ({
    AiPanel: () => <div data-testid="ai-panel" />,
    AiProposalCard: () => null,
}));
vi.mock('@/components/ai/proposals/AiProposalBadge', () => ({
    AiProposalBadge: ({
        count,
        onClick,
    }: {
        count: number;
        onClick: () => void;
    }) => <button onClick={onClick}>{`бейдж ${count}`}</button>,
}));
vi.mock('@/components/common/states', () => ({
    LoadingState: () => null,
    QueryState: ({
        children,
    }: {
        children: (p: unknown) => React.ReactNode;
    }) => <>{children(page)}</>,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/components/scenario', () => ({
    ScenarioBar: ({ actions }: { actions: React.ReactNode }) => (
        <div>{actions}</div>
    ),
    ScenarioBook: ({ children }: { children: React.ReactNode }) => (
        <div>{children}</div>
    ),
    ScenarioPageView: () => null,
}));
vi.mock('@/components/scenario/desk/ScenarioDesk', () => ({
    ScenarioDesk: ({ children }: { children: React.ReactNode }) => (
        <div>{children}</div>
    ),
}));
vi.mock('@/components/scenario/desk/SceneChapters', () => ({
    SceneChapters: () => null,
}));
vi.mock('@/components/scenario/desk/DeskKeysDialog', () => ({
    DeskKeysDialog: () => null,
}));
vi.mock('@/components/scenario/page/ScenarioPageContent', () => ({
    ScenarioPageContent: () => null,
}));
vi.mock('@/components/scenario/editor/dialogs/VersionsDialog', () => ({
    VersionsDialog: () => null,
}));
vi.mock('@/components/scenario/desk/SceneBanner', () => ({
    SceneBanner: () => null,
}));
vi.mock('@/components/scenario/book/ReaderSettings', () => ({
    ReaderSettings: () => null,
}));
vi.mock('@/components/scenario/desk/DeskSheets', () => ({
    DeskSheets: () => null,
}));
vi.mock('@/components/ui/dropdown-menu', () => ({
    DropdownMenu: ({ children }: { children: React.ReactNode }) => (
        <div>{children}</div>
    ),
    DropdownMenuTrigger: ({ children }: { children: React.ReactNode }) => (
        <>{children}</>
    ),
    DropdownMenuContent: ({ children }: { children: React.ReactNode }) => (
        <div>{children}</div>
    ),
    DropdownMenuItem: ({
        children,
        onSelect,
    }: {
        children: React.ReactNode;
        onSelect: () => void;
    }) => (
        <button type="button" onClick={onSelect}>
            {children}
        </button>
    ),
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
        measured: true,
        scenesInDrawer: false,
        contextInDrawer: false,
    }),
    useScenarioPlay: () => ({}),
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

useAiProposals.mockReturnValue(proposals);

afterEach(cleanup);

describe('ScenarioPageClient AI', () => {
    it('aiEnabled=false: без кнопки AI', () => {
        render(
            <ScenarioPageClient
                campaignId="c1"
                pageId="p1"
                playedPages={[]}
                aiEnabled={false}
            />
        );
        expect(screen.queryByRole('button', { name: 'AI' })).toBeNull();
        expect(useAiProposals).toHaveBeenLastCalledWith(
            'c1',
            'p1',
            expect.objectContaining({ enabled: false })
        );
    });

    it('aiEnabled=true: кнопка відкриває панель, бейдж показує кількість', async () => {
        render(
            <ScenarioPageClient
                campaignId="c1"
                pageId="p1"
                playedPages={[]}
                aiEnabled
            />
        );
        expect(screen.getByText('бейдж 2')).toBeTruthy();
        expect(useAiProposals).toHaveBeenLastCalledWith(
            'c1',
            'p1',
            expect.objectContaining({ enabled: true, full: false })
        );
        expect(screen.queryByTestId('ai-panel')).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'AI' }));
        fireEvent.click(screen.getByText('scenario.pageBody.openAi'));
        expect(await screen.findByTestId('ai-panel')).toBeTruthy();
        expect(useAiProposals).toHaveBeenLastCalledWith(
            'c1',
            'p1',
            expect.objectContaining({ enabled: true, full: true })
        );
    });
});
