// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MapQuickStart } from '../MapQuickStart';

vi.mock('@/components/battle/modes', () => ({
    MAP_MODE_UI: {
        maze: {
            quickStart: ({ onPick }: { onPick: () => void }) => (
                <button type="button" onClick={onPick}>
                    maze-tile
                </button>
            ),
        },
    },
}));

vi.mock('next-intl', () => ({
    useTranslations: (ns?: string) => (key: string) => `${ns}.${key}`,
}));

afterEach(cleanup);

describe('MapQuickStart', () => {
    it.each(['image', 'uvtt', 'grid'] as const)('reports %s', (key) => {
        const onPick = vi.fn();

        render(<MapQuickStart onPick={onPick} canGenerate={false} />);

        fireEvent.click(
            screen.getByRole('button', {
                name: `battleSetup.map.quickStart.${key}`,
            })
        );

        expect(onPick).toHaveBeenCalledWith(key);
    });

    it('reports a mode tile', () => {
        const onPick = vi.fn();

        render(<MapQuickStart onPick={onPick} canGenerate={false} />);

        fireEvent.click(screen.getByRole('button', { name: 'maze-tile' }));

        expect(onPick).toHaveBeenCalledWith({ mode: 'maze' });
    });

    it('hides the generate tile when generation is unavailable', () => {
        render(<MapQuickStart onPick={vi.fn()} canGenerate={false} />);

        expect(
            screen.queryByRole('button', {
                name: 'battleSetup.map.quickStart.generate',
            })
        ).toBeNull();
    });

    it('reports the generate tile', () => {
        const onPick = vi.fn();

        render(<MapQuickStart onPick={onPick} canGenerate />);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'battleSetup.map.quickStart.generate',
            })
        );

        expect(onPick).toHaveBeenCalledWith('generate');
    });
});
