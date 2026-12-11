// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MazeCellPainter } from '../MazeCellPainter';

afterEach(cleanup);

describe('MazeCellPainter', () => {
    it.each(['pointerup', 'pointercancel'])('ends the stroke on %s', (type) => {
        const end = vi.fn();

        render(
            <svg>
                <MazeCellPainter
                    map={{ cols: 2, rows: 2 }}
                    stroke={{
                        begin: vi.fn(),
                        enter: vi.fn(),
                        end,
                        pending: new Map(),
                    }}
                />
            </svg>
        );

        window.dispatchEvent(new Event(type));

        expect(end).toHaveBeenCalledTimes(1);
    });
});
