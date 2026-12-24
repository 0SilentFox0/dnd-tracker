// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ArtToolSettings } from '../ArtToolSettings';

import { makeT } from '@/lib/i18n/test/mock-t';

vi.mock('next-intl', async (orig) => ({
    ...(await orig<object>()),
    useTranslations: (namespace?: string) => makeT(namespace),
}));

const scrollIntoView = Element.prototype.scrollIntoView;

afterEach(() => {
    cleanup();
    Element.prototype.scrollIntoView = scrollIntoView;
});

const set = vi.fn();

const artWith = (tool: string | null) =>
    ({
        tool,
        scene: { lights: [], stamps: [] },
        materials: {
            floor: 1,
            wall: 'stone',
            blocked: null,
            opening: { kind: 'door', material: 'wood', locked: false },
            set,
        },
        lights: { selectedId: null },
    }) as unknown as Parameters<typeof ArtToolSettings>[0]['art'];

describe('ArtToolSettings', () => {
    it.each([
        ['floor', ['maps.editor.art.floorMaterial']],
        ['room', ['maps.editor.art.floorMaterial', 'maps.editor.art.wallMaterialTitle']],
        ['wall', ['maps.editor.art.wallMaterialTitle']],
        ['light', ['maps.editor.art.lights']],
        ['floor-erase', []],
        ['wall-erase', []],
        [null, []],
    ])('%s shows what it draws with', (tool, titles) => {
        render(<ArtToolSettings art={artWith(tool)} />);

        expect(screen.queryAllByRole('heading').map((h) => h.textContent)).toEqual(titles);
    });

    it('picks the material of a blocked cell, "none" included', () => {
        render(<ArtToolSettings art={artWith('blocked')} />);

        const [none, first] = screen.getAllByRole('button');

        fireEvent.click(first);
        fireEvent.click(none);

        expect(set.mock.calls).toEqual([[{ blocked: expect.any(String) }], [{ blocked: null }]]);
    });

    it('scrolls to the settings when the tool changes, not on mount', () => {
        const scroll = vi.fn();

        Element.prototype.scrollIntoView = scroll;

        const { rerender } = render(<ArtToolSettings art={artWith('wall')} />);

        expect(scroll).not.toHaveBeenCalled();

        rerender(<ArtToolSettings art={artWith('light')} />);
        expect(scroll).toHaveBeenCalledOnce();
    });
});
