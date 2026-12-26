// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const renderPreview = vi.fn();

vi.mock('@/lib/utils/canvas/terrain/preview/preview', () => ({
    renderTerrainPreview: (...a: unknown[]) => renderPreview(...a),
    releaseTerrainPreview: () => undefined,
}));
vi.mock('@/lib/utils/common/async/idle', () => ({
    whenIdle: (fn: () => void) => {
        queueMicrotask(fn);

        return () => {};
    },
}));

import { GenerateTerrainDialog } from '../GenerateTerrainDialog';

import { render } from '@/components/ui/__tests__/uk-intl';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

const PREVIEW = { edge: 50, fallback: vi.fn() };

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

function setup(generate = vi.fn(async () => ({ scene: {}, masks: {} })), warm?: (style: string, cancelled: () => boolean) => void) {
    const onStop = vi.fn();

    const ui = (seedValue: number, busy = false) => (
        <GenerateTerrainDialog
            dialog={{
                open: true,
                onOpenChange: vi.fn(),
                onAccept: vi.fn(),
                onStop,
                generate: generate as never,
                initialSeed: () => seedValue,
            }}
            size={{ w: 100, h: 100 }}
            ns="terrain.world.generate"
            formId="f"
            busy={busy}
            preview={{ ...PREVIEW, warm }}
        />
    );

    return { ui, generate, onStop };
}

describe('GenerateTerrainDialog while the map is being generated', () => {
    const image = { width: 1, height: 1 } as ImageData;

    it('says so at once, offers to stop, and stops the preview that would delay the map', async () => {
        const signals: AbortSignal[] = [];

        const generate = vi.fn((_req: unknown, signal: AbortSignal) => new Promise<never>(() => void signals.push(signal)));

        const { ui, onStop } = setup(generate as never);

        const view = render(ui(1));

        await flush();

        expect(signals[0].aborted).toBe(false);

        view.rerender(ui(1, true));

        expect(screen.getByRole('status').textContent).toBe('Створюємо карту…');
        expect(signals[0].aborted).toBe(true);

        fireEvent.click(screen.getByRole('button', { name: 'Зупинити' }));

        expect(onStop).toHaveBeenCalledTimes(1);

        view.rerender(ui(1));
        await flush();

        expect(generate).toHaveBeenCalledTimes(2);
    });

    it('a finished preview is not drawn again after a stop', async () => {
        renderPreview.mockResolvedValue(image);

        const { ui, generate } = setup();

        const view = render(ui(1));

        await flush();
        view.rerender(ui(1, true));
        view.rerender(ui(1));
        await flush();

        expect(generate).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole('status')).toBeNull();
    });

    it('a failed preview does not load for ever', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        const { ui } = setup(vi.fn(async () => Promise.reject(new Error('boom'))) as never);

        render(ui(1));
        await flush();

        expect(screen.queryByRole('status')).toBeNull();
        expect(log).toHaveBeenCalled();

        log.mockRestore();
    });
});

describe('GenerateTerrainDialog preview', () => {
    it('warms the renderer beside the first map, once however many variants follow, and gives up with the dialog', async () => {
        const order: string[] = [];

        const warm = vi.fn((_style: string, _cancelled: () => boolean) => void order.push('warm'));

        const generate = vi.fn(() => {
            order.push('generate');

            return new Promise<never>(() => undefined);
        });

        const { ui } = setup(generate as never, warm);

        const view = render(ui(1));

        await flush();
        fireEvent.click(screen.getByRole('button', { name: 'Ще варіант' }));
        await flush();

        expect(order.filter((step) => step === 'warm')).toHaveLength(1);
        expect(order[0]).toBe('generate');

        const [style, cancelled] = warm.mock.calls[0];

        expect([style, cancelled()]).toEqual(['color', false]);

        view.unmount();

        expect(cancelled()).toBe(true);
    });

    it('shows the busy state until the render resolves', async () => {
        let resolve!: (i: ImageData) => void;

        renderPreview.mockReturnValue(new Promise<ImageData>((r) => (resolve = r)));

        const { ui } = setup();

        render(ui(1));
        await flush();

        expect(screen.getByRole('status')).toBeTruthy();

        await act(async () => resolve({ width: 1, height: 1 } as ImageData));

        expect(screen.queryByRole('status')).toBeNull();
    });

    it('back at the variant already shown there is nothing to wait for', async () => {
        renderPreview.mockResolvedValueOnce({ width: 1, height: 1 } as ImageData);
        renderPreview.mockReturnValue(new Promise<ImageData>(() => undefined));

        const { ui } = setup();

        render(ui(1));
        await flush();
        expect(screen.queryByRole('status')).toBeNull();

        const seed = screen.getByRole('spinbutton');

        fireEvent.change(seed, { target: { value: '2' } });
        await flush();
        expect(screen.getByRole('status')).toBeTruthy();

        fireEvent.change(seed, { target: { value: '1' } });
        await flush();
        expect(screen.queryByRole('status')).toBeNull();
    });

    it('ignores a render that resolves after the dialog unmounted', async () => {
        let resolve!: (i: ImageData) => void;

        renderPreview.mockReturnValue(new Promise<ImageData>((r) => (resolve = r)));

        const { ui } = setup();

        const view = render(ui(1));

        await flush();
        view.unmount();

        await act(async () => resolve({ width: 1, height: 1 } as ImageData));

        expect(screen.queryByRole('status')).toBeNull();
    });

    it('drops a late result after the seed changed', async () => {
        const resolvers: ((i: ImageData) => void)[] = [];

        renderPreview.mockImplementation(
            () => new Promise<ImageData>((r) => resolvers.push(r))
        );

        const put = vi.fn();

        const ctx = { putImageData: put };

        const spy = vi
            .spyOn(HTMLCanvasElement.prototype, 'getContext')
            .mockReturnValue(ctx as never);

        let n = 0;

        const { ui } = setup();

        const ui2 = ui(0);

        render({
            ...ui2,
            props: { ...ui2.props, dialog: { ...ui2.props.dialog, initialSeed: () => ++n } },
        });

        await flush();
        fireEvent.click(screen.getByRole('button', { name: 'Ще варіант' }));
        await flush();

        const stale = { width: 1, height: 1, tag: 'stale' } as unknown as ImageData;

        await act(async () => resolvers[0](stale));

        expect(put).not.toHaveBeenCalledWith(stale, 0, 0);

        spy.mockRestore();
    });
});
