// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import {
    type AutoMentionIndex,
    buildAutoMentionIndex,
} from '@/lib/utils/scenario/auto-mentions';

enableRealIntl();

const mocks = vi.hoisted(() => ({
    autoIndex: null as AutoMentionIndex | null,
}));

const draft = vi.hoisted(() => ({
    setContent: vi.fn(),
    flush: vi.fn(async () => true),
    reload: vi.fn(),
}));

vi.mock('@/lib/hooks/scenario', async () => ({
    useScenarioDraft: (_c: string, page: { content: unknown }) => ({
        content: page.content,
        state: 'saved',
        ...draft,
    }),
    useMentionSearch: () => async () => [],
    useAutoMentionIndex: () => ({ index: mocks.autoIndex, refresh: () => {} }),
    useEditorSections: (await vi.importActual<
        typeof import('@/lib/hooks/scenario/useEditorSections')
    >('@/lib/hooks/scenario/useEditorSections')).useEditorSections,
    NO_EDITOR_SLOTS: {},
    useScenarioPages: () => ({ data: [] }),
    useScenarioPage: () => ({ data: undefined }),
    useScenarioPageActions: () => ({ updateMeta: vi.fn(), isPending: false }),
    useScenarioVersions: () => ({
        versions: [],
        isLoading: false,
        restore: vi.fn(),
        isRestoring: false,
    }),
}));
vi.mock('@/lib/hooks/show', () => ({
    useDeck: () => ({ data: undefined }),
    useDecks: () => ({ data: [] }),
}));
vi.mock('@/lib/hooks/battles', () => ({
    useBattleBriefs: () => ({ data: [] }),
}));
vi.mock('@/components/scenario/editor/rich-text/RichTextEditor', () => ({
    RichTextEditor: ({ label }: { label: string }) => (
        <div data-testid="tiptap">{label}</div>
    ),
}));

import ScenarioEditor from '@/components/scenario/editor';
import { renderWithConfirm } from '@/components/ui/__tests__/uk-intl';
import type { ScenarioContent, ScenarioPage } from '@/types/scenario';

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

const p = (text: string) => ({
    type: 'doc' as const,
    content: [
        {
            type: 'paragraph' as const,
            content: [{ type: 'text' as const, text }],
        },
    ],
});

const page = (kind: ScenarioPage['kind'] = 'scene'): ScenarioPage => ({
    id: 'p1',
    kind,
    arc: null,
    title: 'Монастир',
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
                title: 'Собор',
                played: false,
                rows: [{ id: 'r1', story: p('Дзвони'), notes: p('') }],
            },
        ],
    },
});

const apply = () => {
    const fn = draft.setContent.mock.calls.at(-1)?.[0] as (
        c: ScenarioContent
    ) => ScenarioContent;

    return fn(page().content);
};


