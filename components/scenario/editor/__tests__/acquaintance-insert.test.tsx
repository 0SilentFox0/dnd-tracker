// @vitest-environment happy-dom
import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    editor: null as { getText: () => string; getJSON: () => object } | null,
    refresh: vi.fn(),
    save: vi.fn(async () => ({ version: 2 })),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/api/scenario', () => ({
    saveScenarioContent: mocks.save,
    getScenarioPage: vi.fn(),
}));
vi.mock('@/lib/hooks/scenario', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/scenario')>()),
    useMentionSearch: () => async () => [],
    useAutoMentionIndex: () => ({ index: null, refresh: mocks.refresh }),
    useScenarioPage: () => ({ data: undefined }),
}));
vi.mock('@/components/scenario/editor/rows/RowBindings', () => ({
    RowBindings: () => null,
}));
vi.mock('@/components/scenario/editor/chrome/ScenarioToolbar', () => ({
    ScenarioToolbar: ({ onAcquaintance }: { onAcquaintance?: () => void }) => (
        <button type="button" onClick={onAcquaintance}>
            acquaintance
        </button>
    ),
}));
vi.mock('@/components/scenario/editor/rich-text/RichTextEditor', async () => {
    const { buildExtensions } = await import(
        '@/components/scenario/editor/rich-text/extensions'
    );

    return {
        RichTextEditor: ({
            doc,
            onReady,
        }: {
            doc: object;
            onReady: (e: Editor | null) => void;
        }) => {
            useEffect(() => {
                const editor = new Editor({
                    element: document.createElement('div'),
                    extensions: buildExtensions(async () => []),
                    content: doc,
                });

                editor.commands.setTextSelection({ from: 1, to: 7 });
                mocks.editor = editor;
                onReady(editor);

                return () => editor.destroy();
            }, [doc, onReady]);

            return null;
        },
    };
});
vi.mock(
    '@/components/scenario/editor/acquaintance/AcquaintanceDialog',
    () => ({
        AcquaintanceDialog: ({
            target,
            onInsert,
        }: {
            target: object;
            onInsert: (v: { id: string; label: string }) => void;
        }) => (
            <button
                type="button"
                data-testid="dialog"
                data-target={JSON.stringify(target)}
                onClick={() => onInsert({ id: 'q1', label: 'Oren' })}
            >
                insert
            </button>
        ),
    })
);

import ScenarioEditor from '@/components/scenario/editor';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { ScenarioPage } from '@/types/campaign/scenario';

const page: ScenarioPage = {
    id: 'p1',
    kind: 'scene',
    arc: null,
    title: 'Gate',
    subtitle: null,
    status: 'draft',
    sortOrder: 0,
    characterId: null,
    version: 1,
    updatedAt: '',
    content: {
        legend: [],
        sections: [
            {
                id: 's1',
                title: 'Yard',
                played: false,
                rows: [
                    {
                        id: 'r1',
                        story: {
                            type: 'doc',
                            content: [
                                {
                                    type: 'paragraph',
                                    content: [
                                        { type: 'text', text: 'Hermit waits' },
                                    ],
                                },
                            ],
                        },
                        notes: { type: 'doc', content: [] },
                    },
                ],
            },
        ],
    },
};

const openCell = () => {
    const view = renderWithConfirm(
        <QueryClientProvider client={new QueryClient()}>
            <ScenarioEditor campaignId="c" page={page} onExit={() => {}} />
        </QueryClientProvider>
    );

    fireEvent.click(view.container.querySelector('.sb-cell') as Element);

    return view;
};

const pressTool = () =>
    act(async () => void fireEvent.click(screen.getByText('acquaintance')));

const makeDirty = () =>
    fireEvent.change(screen.getByDisplayValue('Yard'), {
        target: { value: 'Yards' },
    });

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('acquaintance from the open cell', () => {
    it('starts from the selected words and puts the mention in their place', async () => {
        openCell();
        await pressTool();

        expect(mocks.save).not.toHaveBeenCalled();
        expect(
            JSON.parse(screen.getByTestId('dialog').dataset.target ?? '')
        ).toEqual({ mode: 'create', name: 'Hermit', pageId: 'p1', sectionId: 's1' });

        act(() => void fireEvent.click(screen.getByTestId('dialog')));

        expect(JSON.stringify(mocks.editor?.getJSON())).toContain(
            '"id":"q1","label":"Oren"'
        );
        expect(mocks.editor?.getText()).not.toContain('Hermit');
        expect(mocks.refresh).toHaveBeenCalledOnce();
    });

    it('saves a changed draft first', async () => {
        openCell();
        makeDirty();
        await pressTool();

        expect(mocks.save).toHaveBeenCalledOnce();
        expect(screen.getByTestId('dialog')).toBeTruthy();
    });

    it('stays closed when that save fails', async () => {
        mocks.save.mockRejectedValueOnce(new Error('offline'));
        openCell();
        makeDirty();
        await pressTool();

        expect(screen.queryByTestId('dialog')).toBeNull();
    });
});
