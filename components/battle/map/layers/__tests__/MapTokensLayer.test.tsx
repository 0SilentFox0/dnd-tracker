// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MapZoomContext } from '../map-zoom-context';
import { MapTokensLayer } from '../MapTokensLayer';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { CallCameraFeed } from '@/types/media/call';

const m = vi.hoisted(() => ({
    useFeeds: vi.fn(),
    token: vi.fn(),
}));

vi.mock('@/lib/hooks/call', () => ({
    useTokenCameraFeeds: (c: unknown) => m.useFeeds(c),
}));
vi.mock('@/lib/hooks/common', () => ({ useIsMobile: () => false }));
vi.mock('../../tokens/MapToken', () => ({
    MapToken: (props: { camera?: CallCameraFeed }) => {
        m.token(props);

        return null;
    },
}));
vi.mock('../../tokens/MapTokenHud', () => ({ MapTokenHud: () => null }));
vi.mock('../../tokens/MapHitFloat', () => ({ MapHitFloat: () => null }));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

const placement = {
    grid: 'square' as const,
    box: { cx: 1, cy: 1, size: 1 },
    mapSize: { width: 10, height: 10 },
    pxPerUnit: 100,
};

const props = (ids: string[]) => ({
    placed: ids.map((id) => {
        const p = createMockParticipant();

        return { p: { ...p, basicInfo: { ...p.basicInfo, id } }, placement };
    }) as never,
    state: { detail: 1, rotated: false, painting: false, passAll: false, movingId: null },
    handlers: { onTokenClick: vi.fn(), onTokenHover: vi.fn() },
});

describe('MapTokensLayer cameras', () => {
    it('hands each token its own feed from the camera map', () => {
        const feed: CallCameraFeed = {
            attach: () => () => {},
            mirrored: false,
            isDM: false,
        };

        m.useFeeds.mockReturnValue(new Map([['a', feed]]));

        render(<MapTokensLayer {...props(['a', 'b'])} />);

        const byId = new Map(
            m.token.mock.calls.map(([p]) => [
                p.participant.basicInfo.id,
                p.camera,
            ])
        );

        expect(byId.get('a')).toBe(feed);
        expect(byId.get('b')).toBeUndefined();
    });

    it('scales candidate portrait sizes by the map zoom', () => {
        m.useFeeds.mockReturnValue(new Map());

        render(
            <MapZoomContext.Provider value={1}>
                <MapTokensLayer {...props(['a'])} />
            </MapZoomContext.Provider>
        );

        const base = m.useFeeds.mock.calls[0][0]()[0].portraitPx;

        m.useFeeds.mockClear();
        render(
            <MapZoomContext.Provider value={2}>
                <MapTokensLayer {...props(['a'])} />
            </MapZoomContext.Provider>
        );

        expect(m.useFeeds.mock.calls[0][0]()[0].portraitPx).toBe(base * 2);
    });
});
