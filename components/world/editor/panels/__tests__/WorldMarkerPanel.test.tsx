// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WorldMarkerPanel } from '../WorldMarkerPanel';

import { renderWithConfirm } from '@/components/ui/__tests__/uk-intl';
import { WorldEditorContext } from '@/components/world/editor/WorldEditorContext';
import { TerrainEntryHostProvider } from '@/lib/hooks/terrain-location';
import type { WorldEditorCtx } from '@/lib/hooks/world';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import type { WorldMarker } from '@/types/campaign/world';

enableRealIntl();

const update = vi.fn();

const remove = vi.fn();

const removeMap = vi.fn();

const marker = (over: Partial<WorldMarker>): WorldMarker => ({
    id: 'k1',
    mapId: 'm1',
    kind: 'point',
    x: 0.5,
    y: 0.5,
    polygon: null,
    name: 'Місто',
    icon: 'city',
    color: null,
    dmNote: null,
    description: null,
    alwaysVisible: false,
    sortOrder: 0,
    childMapId: null,
    layerId: null,
    labelMode: null,
    fillOpacity: null,
    ...over,
});

const renderPanel = (m: WorldMarker) => {
    const ctx = {
        campaignId: 'c1',
        detail: { map: { id: 'm1' }, markers: [m] },
        maps: [
            { id: 'm1', name: 'Світ', parentMapId: null },
            { id: 'm2', name: 'Печера', parentMapId: 'm1' },
        ],
        selectedId: m.id,
        select: vi.fn(),
        openMap: vi.fn(),
        tool: 'select',
        setTool: vi.fn(),
        redrawId: null,
        redraw: vi.fn(),
        editor: {
            marker: {
                update: { mutateOk: update },
                remove: { mutateOk: remove },
            },
            map: {
                create: { isPending: false },
                move: { mutateOk: vi.fn() },
                remove: { mutateOk: removeMap },
            },
        },
    } as unknown as WorldEditorCtx;

    return renderWithConfirm(
        <QueryClientProvider client={new QueryClient()}>
            <WorldEditorContext.Provider value={ctx}>
                <TerrainEntryHostProvider>
                    <WorldMarkerPanel />
                </TerrainEntryHostProvider>
            </WorldEditorContext.Provider>
        </QueryClientProvider>
    );
};

beforeEach(() => {
    vi.stubGlobal('matchMedia', (q: string) => ({
        matches: false,
        media: q,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    }));
    remove.mockResolvedValue(true);
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/components/world/editor/MoveMapMenu', () => ({
    MoveMapMenu: ({ map }: { map: { id: string } }) => (
        <span>move-menu:{map.id}</span>
    ),
}));

describe('WorldMarkerPanel', () => {
    it('child map section offers move and delete', async () => {
        removeMap.mockResolvedValue(true);

        renderPanel(marker({ childMapId: 'm2' }));

        expect(screen.getByText('move-menu:m2')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Видалити карту' }));
        await screen.findByText(/Карту буде видалено з усім вмістом/);
        fireEvent.click(
            screen.getAllByRole('button', { name: 'Видалити' }).at(-1)!
        );

        await waitFor(() => expect(removeMap).toHaveBeenCalledWith('m2'));
    });

    it('goes from the basics to the notes, the nested map and the deletion', () => {
        renderPanel(marker({}));

        const order = [
            screen.getByRole('heading', { name: 'Основне' }),
            screen.getByLabelText('Назва'),
            screen.getByLabelText('Опис'),
            screen.getByRole('button', { name: 'Замок' }),
            screen.getAllByLabelText('Колір точки')[0],
            screen.getByText('Відома локація'),
            screen.getByRole('heading', { name: 'Для майстра' }),
            screen.getByLabelText('Нотатка ДМ'),
            screen.getByRole('heading', { name: 'Нотатки гравців' }),
            screen.getByRole('heading', { name: 'Вкладена карта' }),
            screen.getByRole('button', { name: 'Видалити' }),
        ];

        order
            .slice(1)
            .forEach((el, i) =>
                expect(
                    order[i].compareDocumentPosition(el) &
                        Node.DOCUMENT_POSITION_FOLLOWING,
                    `${el.textContent || el.getAttribute('aria-label')}`
                ).toBeTruthy()
            );
    });

    it('saves the name on blur', () => {
        renderPanel(marker({}));

        const input = screen.getByLabelText('Назва');

        fireEvent.change(input, { target: { value: 'Столиця' } });
        fireEvent.blur(input);

        expect(update).toHaveBeenCalledWith({
            id: 'k1',
            data: { name: 'Столиця' },
        });
    });

    it('saves the description on blur and offers a colour for points', () => {
        renderPanel(marker({}));

        const area = screen.getByLabelText('Опис');

        fireEvent.change(area, { target: { value: 'Торгове місто' } });
        fireEvent.blur(area);

        expect(update).toHaveBeenCalledWith({
            id: 'k1',
            data: { description: 'Торгове місто' },
        });
        expect(screen.getAllByLabelText('Колір точки').length).toBeGreaterThan(
            0
        );
    });

    it('warns about nested maps and does not delete without confirmation', async () => {
        renderPanel(marker({ childMapId: 'm2' }));

        fireEvent.click(screen.getByRole('button', { name: 'Видалити' }));

        expect(await screen.findByText(/вкладені карти/)).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Скасувати' }));
        await waitFor(() =>
            expect(screen.queryByText(/вкладені карти/)).toBeNull()
        );

        expect(remove).not.toHaveBeenCalled();
    });

    it('picks the icon from a button grid and groups fields into sections', () => {
        renderPanel(marker({ icon: 'city' }));

        expect(screen.getByRole('heading', { name: 'Основне' })).toBeTruthy();
        expect(
            screen.getByRole('heading', { name: 'Для майстра' })
        ).toBeTruthy();
        expect(
            screen.getByRole('heading', { name: 'Вкладена карта' })
        ).toBeTruthy();
        expect(
            screen
                .getByRole('button', { name: 'Місто' })
                .getAttribute('aria-pressed')
        ).toBe('true');

        fireEvent.click(screen.getByRole('button', { name: 'Замок' }));

        expect(update).toHaveBeenCalledWith({
            id: 'k1',
            data: { icon: 'castle' },
        });
    });

    it('shows the colour only for zones', () => {
        renderPanel(marker({ kind: 'point' }));

        expect(screen.queryByLabelText('Колір зони')).toBeNull();

        cleanup();
        renderPanel(
            marker({
                kind: 'zone',
                polygon: [
                    [0, 0],
                    [1, 0],
                    [1, 1],
                    [0, 0],
                ],
                icon: null,
            })
        );

        expect(screen.getByLabelText('Колір зони')).toBeTruthy();
    });

    it('flushes the pending colour save on unmount', () => {
        vi.useFakeTimers();

        const { unmount } = renderPanel(
            marker({
                kind: 'zone',
                polygon: [
                    [0, 0],
                    [1, 0],
                    [1, 1],
                    [0, 0],
                ],
                icon: null,
            })
        );

        fireEvent.change(screen.getByLabelText('Колір зони'), {
            target: { value: '#112233' },
        });

        expect(update).not.toHaveBeenCalled();

        unmount();

        expect(update).toHaveBeenCalledWith({
            id: 'k1',
            data: { color: '#112233' },
        });

        vi.advanceTimersByTime(1000);

        expect(update).toHaveBeenCalledTimes(1);
        vi.useRealTimers();
    });
});
