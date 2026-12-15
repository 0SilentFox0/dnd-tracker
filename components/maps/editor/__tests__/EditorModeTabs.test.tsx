// @vitest-environment happy-dom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EditorModeTabs } from '../EditorModeTabs';

vi.mock('next-intl', () => ({
    useTranslations: (ns?: string) => (key: string) => `${ns}.${key}`,
}));

afterEach(cleanup);

function setup(
    over: {
        modes?: ('map' | 'art' | 'objects')[];
        mode?: 'map' | 'art' | 'objects';
        dirty?: Partial<Record<'map' | 'art' | 'objects', boolean>>;
    } = {}
) {
    const onSelect = vi.fn();

    render(
        <EditorModeTabs
            mode={over.mode ?? 'map'}
            modes={over.modes ?? ['map', 'art', 'objects']}
            dirty={over.dirty ?? {}}
            onSelect={onSelect}
        />
    );

    return onSelect;
}

describe('EditorModeTabs', () => {
    it('renders a labelled tablist with three tabs', () => {
        setup();

        expect(
            screen.getByRole('tablist', { name: 'maps.editor.modes.label' })
        ).toBeTruthy();
        expect(screen.getAllByRole('tab')).toHaveLength(3);
    });

    it('moves between modes with arrows, Home and End', async () => {
        const onSelect = setup();

        const press = (key: string) => {
            fireEvent.keyDown(document.activeElement as Element, { key });
        };

        screen.getByRole('tab', { name: 'maps.editor.modes.map' }).focus();

        press('ArrowRight');
        await waitFor(() => expect(onSelect).toHaveBeenLastCalledWith('art'));

        press('End');
        await waitFor(() =>
            expect(onSelect).toHaveBeenLastCalledWith('objects')
        );
    });

    it('shows two tabs on hex', () => {
        setup({ modes: ['map', 'art'] });

        expect(screen.getAllByRole('tab')).toHaveLength(2);
    });

    it('adds the unsaved marker to the accessible name of a dirty mode', () => {
        setup({ mode: 'art', dirty: { objects: true } });

        expect(
            screen.getByRole('tab', {
                name: 'maps.editor.panels.objects maps.editor.modes.unsaved',
            })
        ).toBeTruthy();
        expect(
            screen.getByRole('tab', { name: 'maps.editor.panels.art' })
        ).toBeTruthy();
    });

    it('has no dangling aria-controls', () => {
        setup();

        for (const tab of screen.getAllByRole('tab')) {
            const target = tab.getAttribute('aria-controls');

            if (target) expect(document.getElementById(target)).not.toBeNull();
        }
    });

    it('selects a mode on click', () => {
        const onSelect = setup();

        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'maps.editor.panels.objects' })
        );

        expect(onSelect).toHaveBeenCalledWith('objects');
    });
});
