// @vitest-environment happy-dom
import { Profiler, type ReactNode, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useShowLiveDesk } from '../useShowLiveDesk';

import { LiveInkSvg } from '@/components/show/face/LiveInkSvg';
import type { ShowState } from '@/types/media/show';
import type { ShowEphemeral } from '@/types/media/show-layers';

vi.mock('@/lib/api/show', () => ({
    sendShow: vi.fn(),
    postShowEphemeral: vi.fn(),
    getDeck: vi.fn(),
}));

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));

vi.mock('@/lib/utils/canvas/ticker', () => ({
    subscribe: () => () => undefined,
}));

const show = {
    deckId: 'd1',
    slide: { id: 'sl1', imageUrl: 'x.png', layers: [] },
} as unknown as ShowState;

const chunk = (
    i: number,
    over: Partial<Extract<ShowEphemeral, { type: 'ink' }>> = {}
): ShowEphemeral => ({
    type: 'ink',
    slideId: 'sl1',
    strokeId: 'stroke-aaaa',
    i,
    mode: 'laser',
    color: 'ember',
    width: 'm',
    pts: [0.1, 0.1, 0.2, 0.2],
    ...over,
});

const count = { harness: 0, ink: 0 };

const box = {} as { desk: ReturnType<typeof useShowLiveDesk> };

function Harness({ dm }: { dm: boolean }) {
    const desk = useShowLiveDesk({
        campaignId: 'c1',
        show,
        dm,
        notify: () => undefined,
    });

    useEffect(() => {
        box.desk = desk;
        count.harness++;
    });

    return (
        <Profiler id="ink" onRender={() => void count.ink++}>
            <LiveInkSvg
                ink={{ stored: desk.stage?.stored ?? [], ink: desk.ink }}
                aspect={2}
                motion={{ stretch: true }}
            />
        </Profiler>
    );
}

const mount = (dm: boolean) => {
    const wrapper = (children: ReactNode) => (
        <QueryClientProvider client={new QueryClient()}>
            {children}
        </QueryClientProvider>
    );

    render(wrapper(<Harness dm={dm} />));
};

const reset = () => {
    count.harness = 0;
    count.ink = 0;
};

afterEach(() => {
    cleanup();
    reset();
});

describe('ephemeral ink render isolation', () => {
    it('player: chunks 2..N re-render only LiveInkSvg, once per chunk', () => {
        mount(false);

        act(() => box.desk.onEphemeral(chunk(0)));
        expect(count.harness).toBeGreaterThan(0);

        reset();

        for (let i = 1; i <= 4; i++) act(() => box.desk.onEphemeral(chunk(i)));

        expect(count.harness).toBe(0);
        expect(count.ink).toBe(4);

        reset();
        act(() => box.desk.onEphemeral(chunk(0, { slideId: 'other' })));
        expect(count.harness).toBe(0);
        expect(count.ink).toBe(0);

        act(() =>
            box.desk.onEphemeral({
                type: 'strike',
                slideId: 'sl1',
                layerId: 'l1',
            })
        );
        expect(count.harness).toBeGreaterThan(0);
    });

    it('DM: marker chunks 2..N keep the harness at 0 renders', () => {
        mount(true);

        const marker = (i: number) =>
            chunk(i, { strokeId: 'stroke-bbbb', mode: 'marker' });

        act(() => box.desk.ink.local(marker(0) as never));
        expect(count.harness).toBeGreaterThan(0);

        reset();

        for (let i = 1; i <= 4; i++)
            act(() => box.desk.ink.local({ ...marker(i) } as never));

        expect(count.harness).toBe(0);
        expect(count.ink).toBe(4);
    });

    it('setSlide clears strokes and ignores chunks of the old slide', () => {
        mount(false);

        act(() => box.desk.onEphemeral(chunk(0)));
        expect(box.desk.ink.getSnapshot().strokes).toHaveLength(1);

        act(() => box.desk.ink.setSlide('sl2'));
        expect(box.desk.ink.getSnapshot().strokes).toHaveLength(0);

        act(() => box.desk.onEphemeral(chunk(0)));
        expect(box.desk.ink.getSnapshot().strokes).toHaveLength(0);
    });

    it('syncStored drops strokes whose ids are now stored', () => {
        mount(false);

        act(() =>
            box.desk.onEphemeral(chunk(0, { mode: 'marker', strokeId: 'stroke-cccc' }))
        );
        expect(box.desk.ink.getSnapshot().strokes).toHaveLength(1);

        act(() =>
            box.desk.ink.syncStored([
                {
                    id: 'stroke-cccc',
                    color: 'ember',
                    width: 'm',
                    pts: [0.1, 0.1, 0.2, 0.2],
                },
            ])
        );
        expect(box.desk.ink.getSnapshot().strokes).toHaveLength(0);
    });
});
