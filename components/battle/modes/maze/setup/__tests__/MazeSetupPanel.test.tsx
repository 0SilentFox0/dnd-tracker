// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MazeSetupPanel } from '../MazeSetupPanel';

import '@/lib/test/install-systems';
import { DEFAULT_MAP_BACKGROUND } from '@/lib/constants/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

afterEach(cleanup);

const MAP = {
    cols: 12,
    rows: 8,
    background: DEFAULT_MAP_BACKGROUND,
} as BattleMapConfig;

const PLAIN = {
    cols: 12,
    rows: 8,
    background: null,
    plainGrid: true,
} as BattleMapConfig;

describe('MazeSetupPanel', () => {
    it('never auto-generates over a map with a background', () => {
        const onChange = vi.fn();

        render(<MazeSetupPanel map={MAP} onChange={onChange} />);

        expect(onChange).not.toHaveBeenCalled();

        fireEvent.click(
            screen.getByRole('button', { name: /generate\.submit/ })
        );

        expect(onChange).toHaveBeenCalledTimes(1);
    });

    it('generates once on first open and again on demand', () => {
        const onChange = vi.fn();

        render(<MazeSetupPanel map={PLAIN} onChange={onChange} />);

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange.mock.calls[0][0]).toMatchObject({
            plainGrid: true,
            background: null,
            cols: 20,
        });

        fireEvent.click(
            screen.getByRole('button', { name: /generate\.submit/ })
        );

        expect(onChange).toHaveBeenCalledTimes(2);
    });

    it('does not regenerate an already generated maze', () => {
        const onChange = vi.fn();

        const generated = {
            ...MAP,
            maze: {
                walls: ['0,0|0,1'],
                exit: null,
                difficulty: 'medium',
                teleports: [],
                fog: [],
                marks: {},
                dark: false,
            },
        } as unknown as BattleMapConfig;

        render(<MazeSetupPanel map={generated} onChange={onChange} />);

        expect(onChange).not.toHaveBeenCalled();
    });

    it('keeps placeAll through the toggle and regeneration', () => {
        const onChange = vi.fn();

        render(<MazeSetupPanel map={PLAIN} onChange={onChange} />);

        onChange.mockClear();
        fireEvent.click(screen.getByRole('switch'));
        fireEvent.click(
            screen.getByRole('button', { name: /generate\.submit/ })
        );

        expect(onChange.mock.calls.at(-1)![0].maze.placeAll).toBe(true);
    });

    it('fills the whole maze with the chosen floor', () => {
        const onChange = vi.fn();

        const map = {
            ...PLAIN,
            maze: {
                walls: [1],
                teleports: [],
                look: { floor: 2, wall: 'a', zones: [{}] },
            },
        } as unknown as BattleMapConfig;

        render(<MazeSetupPanel map={map} onChange={onChange} />);

        fireEvent.click(screen.getByRole('button', { name: /fillAll$/ }));

        expect(onChange.mock.calls[0][0].maze.look.zones).toEqual([]);
    });
});
