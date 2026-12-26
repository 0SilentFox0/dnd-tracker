// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useEditorGenerator } from '../useEditorGenerator';

import { ConfirmContext } from '@/lib/hooks/common/confirm/context';
import { emptyScene } from '@/lib/utils/battle/map-art';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import type { MapArtScene } from '@/types/maps/battle-map';

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));

const dims: MapDims = { cols: 12, rows: 12, gridType: 'square' };

const withContent: MapArtScene = {
    ...emptyScene(),
    walls: { '1:1:e': 'stone' },
};

const confirm = vi.fn();

const setup = (
    scene: MapArtScene | null,
    mapOver: Record<string, unknown> = {},
    visible = true
) => {
    const art = {
        active: scene !== null,
        scene,
        start: vi.fn(),
        replaceScene: vi.fn(),
        setTool: vi.fn(),
    };

    const map = { ...dims, ...mapOver };

    const wrapper = ({ children }: { children: ReactNode }) => (
        <ConfirmContext.Provider value={confirm as never}>{children}</ConfirmContext.Provider>
    );

    const hook = renderHook(() => useEditorGenerator({ art, map, visible }), { wrapper });

    return { ...hook, art };
};

beforeEach(() => {
    vi.clearAllMocks();
    confirm.mockResolvedValue(true);
});

describe('useEditorGenerator', () => {
    it('hides the preview while the art panel is not shown', () => {
        const { result } = setup(null, {}, false);

        act(() => result.current.setOpen(true));

        expect(result.current.open).toBe(true);
        expect(result.current.preview).toBeNull();
    });

    it('keeps the preview identity across unrelated renders', () => {
        const { result, rerender } = setup(null);

        act(() => result.current.setOpen(true));

        const { preview } = result.current;

        rerender();

        expect(result.current.preview).toBe(preview);
    });

    it('is closed without a preview, then previews the draft when opened', () => {
        const { result, art } = setup(null);

        expect(result.current.open).toBe(false);
        expect(result.current.preview).toBeNull();

        act(() => result.current.setOpen(true));

        expect(result.current.open).toBe(true);
        expect(result.current.preview?.scene).toBe(result.current.generator.draft.scene);
        expect(art.setTool).toHaveBeenCalledWith(null);
    });

    it('applies without asking when the scene is empty', async () => {
        const { result, art } = setup(emptyScene());

        act(() => result.current.setOpen(true));

        const drafted = result.current.generator.draft.scene;

        await act(() => result.current.apply());

        expect(confirm).not.toHaveBeenCalled();
        expect(drafted).not.toBeNull();
        expect(art.replaceScene).toHaveBeenCalledWith(drafted);
        expect(result.current.open).toBe(false);
    });

    it('asks before replacing a scene with content and keeps it on cancel', async () => {
        confirm.mockResolvedValue(false);

        const { result, art } = setup(withContent);

        act(() => result.current.setOpen(true));

        await act(() => result.current.apply());

        expect(confirm).toHaveBeenCalledTimes(1);
        expect(art.replaceScene).not.toHaveBeenCalled();
        expect(result.current.open).toBe(true);
    });

    it('replaces after the confirmation', async () => {
        const { result, art } = setup(withContent);

        act(() => result.current.setOpen(true));

        await act(() => result.current.apply());

        expect(art.replaceScene).toHaveBeenCalledTimes(1);
        expect(result.current.open).toBe(false);
    });

    it.each([
        ['walls', { walls: ['1:1:e'] }],
        ['an uploaded background', { background: 'https://cdn.test/photo.webp' }],
    ])('asks before replacing a map without art that has %s', async (_n, mapOver) => {
        const { result, art } = setup(null, mapOver);

        act(() => result.current.setOpen(true));

        await act(() => result.current.apply());

        expect(confirm).toHaveBeenCalledTimes(1);
        expect(art.replaceScene).toHaveBeenCalledTimes(1);
    });

    it('starts the art layer first so the apply can be undone', async () => {
        const { result, art } = setup(null);

        act(() => result.current.setOpen(true));

        await act(() => result.current.apply());

        expect(confirm).not.toHaveBeenCalled();
        expect(art.start).toHaveBeenCalledTimes(1);
        expect(vi.mocked(art.start).mock.invocationCallOrder[0]).toBeLessThan(
            vi.mocked(art.replaceScene).mock.invocationCallOrder[0]
        );
    });

    it('does nothing without a draft scene', async () => {
        const { result, art } = setup(null, { gridType: 'hex' });

        act(() => result.current.setOpen(true));

        expect(result.current.preview).toBeNull();

        await act(() => result.current.apply());

        expect(art.replaceScene).not.toHaveBeenCalled();
    });
});
