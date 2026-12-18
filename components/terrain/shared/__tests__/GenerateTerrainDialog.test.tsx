// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const renderPreview = vi.fn();

vi.mock('@/lib/utils/canvas/terrain/preview', () => ({
    renderTerrainPreview: (...a: unknown[]) => renderPreview(...a),
}));
vi.mock('@/lib/utils/common/idle', () => ({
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

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

function setup(generate = vi.fn(async () => ({ scene: {}, masks: {} }))) {
    const ui = (seedValue: number) => (
        <GenerateTerrainDialog
            dialog={{
                open: true,
                onOpenChange: vi.fn(),
                onAccept: vi.fn(),
                generate: generate as never,
                initialSeed: () => seedValue,
            }}
            size={{ w: 100, h: 100 }}
            ns="terrain.world.generate"
            formId="f"
            preview={{ edge: 50, fallback: vi.fn() }}
        />
    );

    return { ui, generate };
}

describe('GenerateTerrainDialog preview', () => {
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
