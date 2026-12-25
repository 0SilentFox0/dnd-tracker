// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NewWorldMapDialog } from '../NewWorldMapDialog';

import { renderWithConfirm } from '@/components/ui/__tests__/uk-intl';
import { WorldEditorContext } from '@/components/world/editor/WorldEditorContext';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { TerrainEntryHostProvider } from '@/lib/hooks/terrain-location';
import type { WorldEditorCtx } from '@/lib/hooks/world';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

const upload = vi.fn();

const notify = vi.fn();

const hostStart = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/terrain-location', async (orig) => ({
    ...(await orig<object>()),
    useTerrainEntryHost: () => ({ start: hostStart, active: false }),
}));

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useNotify: () => notify,
}));

vi.mock('@/lib/hooks/world', async (orig) => ({
    ...(await orig<object>()),
    useWorldMapUpload: () => ({ upload, discard: vi.fn(), uploading: false }),
}));

const create = vi.fn();

const openMap = vi.fn();

const markerCreate = vi.fn();

const markerRemove = vi.fn();

const baseCtx = {
    campaignId: 'c1',
    detail: null,
    maps: [],
    selectedId: null,
    select: vi.fn(),
    openMap,
    tool: 'select',
    setTool: vi.fn(),
    editor: {
        map: { create: { mutateAsync: create, isPending: false } },
        marker: {
            create: { mutateAsync: markerCreate },
            remove: { mutateAsync: markerRemove },
        },
    },
};

const withRoot = {
    ...baseCtx,
    maps: [
        { id: 'root', parentMarkerId: null },
        { id: 'child', parentMarkerId: 'm2' },
    ],
    detail: {
        map: { id: 'root' },
        markers: [
            { id: 'm1', name: 'Місто', childMapId: null },
            { id: 'm2', name: 'Замок', childMapId: 'child' },
        ],
    },
};

let ctx = baseCtx as unknown as WorldEditorCtx;

const renderDialog = (parentMarker?: { id: string; name: string; icon?: string | null }) => {
    const onOpenChange = vi.fn();

    renderWithConfirm(
        <QueryClientProvider client={new QueryClient()}>
            <WorldEditorContext.Provider value={ctx}>
                <TerrainEntryHostProvider>
                    <NewWorldMapDialog
                        open
                        onOpenChange={onOpenChange}
                        parentMarker={parentMarker}
                    />
                </TerrainEntryHostProvider>
            </WorldEditorContext.Provider>
        </QueryClientProvider>
    );

    return onOpenChange;
};

// happy-dom does not wire form="…" submit buttons living outside the form
const submit = () =>
    fireEvent.submit(
        document.getElementById('new-world-map-form') as HTMLElement
    );

const pickFile = () =>
    fireEvent.change(screen.getByLabelText(/Картинка/), {
        target: { files: [new File(['x'], 'm.webp', { type: 'image/webp' })] },
    });

beforeEach(() => {
    vi.stubGlobal('matchMedia', (q: string) => ({
        matches: false,
        media: q,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    }));
    upload.mockResolvedValue({
        imageUrl: 'https://x/m.webp',
        width: 800,
        height: 600,
    });
    create.mockResolvedValue({ id: 'new' });
});

const useRoot = () => {
    ctx = withRoot as unknown as WorldEditorCtx;
};

afterEach(() => {
    ctx = baseCtx as unknown as WorldEditorCtx;
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
});

