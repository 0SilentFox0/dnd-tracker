// @vitest-environment happy-dom
import { useState } from 'react';
import {
    QueryClient,
    QueryClientProvider,
    useQueryClient,
} from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

vi.mock('@/lib/api/scenario', () => ({
    saveScenarioContent: vi.fn(async () => ({ version: 2 })),
    // the server bumps the version when a status change marks every section played
    updateScenarioMeta: vi.fn(async () => ({
        id: 'p1',
        kind: 'scene',
        title: 'Нова назва',
        status: 'played',
        version: 3,
    })),
    getScenarioPage: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

import { PagePanel } from '@/components/scenario/editor/inspector/PagePanel';
import { renderWithConfirm } from '@/components/ui/__tests__/uk-intl';
import * as api from '@/lib/api/scenario';
import {
    usePageForm,
    useScenarioDraft,
    useScenarioPage,
} from '@/lib/hooks/scenario';
import { scenarioKeys } from '@/lib/hooks/scenario/keys';
import type { ScenarioPage } from '@/types/campaign/scenario';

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
        legend: [{ kind: 'read', label: 'Вголос' }],
        sections: [{ id: 's1', title: 'Брама', played: false, rows: [] }],
    },
};

const report = vi.fn<(state: string, legend: string[]) => void>();

function Editor() {
    const { data: live = page } = useScenarioPage('c', 'p1');

    const draft = useScenarioDraft('c', page);

    const form = usePageForm(live, draft.content.legend);

    const [shown, setShown] = useState(true);

    const client = useQueryClient();

    report(
        draft.state,
        draft.content.legend.map((l) => l.label)
    );

    return (
        <>
            <button
                type="button"
                onClick={() =>
                    draft.setContent((c) => ({
                        ...c,
                        sections: [{ ...c.sections[0], title: 'Ворота' }],
                    }))
                }
            >
                dirty
            </button>
            <button
                type="button"
                onClick={() =>
                    client.setQueryData(scenarioKeys.page('c', 'p1'), {
                        ...live,
                        title: 'З сервера',
                    })
                }
            >
                server
            </button>
            <button type="button" onClick={() => setShown((v) => !v)}>
                drawer
            </button>
            {shown && (
                <PagePanel
                    campaignId="c"
                    page={live}
                    draft={draft}
                    form={form}
                />
            )}
        </>
    );
}

function Harness() {
    const [client] = useState(() => {
        const c = new QueryClient();

        c.setQueryDefaults(scenarioKeys.page('c', 'p1'), {
            staleTime: Infinity,
        });
        c.setQueryData(scenarioKeys.page('c', 'p1'), page);

        return c;
    });

    return (
        <QueryClientProvider client={client}>
            <Editor />
        </QueryClientProvider>
    );
}

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('page block of the inspector', () => {
    it('mounts the form only once opened', () => {
        renderWithConfirm(<Harness />);
        expect(screen.queryByLabelText('Назва *')).toBeNull();

        fireEvent.click(
            screen.getByRole('button', { name: 'Властивості сторінки' })
        );
        expect(screen.getByLabelText('Назва *')).toBeTruthy();
    });

    const open = () =>
        fireEvent.click(
            screen.getByRole('button', { name: 'Властивості сторінки' })
        );

    const press = (name: string) =>
        fireEvent.click(screen.getByRole('button', { name }));

    const title = () => screen.getByLabelText<HTMLInputElement>('Назва *');

    it('keeps typed values while the inspector is closed, resets on a server change', async () => {
        renderWithConfirm(<Harness />);
        open();
        fireEvent.change(title(), { target: { value: 'Чернетка' } });

        press('drawer');
        press('drawer');
        open();
        expect(title().value).toBe('Чернетка');

        press('server');
        await vi.waitFor(() => expect(title().value).toBe('З сервера'));
    });

    it('offers saving only after a change and drops a legend entry by its icon', () => {
        renderWithConfirm(<Harness />);
        open();

        const save = () =>
            screen.getByRole<HTMLButtonElement>('button', { name: 'Зберегти' });

        expect(save().disabled).toBe(true);

        press('Прибрати: Вголос');
        expect(screen.queryByLabelText('Підпис позначки')).toBeNull();
        expect(save().disabled).toBe(false);
    });

    it('saves the dirty draft first, then meta and legend, without a conflict', async () => {
        renderWithConfirm(<Harness />);
        fireEvent.click(
            screen.getByRole('button', { name: 'Властивості сторінки' })
        );
        fireEvent.click(screen.getByRole('button', { name: 'dirty' }));
        fireEvent.change(screen.getByLabelText('Назва *'), {
            target: { value: 'Нова назва' },
        });
        fireEvent.change(screen.getByLabelText('Підпис позначки'), {
            target: { value: 'Читати' },
        });

        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Зберегти' }));
        });

        const [save] = vi.mocked(api.saveScenarioContent).mock
            .invocationCallOrder;

        const [meta] = vi.mocked(api.updateScenarioMeta).mock
            .invocationCallOrder;

        expect(save).toBeLessThan(meta);
        expect(vi.mocked(api.updateScenarioMeta).mock.calls[0][2]).toMatchObject(
            { title: 'Нова назва' }
        );

        const [state, legend] = report.mock.calls.at(-1) ?? [];

        expect(legend).toEqual(['Читати']);
        expect(state).not.toBe('conflict');
    });

    it('typing while "played" is being saved is not a conflict', async () => {
        let reply = () => {};

        vi.mocked(api.updateScenarioMeta).mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    reply = () =>
                        resolve({
                            id: 'p1',
                            status: 'played',
                            version: 2,
                        } as never);
                })
        );
        renderWithConfirm(<Harness />);
        open();
        fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
        fireEvent.click(screen.getByRole('option', { name: 'Зіграно' }));
        await act(async () => press('Зберегти'));

        press('dirty');
        await act(async () => reply());

        expect(api.updateScenarioMeta).toHaveBeenCalledTimes(1);
        expect(report.mock.calls.at(-1)?.[0]).toBe('dirty');
    });
});
