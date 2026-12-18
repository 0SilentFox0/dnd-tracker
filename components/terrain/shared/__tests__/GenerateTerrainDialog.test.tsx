// @vitest-environment happy-dom
import { act, cleanup, screen } from '@testing-library/react';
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
});
