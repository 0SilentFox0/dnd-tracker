// @vitest-environment happy-dom
import { type ComponentProps, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/api/scenario', () => ({
    saveScenarioContent: vi.fn(async () => ({ version: 2 })),
    getScenarioPage: vi.fn(),
}));
vi.mock('@/lib/hooks/scenario', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/scenario')>()),
    useMentionSearch: () => async () => [],
    useAutoMentionIndex: () => ({ index: null, refresh: () => {} }),
    useScenarioPage: () => ({ data: undefined }),
}));
vi.mock('@/components/scenario/editor/rows/RowBindings', () => ({
    RowBindings: () => null,
}));
vi.mock('@/components/scenario/editor/rich-text/RichTextEditor', () => ({
    RichTextEditor: () => null,
}));

import ScenarioEditor from '@/components/scenario/editor';
import { renderWithConfirm } from '@/components/ui/__tests__/uk-intl';
import { SideSheet } from '@/components/ui/side-sheet';
import { ApiError } from '@/lib/api/client';
import * as api from '@/lib/api/scenario';
import { NO_EDITOR_SLOTS, useEditorSlots } from '@/lib/hooks/scenario';
import { releaseSectionPin } from '@/lib/utils/scenario/sections/section-pin';
import type { ScenarioPage } from '@/types/campaign/scenario';

const section = (id: string, title: string) => ({
    id,
    title,
    played: false,
    rows: [
        {
            id: `r-${id}`,
            story: { type: 'doc' as const, content: [] },
            notes: { type: 'doc' as const, content: [] },
        },
    ],
});

const page: ScenarioPage = {
    id: 'p1',
    kind: 'scene',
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
        sections: [section('s1', 'Брама'), section('s2', 'Собор')],
    },
};

const onPick = vi.fn();

const onExit = vi.fn();

type DraftReady = ComponentProps<typeof ScenarioEditor>['onDraftReady'];

function Harness({
    drawer,
    onDraftReady,
}: {
    drawer: boolean;
    onDraftReady?: DraftReady;
}) {
    const { slots, attach } = useEditorSlots();

    const {
        bar: attachBar,
        sections: attachSections,
        inspector: attachInspector,
    } = attach;

    const [open, setOpen] = useState(true);

    const list = <div ref={attachSections} />;

    return (
        <>
            {drawer ? (
                <SideSheet
                    workbench
                    open={open}
                    onOpenChange={setOpen}
                    title="Сцени"
                    closeLabel="Закрити панель"
                >
                    {list}
                </SideSheet>
            ) : (
                open && list
            )}
            <button type="button" onClick={() => setOpen((o) => !o)}>
                toggle
            </button>
            <div ref={attachBar} />
            <div ref={attachInspector} />
            <ScenarioEditor
                campaignId="c"
                page={page}
                onExit={onExit}
                desk={{ slots, sceneOrder: 3, onPickSection: onPick }}
                onDraftReady={onDraftReady}
            />
        </>
    );
}

const mount = (drawer = false, onDraftReady?: DraftReady) =>
    renderWithConfirm(
        <QueryClientProvider client={new QueryClient()}>
            <Harness drawer={drawer} onDraftReady={onDraftReady} />
        </QueryClientProvider>
    );

const items = () =>
    [...document.querySelectorAll<HTMLElement>('[data-sec]')].map(
        (el) => el.textContent
    );

const item = (id: string) =>
    document.querySelector(`[data-sec="${id}"]`) as HTMLElement;

const inspected = () =>
    screen.getByTestId('scenario-inspector').getAttribute('data-section');

const add = () =>
    fireEvent.click(document.querySelector('.sd-addline') as HTMLElement);

afterEach(async () => {
    cleanup();
    releaseSectionPin();
    // closing dialogs hand focus back on a timer; let it run before the next mount
    await new Promise((r) => setTimeout(r, 0));
    vi.clearAllMocks();
});

