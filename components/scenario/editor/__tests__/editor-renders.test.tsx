// @vitest-environment happy-dom
import { Profiler } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

const renders = vi.hoisted(() => {
    const counts: Record<string, number> = {};

    type Fn = (props: object) => unknown;

    /** Counts runs of the component itself, so a memo that bails out is not counted. */
    const counted = (module: object, name: string) => {
        const component = (module as Record<string, Fn | { type: Fn }>)[name];

        const inner = typeof component === 'function' ? component : component.type;

        const run: Fn = (props) => {
            counts[name] = (counts[name] ?? 0) + 1;

            return inner(props);
        };

        return {
            ...module,
            [name]:
                typeof component === 'function'
                    ? run
                    : { ...component, type: run },
        };
    };

    return { counts, counted };
});

const { counts } = renders;

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/api/scenario', () => ({
    saveScenarioContent: vi.fn(async () => ({ version: 2 })),
    getScenarioPage: vi.fn(),
    getMentionNames: vi.fn(async () => []),
}));
vi.mock('@/lib/hooks/scenario', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/scenario')>()),
    useScenarioPage: () => ({ data: undefined }),
}));
vi.mock(
    '@/components/scenario/editor/rows/ScenarioEditorSection',
    async (original) =>
        renders.counted(await original<object>(), 'ScenarioEditorSection')
);
vi.mock('@/components/scenario/editor/rows/ScenarioCell', async (original) =>
    renders.counted(await original<object>(), 'ScenarioCell')
);
vi.mock(
    '@/components/scenario/editor/rich-text/RichTextEditor',
    async (original) =>
        renders.counted(await original<object>(), 'RichTextEditor')
);
vi.mock(
    '@/components/scenario/editor/structure/SectionStructure',
    async (original) =>
        renders.counted(await original<object>(), 'SectionStructure')
);
vi.mock(
    '@/components/scenario/editor/inspector/EditorInspector',
    async (original) =>
        renders.counted(await original<object>(), 'EditorInspector')
);

import ScenarioEditor from '@/components/scenario/editor';
import { renderWithConfirm } from '@/components/ui/__tests__/uk-intl';
import { useEditorSlots } from '@/lib/hooks/scenario';
import type { ScenarioPage } from '@/types/campaign/scenario';

const SECTIONS = 20;

const doc = (text: string) => ({
    type: 'doc' as const,
    content: [
        {
            type: 'paragraph' as const,
            content: [{ type: 'text' as const, text }],
        },
    ],
});

const page: ScenarioPage = {
    id: 'p1',
    kind: 'scene',
    arc: null,
    title: 'Long scene',
    subtitle: null,
    status: 'draft',
    sortOrder: 0,
    characterId: null,
    version: 1,
    updatedAt: '',
    content: {
        legend: [],
        sections: Array.from({ length: SECTIONS }, (_, s) => ({
            id: `s${s}`,
            title: `Section ${s}`,
            played: false,
            rows: [0, 1].map((r) => ({
                id: `r${s}-${r}`,
                story: doc(`Story ${s}-${r}`),
                notes: doc(`Notes ${s}-${r}`),
            })),
        })),
    },
};

function Desk() {
    const { slots, attach } = useEditorSlots();

    const {
        bar: attachBar,
        sections: attachSections,
        inspector: attachInspector,
    } = attach;

    return (
        <>
            <div ref={attachBar} />
            <div ref={attachSections} />
            <div ref={attachInspector} />
            <ScenarioEditor
                campaignId="c"
                page={page}
                onExit={() => {}}
                desk={{ slots, sceneOrder: 3 }}
            />
        </>
    );
}

const editorOf = () =>
    (document.querySelector('.sb-editor') as HTMLElement & { editor: Editor })
        .editor;

const type = (text: string) =>
    act(async () => void editorOf().commands.insertContent(text));

async function openCell() {
    const commits = { count: 0 };

    renderWithConfirm(
        <QueryClientProvider client={new QueryClient()}>
            <Profiler
                id="editor"
                onRender={() => void commits.count++}
            >
                <Desk />
            </Profiler>
        </QueryClientProvider>
    );
    fireEvent.click(screen.getByText('Story 3-0'));
    await act(async () => {});
    await type('!');

    for (const name of Object.keys(counts)) counts[name] = 0;

    commits.count = 0;

    return commits;
}

afterEach(cleanup);

describe('render budget on a page of 20 sections', () => {
    it('a keystroke renders its own cell and section only', async () => {
        const commits = await openCell();

        for (const char of 'abcde') await type(char);

        expect(editorOf().getText()).toBe('Story 3-0!abcde');
        expect(counts).toEqual({
            ScenarioEditorSection: 5,
            ScenarioCell: 5,
            RichTextEditor: 5,
            EditorInspector: 5,
            SectionStructure: 0,
        });
        expect(commits.count).toBe(10);
    });

    it('opening a cell renders the section left and the section entered', async () => {
        await openCell();

        fireEvent.click(screen.getByText('Story 7-1'));
        await act(async () => {});

        expect(editorOf().getText()).toBe('Story 7-1');
        expect(counts).toMatchObject({
            ScenarioEditorSection: 2,
            ScenarioCell: 2,
        });
    });
});