describe('NewWorldMapDialog', () => {
    it('renders without Radix a11y warnings, a native file input label or an empty footer block', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});

        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

        renderDialog();

        expect(error).not.toHaveBeenCalled();
        expect(warn).not.toHaveBeenCalled();
        expect(screen.queryByText(/Choose File/i)).toBeNull();
        expect(screen.getByText(/JPG, PNG або WebP/)).toBeTruthy();
    });

    it('accepts a dropped image and rejects other files', () => {
        renderDialog();

        const zone = screen
            .getByText(/Перетягніть картинку/)
            .closest('label') as HTMLElement;

        fireEvent.drop(zone, {
            dataTransfer: {
                files: [new File(['x'], 'notes.txt', { type: 'text/plain' })],
            },
        });

        expect(screen.getByText(/Оберіть картинку у форматі/)).toBeTruthy();

        fireEvent.drop(zone, {
            dataTransfer: {
                files: [new File(['x'], 'world.png', { type: 'image/png' })],
            },
        });

        expect(screen.getByText('world.png')).toBeTruthy();
        expect(screen.queryByText(/Оберіть картинку у форматі/)).toBeNull();
    });

    it('shows WORLD_ROOT_EXISTS (409) in the name field', async () => {
        create.mockRejectedValue(new Error(API_ERRORS.WORLD_ROOT_EXISTS));

        renderDialog();
        fireEvent.change(screen.getByLabelText(/Назва/), {
            target: { value: 'Світ' },
        });
        pickFile();
        submit();

        expect(
            await screen.findByText(API_ERRORS.WORLD_ROOT_EXISTS)
        ).toBeTruthy();
    });

    it('blocks submit until a file is chosen', () => {
        renderDialog({ id: 'm1', name: 'Місто' });

        expect(
            (
                screen.getByRole('button', {
                    name: 'Створити',
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true);
        expect((screen.getByLabelText(/Назва/) as HTMLInputElement).value).toBe(
            'Місто'
        );
    });

    it('uploads, then creates under the parent marker and opens the new map', async () => {
        const onOpenChange = renderDialog({ id: 'm1', name: 'Місто' });

        pickFile();
        submit();

        await waitFor(() => expect(openMap).toHaveBeenCalledWith('new'));
        expect(create).toHaveBeenCalledWith({
            name: 'Місто',
            imageUrl: 'https://x/m.webp',
            width: 800,
            height: 600,
            parentMarkerId: 'm1',
        });
        expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('notifies and stays open when the upload fails', async () => {
        upload.mockRejectedValue(new Error('Завеликий файл'));

        const onOpenChange = renderDialog();

        fireEvent.change(screen.getByLabelText(/Назва/), {
            target: { value: 'Світ' },
        });
        pickFile();
        submit();

        await waitFor(() =>
            expect(notify).toHaveBeenCalledWith('Завеликий файл')
        );
        expect(create).not.toHaveBeenCalled();
        expect(onOpenChange).not.toHaveBeenCalledWith(false);
    });

    it('without a root there is no attach select', () => {
        renderDialog();

        expect(screen.queryByText('Прикріпити до')).toBeNull();
    });

    describe('nested map kind', () => {
        const start = async (icon: string | null) => {
            renderDialog({ id: 'mk', name: 'Точка', icon });
            fireEvent.click(screen.getByRole('button', { name: 'Намалювати' }));
            await waitFor(() => expect(hostStart).toHaveBeenCalled());

            return hostStart.mock.calls[0][0];
        };

        it('a settlement marker defaults to Settlement', async () => {
            expect(screen.queryByRole('radio', { name: 'Регіон' })).toBeNull();
            expect(await start('city')).toMatchObject({ nested: true, mode: 'location' });
            expect(screen.getByRole('radio', { name: 'Поселення' }).getAttribute('aria-checked')).toBe('true');
        });

        it('another marker defaults to Region and the user can switch to Settlement', async () => {
            renderDialog({ id: 'mk', name: 'Точка', icon: 'dungeon' });

            expect(screen.getByRole('radio', { name: 'Регіон' }).getAttribute('aria-checked')).toBe('true');

            fireEvent.click(screen.getByRole('radio', { name: 'Поселення' }));
            fireEvent.click(screen.getByRole('button', { name: 'Згенерувати поселення' }));
            await waitFor(() => expect(hostStart).toHaveBeenCalled());

            expect(hostStart.mock.calls[0][0]).toMatchObject({ mode: 'location' });
        });

        it('shows no toggle for a root map', () => {
            renderDialog();

            expect(screen.queryByRole('radio', { name: 'Регіон' })).toBeNull();
        });
    });

    describe('with a root map', () => {
        beforeEach(() => {
            useRoot();
            markerCreate.mockResolvedValue({ id: 'pt' });
            markerRemove.mockResolvedValue({});
        });

        it('shows the select with only free markers and "new point" by default', async () => {
            renderDialog();

            expect(screen.getByText('Прикріпити до')).toBeTruthy();

            fireEvent.click(screen.getByRole('combobox'));

            expect(await screen.findByRole('option', { name: 'Місто' })).toBeTruthy();
            expect(screen.queryByRole('option', { name: 'Замок' })).toBeNull();
            expect(screen.getByRole('option', { name: 'Нова точка на цій карті' })).toBeTruthy();
        });

        it('Paint creates a point and starts a world flow under it', async () => {
            renderDialog();
            fireEvent.change(screen.getByLabelText(/Назва/), { target: { value: 'Острів' } });
            fireEvent.click(screen.getByRole('button', { name: "Намалювати" }));

            await waitFor(() => expect(hostStart).toHaveBeenCalled());

            expect(markerCreate).toHaveBeenCalledWith({
                mapId: 'root',
                kind: 'point',
                x: 0.5,
                y: 0.5,
                name: 'Острів',
            });

            const [args, kind] = hostStart.mock.calls[0];

            expect(kind).toBe('paint');
            expect(args).toMatchObject({ nested: false, mode: 'world', parentMarkerId: 'pt' });

            args.onClosed(null);

            expect(markerRemove).toHaveBeenCalledWith('pt');
        });

        it('upload path attaches to the chosen existing marker', async () => {
            renderDialog();
            fireEvent.change(screen.getByLabelText(/Назва/), { target: { value: 'Острів' } });
            fireEvent.click(screen.getByRole('combobox'));
            fireEvent.click(await screen.findByRole('option', { name: 'Місто' }));
            pickFile();
            submit();

            await waitFor(() => expect(openMap).toHaveBeenCalledWith('new'));

            expect(markerCreate).not.toHaveBeenCalled();
            expect(create).toHaveBeenCalledWith(expect.objectContaining({ parentMarkerId: 'm1' }));
        });

        it('a second submit while the point is being made uploads nothing', async () => {
            markerCreate.mockReturnValue(new Promise(() => {}));
            renderDialog();
            fireEvent.change(screen.getByLabelText(/Назва/), { target: { value: 'Острів' } });
            pickFile();
            submit();
            await waitFor(() => expect(markerCreate).toHaveBeenCalled());
            submit();

            expect(upload).toHaveBeenCalledTimes(1);
            expect(markerCreate).toHaveBeenCalledTimes(1);
        });

        it('removes the just-created point when map creation fails', async () => {
            create.mockRejectedValue(new Error('x'));
            renderDialog();
            fireEvent.change(screen.getByLabelText(/Назва/), { target: { value: 'Острів' } });
            pickFile();
            submit();

            await waitFor(() => expect(markerRemove).toHaveBeenCalledWith('pt'));
        });
    });
});