describe('ScenarioEditor desk slots', () => {
    it('lists a new section before autosave, inspects it and focuses its title', () => {
        mount();
        add();

        expect(items()).toEqual(['3.1Брама', '3.2Собор', '3.3Новий розділ']);
        expect(api.saveScenarioContent).not.toHaveBeenCalled();
        expect((document.activeElement as HTMLInputElement).value).toBe(
            'Новий розділ'
        );
        expect(item('s1').getAttribute('aria-current')).toBeNull();
        expect(onPick).toHaveBeenCalledWith(inspected());
    });

    it('does not steal focus back to the new title on later edits', () => {
        mount();
        add();

        const added = document.activeElement as HTMLInputElement;

        const other = screen.getByDisplayValue('Брама') as HTMLInputElement;

        act(() => other.focus());
        fireEvent.change(other, { target: { value: 'Ворота' } });

        expect(document.activeElement).toBe(other);
        expect(added.isConnected).toBe(true);
    });

    it('rows can be scrolled to by id', () => {
        mount();

        expect(document.getElementById('row-r-s1')?.className).toBe('row');
    });

    it('Alt+Down reorders and keeps focus on the moved item', () => {
        mount();
        item('s1').focus();

        fireEvent.keyDown(item('s1'), { key: 'ArrowDown', altKey: true });

        expect(items()).toEqual(['3.1Собор', '3.2Брама']);
        expect(document.activeElement).toBe(item('s1'));
    });

    it('a click in the list and a title focus change the inspected section', () => {
        mount();
        fireEvent.click(item('s2'));
        expect(inspected()).toBe('s2');
        expect(onPick).toHaveBeenCalledWith('s2');

        act(() => screen.getAllByDisplayValue('Брама')[0].focus());
        expect(inspected()).toBe('s1');
    });

    it('moves to the nearest section when the inspected one is removed', async () => {
        mount();
        fireEvent.click(item('s1'));

        fireEvent.click(
            screen.getByRole('button', { name: 'Видалити розділ: Брама' })
        );

        const confirm = await screen.findByRole('button', { name: 'Видалити' });

        await act(async () => {
            fireEvent.click(confirm);
        });

        expect(inspected()).toBe('s2');
    });

    it('keeps the draft when the slot goes away', () => {
        mount();
        add();

        fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
        expect(items()).toEqual([]);

        fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
        expect(items()).toHaveLength(3);
    });

    it('a press inside the portaled list does not dismiss the drawer', async () => {
        mount(true);
        // Radix starts watching outside presses on the next tick
        await act(() => new Promise((r) => setTimeout(r, 10)));

        fireEvent.pointerDown(item('s2'));
        fireEvent.click(item('s2'));
        await act(() => new Promise((r) => setTimeout(r, 10)));

        expect(screen.getByRole('dialog')).toBeTruthy();
        expect(items()).toHaveLength(2);
    });

    it('renders with every slot empty', () => {
        renderWithConfirm(
            <QueryClientProvider client={new QueryClient()}>
                <ScenarioEditor
                    campaignId="c"
                    page={page}
                    onExit={vi.fn()}
                    desk={{ slots: NO_EDITOR_SLOTS }}
                />
            </QueryClientProvider>
        );

        expect(screen.queryByTestId('scenario-inspector')).toBeNull();
        expect(items()).toEqual([]);
    });

    it('asks before leaving with unsaved page fields', async () => {
        mount();
        fireEvent.click(
            screen.getByRole('button', { name: 'Властивості сторінки' })
        );
        fireEvent.change(screen.getByLabelText('Назва *'), {
            target: { value: 'Інша назва' },
        });

        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Готово' }));
        });

        expect(
            screen.getByText('Є незбережені зміни. Вийти без збереження?')
        ).toBeTruthy();
        expect(onExit).not.toHaveBeenCalled();
    });

    it('a link asks before leaving with unsaved page fields', async () => {
        mount();
        fireEvent.click(
            screen.getByRole('button', { name: 'Властивості сторінки' })
        );
        fireEvent.change(screen.getByLabelText('Назва *'), {
            target: { value: 'Інша назва' },
        });

        const link = document.createElement('a');

        link.href = '/campaigns/c1';
        document.body.append(link);

        let followed = true;

        await act(async () => {
            followed = fireEvent.click(link);
        });
        link.remove();

        expect(followed).toBe(false);
        expect(screen.getByRole('alertdialog')).toBeTruthy();
    });

    it('leaving without saving through "done" drops the text for good', async () => {
        vi.mocked(api.saveScenarioContent).mockRejectedValue(
            new ApiError('x', 500, '/x')
        );

        let finish = async () => {};

        const { unmount } = mount(false, (draft) => {
            finish = draft.finish ?? finish;
        });

        add();
        act(() => void finish());
        fireEvent.click(await screen.findByRole('button', { name: 'Вийти' }));
        await vi.waitFor(() => expect(onExit).toHaveBeenCalledOnce());
        expect(api.saveScenarioContent).toHaveBeenCalledOnce();

        unmount();
        await act(async () => {});
        expect(api.saveScenarioContent).toHaveBeenCalledOnce();
    });
});
