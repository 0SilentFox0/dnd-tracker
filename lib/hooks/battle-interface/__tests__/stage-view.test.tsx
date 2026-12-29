/**
 * @vitest-environment happy-dom
 */
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { numberSameNames, useStageBackdrop } from '../useStageBackdrop';
import { useStageView } from '../useStageView';

import { battleMapKeys } from '@/lib/hooks/battle-maps/keys';

const STANDARD = '/bg/vey-strait-2k.webp';

const MAP = { id: 'm1', name: 'Cave', thumb: '/battle-maps/cave.webp' };

function renderBackdrop(campaignId: string, maps: unknown[] = [MAP]) {
    const client = new QueryClient();

    client.setQueryData(battleMapKeys.list(campaignId), maps);

    return renderHook(() => useStageBackdrop(campaignId, '/standard.webp'), {
        wrapper: ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
                {children}
            </QueryClientProvider>
        ),
    });
}

const picture = (type = 'image/png') => new File(['x'], 'a', { type });

afterEach(() => {
    cleanup();
    localStorage.removeItem('interface-editor-backdrop');
    document.body.innerHTML = '';
});

describe('useStageView', () => {
    it('keeps the zoom between half and double, and fits back', () => {
        const { result } = renderHook(() => useStageView());

        for (let i = 0; i < 10; i += 1) act(() => result.current.zoomIn());

        expect(result.current.zoom).toBe(2);

        for (let i = 0; i < 10; i += 1) act(() => result.current.zoomOut());

        expect(result.current.zoom).toBe(0.5);

        act(() => result.current.fit());

        expect(result.current.zoom).toBe(1);
    });

    it('leaves the preview on Escape', () => {
        const ended = vi.fn();

        const { result } = renderHook(() => useStageView(ended));

        act(() => result.current.setPreview(true));
        act(() => void fireEvent.keyDown(document.body, { key: 'Escape' }));

        expect(result.current.preview).toBe(false);
        expect(ended).toHaveBeenCalledTimes(1);
    });

    it('keeps the preview while a dialog takes Escape', () => {
        const { result } = renderHook(() => useStageView());

        const dialog = document.createElement('div');

        dialog.setAttribute('role', 'dialog');
        document.body.append(dialog);

        act(() => result.current.setPreview(true));
        act(() => void fireEvent.keyDown(document.body, { key: 'Escape' }));

        expect(result.current.preview).toBe(true);
    });
});

describe('numberSameNames', () => {
    it('numbers only the maps that share a name', () => {
        const names = numberSameNames([
            { name: 'Wood' },
            { name: 'Cave' },
            { name: 'Wood' },
        ]).map((m) => m.name);

        expect(names).toEqual(['Wood (1)', 'Cave', 'Wood (2)']);
    });
});

describe('useStageBackdrop', () => {
    it('keeps the choice over a remount', () => {
        const first = renderBackdrop('keep');

        expect(first.result.current.url).toBe(STANDARD);

        act(() => first.result.current.pick({ kind: 'map', id: 'm1' }));
        first.unmount();

        const second = renderBackdrop('keep');

        expect(second.result.current.url).toBe(MAP.thumb);
        expect(second.result.current.choice).toEqual({ kind: 'map', id: 'm1' });
    });

    it('falls back to the standard picture for a map that is gone', () => {
        const { result } = renderBackdrop('gone', []);

        act(() => result.current.pick({ kind: 'map', id: 'm1' }));

        expect(result.current.url).toBe(STANDARD);
        expect(result.current.choice).toEqual({ kind: 'standard' });
    });

    it('revokes the old address of a file, on a new one and on leaving', () => {
        let made = 0;

        vi.spyOn(URL, 'createObjectURL').mockImplementation(
            () => `blob:${(made += 1)}`
        );

        const revoke = vi.spyOn(URL, 'revokeObjectURL');

        const { result, unmount } = renderBackdrop('file');

        act(() => result.current.pickFile(picture()));
        act(() => result.current.pickFile(picture()));

        expect(result.current.url).toBe('blob:2');
        expect(result.current.choice).toEqual({ kind: 'file' });
        expect(revoke).toHaveBeenLastCalledWith('blob:1');

        unmount();

        expect(revoke).toHaveBeenLastCalledWith('blob:2');
    });

    it('ignores a file that is not a picture', () => {
        const { result } = renderBackdrop('text');

        act(() => result.current.pickFile(picture('text/plain')));

        expect(result.current.url).toBe(STANDARD);
    });
});
