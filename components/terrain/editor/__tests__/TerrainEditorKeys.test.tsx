// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TerrainEditor } from '../TerrainEditor';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { putTerrainScene } from '@/lib/api/terrain';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { emptyScene } from '@/lib/utils/terrain/scene';

enableRealIntl();

const renderer = vi.hoisted(() => ({
    warm: () => Promise.resolve(),
    setScene: vi.fn(),
    setSettlementLabels: vi.fn(),
    uploadMasks: vi.fn(),
    hasMasks: vi.fn(() => false),
    setStamps: vi.fn(),
    draw: vi.fn(),
    settle: vi.fn(),
    painted: () => Promise.resolve(),
    settleAsync: vi.fn(async (onReady: () => void) => onReady()),
    animated: false,
    dispose: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock('@/lib/utils/canvas/terrain/renderer', () => ({ createTerrainRenderer: () => renderer }));

vi.mock('@/lib/api/terrain', () => ({
    getTerrainScene: vi.fn(),
    putTerrainScene: vi.fn(),
    postTerrainBake: vi.fn(),
    uploadTerrainImage: vi.fn(),
    uploadTerrainMask: vi.fn(async () => 'mask-url'),
}));

vi.mock('@/lib/utils/common/browser/image-decode', () => ({ loadImage: () => Promise.reject(new Error('no network')) }));

const scene = emptyScene('world', { w: 100, h: 100 }, 'color', 1, 'grass');

const KEYS: [string, KeyboardEventInit?][] = [
    ['s'],
    ['E'],
    ['w'],
    ['b'],
    ['b', { ctrlKey: true }],
    [']'],
    [']'],
    ['['],
    ['1'],
    ['0'],
    ['1', { altKey: true }],
    ['y'],
    ['Y'],
    ['?'],
    ['?'],
    ['z'],
    ['z', { ctrlKey: true }],
    ['z', { metaKey: true }],
    ['Z', { metaKey: true, shiftKey: true }],
    ['r'],
    ['Escape'],
    ['Escape', { ctrlKey: true }],
];

describe('TerrainEditor keys', () => {
    beforeEach(() => {
        vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 100, height: 100 } as DOMRect);
        // every request hangs: a save keeps the editor locked
        vi.mocked(putTerrainScene).mockReturnValue(new Promise(() => undefined));
    });

    afterEach(() => {
        cleanup();
        localStorage.clear();
        vi.restoreAllMocks();
    });

    for (const [name, mount, locked] of [
        ['free', {}, false],
        ['locked by a save', {}, true],
        ['with a style panel and another set of tools', { stylePanel: 'style', coreHotkeys: { stamp: 'R' }, coreTools: ['stamp', 'eraser'] }, false],
    ] as const) {
        it(name, async () => {
            const onClose = vi.fn();

            const onKey = vi.fn(() => false);

            await renderWithIntl(
                <QueryClientProvider client={new QueryClient()}>
                    <ConfirmProvider>
                        <TerrainEditor
                            owner={{ kind: 'world', campaignId: 'c', mapId: 'm' }}
                            mode="world"
                            initialScene={scene}
                            onClose={onClose}
                            mount={{
                                ...mount,
                                coreTools: 'coreTools' in mount ? [...mount.coreTools] : undefined,
                                onKey,
                                extraTools: [{ id: 'wall', icon: () => null, hotkey: 'W', labelKey: 'tools.material.name', group: 'lines', onPointer: vi.fn() }],
                                // shows the brush and the tool of the api
                                overlay: (api, { scale }) => <i data-testid="api">{`${api.tool} ${scale.toFixed(3)}`}</i>,
                            }}
                        />
                    </ConfirmProvider>
                </QueryClientProvider>,
                { locale: 'en', namespaces: ['common', 'validation', 'terrain'] }
            );

            const canvas = document.querySelector('canvas') as HTMLCanvasElement;

            const settle = () => act(async () => void (await new Promise((done) => setTimeout(done, 5))));

            for (const x of [30, 60]) {
                fireEvent.pointerDown(canvas, { clientX: x, clientY: 50, buttons: 1 });
                fireEvent.pointerUp(canvas, { clientX: x, clientY: 50 });
            }

            if (locked) fireEvent.click(screen.getByRole('button', { name: 'Save' }));

            await settle();

            const state = () => {
                const brush = screen.queryAllByRole('slider', { hidden: true }).map((el) => el.getAttribute('aria-valuenow') ?? (el as HTMLInputElement).value);

                return [
                    screen.getByTestId('api').textContent,
                    `brush ${brush.join()}`,
                    `undo ${!screen.getByRole<HTMLButtonElement>('button', { name: 'Undo', hidden: true }).disabled}`,
                    `redo ${!screen.getByRole<HTMLButtonElement>('button', { name: 'Redo', hidden: true }).disabled}`,
                    `style ${screen.queryAllByText('style').length}`,
                    `dialogs ${document.querySelectorAll('[role=dialog],[role=alertdialog]').length}`,
                    `closed ${onClose.mock.calls.length}`,
                ].join(' | ');
            };

            const steps: unknown[] = [['start', state()]];

            for (const [key, init] of KEYS) {
                onKey.mockClear();

                const swallowed = !fireEvent.keyDown(window, { key, ...init });

                await settle();
                steps.push([key, init ?? null, swallowed, onKey.mock.calls.length, state()]);
            }

            expect(steps).toMatchSnapshot();
        });
    }
});