describe('ScenarioEditor', () => {
    it('Mod+S saves from anywhere on the page without the browser dialog', () => {
        renderWithConfirm(
            <ScenarioEditor campaignId="c1" page={page()} onExit={() => {}} />
        );

        const chord = { key: 'і', code: 'KeyS', ctrlKey: true };

        // false = default prevented
        expect(fireEvent.keyDown(document.body, chord)).toBe(false);
        expect(draft.flush).toHaveBeenCalledTimes(1);
    });

    it('«Тегнути збіги» перетворює назви на сторінці на згадки', async () => {
        mocks.autoIndex = buildAutoMentionIndex([
            { type: 'character', id: 'c1', label: 'Дзвони' },
        ]);
        renderWithConfirm(
            <ScenarioEditor
                campaignId="c"
                page={page()}
                onExit={vi.fn()}
            />
        );
        fireEvent.click(screen.getByRole('button', { name: 'Тегнути збіги' }));

        expect(apply().sections[0].rows[0].story.content[0].content).toEqual([
            {
                type: 'mention',
                attrs: { id: 'c1', label: 'Дзвони', type: 'character' },
            },
        ]);
        expect(await screen.findByText('Додано 1 згадку')).toBeTruthy();
        mocks.autoIndex = null;
    });

    it('«Тегнути збіги» вимкнена, поки індекс не завантажено', () => {
        renderWithConfirm(
            <ScenarioEditor
                campaignId="c"
                page={page()}
                onExit={vi.fn()}
            />
        );

        expect(
            screen.getByRole('button', { name: 'Тегнути збіги' })
        ).toHaveProperty('disabled', true);
    });

    it('комірка відкриває Tiptap лише по кліку; одночасно один редактор', () => {
        renderWithConfirm(
            <ScenarioEditor
                campaignId="c"
                page={page()}
                onExit={vi.fn()}
            />
        );

        expect(screen.queryByTestId('tiptap')).toBeNull();
        fireEvent.click(screen.getByText('Дзвони'));
        expect(screen.getAllByTestId('tiptap')).toHaveLength(1);
    });

    it('назва розділу, новий рядок, новий розділ — через setContent', () => {
        renderWithConfirm(
            <ScenarioEditor
                campaignId="c"
                page={page()}
                onExit={vi.fn()}
            />
        );

        fireEvent.change(screen.getByLabelText('Назва розділу'), {
            target: { value: '1.0 Собор' },
        });
        expect(apply().sections[0].title).toBe('1.0 Собор');

        fireEvent.click(screen.getByRole('button', { name: 'Додати рядок' }));
        expect(apply().sections[0].rows).toHaveLength(2);

        fireEvent.click(screen.getByRole('button', { name: 'Додати розділ' }));
        expect(apply().sections).toHaveLength(2);
    });

    it('видалення розділу питає підтвердження', async () => {
        renderWithConfirm(
            <ScenarioEditor
                campaignId="c"
                page={page()}
                onExit={vi.fn()}
            />
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'Видалити розділ: Собор' })
        );
        expect(await screen.findByText(/Видалити розділ «Собор»/)).toBeTruthy();
        expect(draft.setContent).not.toHaveBeenCalled();
    });

    it('на героєві є налаштування відкриття глави', () => {
        renderWithConfirm(
            <ScenarioEditor
                campaignId="c"
                page={page('hero')}
                onExit={vi.fn()}
            />
        );
        expect(
            screen.getByRole('button', { name: 'Відкрити гравцеві зараз' })
        ).toBeTruthy();
    });

    it('«Готово» виходить після успішного збереження', async () => {
        const onExit = vi.fn();

        renderWithConfirm(
            <ScenarioEditor
                campaignId="c"
                page={page()}
                onExit={onExit}
            />
        );
        fireEvent.click(screen.getByRole('button', { name: 'Готово' }));
        await waitFor(() => expect(onExit).toHaveBeenCalled());
    });

    it('«Готово» з незбереженими змінами питає і лишається, якщо відмовитись', async () => {
        draft.flush.mockResolvedValueOnce(false);

        const onExit = vi.fn();

        renderWithConfirm(
            <ScenarioEditor
                campaignId="c"
                page={page()}
                onExit={onExit}
            />
        );
        fireEvent.click(screen.getByRole('button', { name: 'Готово' }));
        expect(await screen.findByText(/Є незбережені зміни/)).toBeTruthy();
        expect(onExit).not.toHaveBeenCalled();
    });

    it('«Готово» з незбереженими змінами виходить після підтвердження', async () => {
        draft.flush.mockResolvedValueOnce(false);

        const onExit = vi.fn();

        renderWithConfirm(
            <ScenarioEditor
                campaignId="c"
                page={page()}
                onExit={onExit}
            />
        );
        fireEvent.click(screen.getByRole('button', { name: 'Готово' }));
        fireEvent.click(await screen.findByRole('button', { name: 'Вийти' }));
        await waitFor(() => expect(onExit).toHaveBeenCalled());
    });
});

describe('ScenarioEditor: знайомство', () => {
    it('кнопка «Знайомство» вимкнена без активної клітинки', () => {
        renderWithConfirm(
            <ScenarioEditor
                campaignId="c"
                page={page()}
                onExit={vi.fn()}
            />
        );

        expect(
            screen.getByRole('button', { name: 'Знайомство' })
        ).toBeDisabled();
    });

    it('the handed-over finish asks before leaving when the flush fails', async () => {
        draft.flush.mockResolvedValueOnce(false);

        const onExit = vi.fn();

        const ready = vi.fn();

        renderWithConfirm(
            <ScenarioEditor
                campaignId="c"
                page={page()}
                onExit={onExit}
                onDraftReady={ready}
            />
        );

        const { finish } = ready.mock.calls[0][0] as {
            finish: () => Promise<void>;
        };

        let leaving: Promise<void>;

        act(() => {
            leaving = finish();
            void finish();
        });

        expect(
            await screen.findByText(
                'Є незбережені зміни. Вийти без збереження?'
            )
        ).toBeTruthy();
        expect(onExit).not.toHaveBeenCalled();
        expect(draft.flush).toHaveBeenCalledOnce();

        fireEvent.click(screen.getByRole('button', { name: 'Вийти' }));
        await act(() => leaving);

        expect(onExit).toHaveBeenCalledOnce();
    });
});

