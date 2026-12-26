// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { showKeys } from '../../keys';
import { useShowLiveDesk } from '../useShowLiveDesk';

import type { ShowState } from '@/types/media/show';

const api = vi.hoisted(() => ({
    sendShow: vi.fn(),
    postShowEphemeral: vi.fn(),
    getDeck: vi.fn(),
}));

vi.mock('@/lib/api/show', () => api);

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));

const layers = [
    { id: 'l1', type: 'drawing', start: 'manual', shapes: [] },
    { id: 'l2', type: 'image', start: 'manual', src: { kind: 'upload', url: 'u' } },
    {
        id: 'l3',
        type: 'effect',
        kind: 'lightning',
        start: 'manual',
        intensity: 3,
    },
];

const deck = {
    id: 'd1',
    slides: [{ id: 'sl1', imageUrl: 'x.png', layers }],
};

const show = {
    deckId: 'd1',
    slide: { id: 'sl1', imageUrl: 'x.png', layers: [layers[2]] },
} as unknown as ShowState;

const setup = (dm: boolean, s: ShowState = show) => {
    const queryClient = new QueryClient();

    queryClient.setQueryData(showKeys.deck('c1', 'd1'), deck);

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    );

    return renderHook(
        () =>
            useShowLiveDesk({
                campaignId: 'c1',
                show: s,
                dm,
                notify: vi.fn(),
            }),
        { wrapper }
    );
};

describe('useShowLiveDesk', () => {
    beforeEach(() => {
        api.sendShow.mockReset().mockResolvedValue({ show: null });
        api.postShowEphemeral.mockReset().mockResolvedValue(undefined);
        api.getDeck.mockReset();
    });

    it('Digit2 toggles the second row with the inverse of its state', async () => {
        const { result } = setup(true);

        expect(result.current.panel?.rows.map((r) => r.layer.id)).toEqual([
            'l1',
            'l3',
            'l2',
        ]);

        await act(async () => result.current.keys.Digit2());

        expect(api.sendShow).toHaveBeenCalledWith('c1', {
            action: 'layer',
            layerId: 'l3',
            on: false,
        });
    });

    it('KeyL toggles the laser on and off, surface follows the mode', () => {
        const { result } = setup(true);

        expect(result.current.surface).toBeNull();

        act(() => result.current.keys.KeyL());

        expect(result.current.bar?.mode).toBe('laser');
        expect(result.current.surface).not.toBeNull();

        act(() => result.current.keys.KeyL());

        expect(result.current.bar?.mode).toBeNull();
    });

    it('KeyX does nothing without ink and clears with it', async () => {
        const none = setup(true);

        await act(async () => none.result.current.keys.KeyX());

        expect(api.sendShow).not.toHaveBeenCalled();

        const withInk = setup(true, {
            ...show,
            live: { ink: [{ id: 'st1', color: 'gold', width: 'm', pts: [0, 0, 1, 1] }] },
        } as unknown as ShowState);

        await act(async () => withInk.result.current.keys.KeyX());

        expect(api.sendShow).toHaveBeenCalledWith('c1', { action: 'inkClear' });
    });

    it('is unavailable without an image or with the curtain', () => {
        const curtain = setup(true, { ...show, curtain: true } as ShowState);

        expect(curtain.result.current.bar?.available).toBe(false);

        const bare = setup(true, {
            deckId: 'd1',
            slide: { id: 'sl1' },
        } as unknown as ShowState);

        expect(bare.result.current.bar?.available).toBe(false);
    });

    it('L and M do not arm the tool while it is unavailable', () => {
        const { result } = setup(true, { ...show, curtain: true } as ShowState);

        act(() => result.current.keys.KeyL());
        act(() => result.current.keys.KeyM());
        expect(result.current.bar?.mode).toBeNull();
    });

    it('does not relay ephemeral events on an audience slide', () => {
        const { result } = setup(true, {
            ...show,
            slide: { ...show.slide, audience: ['u1'] },
        } as unknown as ShowState);

        act(() => result.current.panel?.strike('l3'));
        expect(api.postShowEphemeral).not.toHaveBeenCalled();
    });

    it('a player gets no bar, panel, surface or keys, but ephemeral strokes', () => {
        const { result } = setup(false);

        expect(result.current.bar).toBeUndefined();
        expect(result.current.panel).toBeUndefined();
        expect(result.current.surface).toBeNull();
        expect(result.current.keys).toEqual({});
        expect(result.current.stage).toBeUndefined();

        act(() =>
            result.current.onEphemeral({
                type: 'ink',
                slideId: 'sl1',
                strokeId: 'stroke-aaaa',
                i: 0,
                mode: 'laser',
                color: 'ember',
                width: 'm',
                pts: [0.1, 0.1, 0.2, 0.2],
            })
        );

        expect(result.current.stage?.ink.getSnapshot().strokes).toHaveLength(1);
    });

    it('a strike uses the lightning layer intensity, else 2', () => {
        const { result } = setup(false);

        act(() =>
            result.current.onEphemeral({
                type: 'strike',
                slideId: 'sl1',
                layerId: 'l3',
            })
        );

        expect(result.current.stage?.strike).toEqual({ n: 1, intensity: 3 });

        act(() =>
            result.current.onEphemeral({
                type: 'strike',
                slideId: 'sl1',
                layerId: 'gone',
            })
        );

        expect(result.current.stage?.strike).toEqual({ n: 2, intensity: 2 });
    });

    it('a render with nothing new keeps the stage, rows and keys', () => {
        const { result, rerender } = setup(true);

        act(() => result.current.onEphemeral({ type: 'strike', slideId: 'sl1', layerId: 'l3' }));

        const before = result.current;

        expect(before.stage).toMatchObject({ strike: { intensity: 3 } });
        rerender();

        expect(result.current.stage).toBe(before.stage);
        expect(result.current.keys).toBe(before.keys);
        expect(result.current.panel?.rows).toBe(before.panel?.rows);
        expect(result.current.ink).toBe(before.ink);
        expect(result.current.onEphemeral).toBe(before.onEphemeral);
    });

    it('the ink bar changes the mode and the colour', () => {
        const { result } = setup(true);

        act(() => result.current.bar?.setMode('marker'));
        act(() => result.current.bar?.setColor('azure'));

        expect(result.current.bar).toMatchObject({ mode: 'marker', color: 'azure', available: true, hasInk: false });
        expect(result.current.surface).not.toBeNull();

        act(() => result.current.keys.KeyM());
        expect(result.current.surface).toBeNull();
    });
});
