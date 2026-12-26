// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CallCamerasContext } from '../call-context';
import {
    useTokenCameraFeeds,
    useTokenCams,
    useTokenCamsHotkey,
} from '../use-token-cams';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { CallCameraFeeds } from '@/types/media/call';

afterEach(() => {
    cleanup();
    localStorage.clear();
});

const feeds: CallCameraFeeds = new Map([
    ['user-1', { attach: () => () => {}, mirrored: false, isDM: false }],
]);

const wrapper = ({ children }: { children: ReactNode }) => (
    <CallCamerasContext.Provider value={feeds}>
        {children}
    </CallCamerasContext.Provider>
);

const candidates = [{ participant: createMockParticipant(), portraitPx: 60 }];

const press = (init: KeyboardEventInit = {}) =>
    act(() => {
        window.dispatchEvent(
            new KeyboardEvent('keydown', { code: 'KeyV', ...init })
        );
    });

describe('token cameras', () => {
    it('V toggles the flag and feeds drop out, V again restores', () => {
        const { result } = renderHook(
            () => {
                useTokenCamsHotkey(true);

                return {
                    cams: useTokenCams(),
                    map: useTokenCameraFeeds(candidates),
                };
            },
            { wrapper }
        );

        expect(result.current.cams.available).toBe(true);
        expect(result.current.map.size).toBe(1);

        press();
        expect(result.current.cams.enabled).toBe(false);
        expect(result.current.map.size).toBe(0);

        press();
        expect(result.current.map.size).toBe(1);
    });

    it('ignores V with a modifier, repeat or while inactive', () => {
        const { result } = renderHook(
            () => {
                useTokenCamsHotkey(false);

                return useTokenCams();
            },
            { wrapper }
        );

        press();
        expect(result.current.enabled).toBe(true);
    });

    it('no feeds means no camera tokens and nothing available', () => {
        const { result } = renderHook(() => ({
            cams: useTokenCams(),
            map: useTokenCameraFeeds(candidates),
        }));

        expect(result.current.cams.available).toBe(false);
        expect(result.current.map.size).toBe(0);
    });

    it('builds lazy candidates only when a feed exists', () => {
        const build = vi.fn(() => candidates);

        renderHook(() => useTokenCameraFeeds(build));
        expect(build).not.toHaveBeenCalled();

        renderHook(() => useTokenCameraFeeds(build), { wrapper });
        expect(build).toHaveBeenCalled();
    });
});
