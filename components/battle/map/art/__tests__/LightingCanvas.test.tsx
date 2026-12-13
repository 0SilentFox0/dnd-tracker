// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { LightingCanvas } from '../LightingCanvas';

import type { BattleMapConfig } from '@/types/battle-grid';

const lamp = { x: 2, y: 2, radius: 4, color: '#fff', intensity: 1, flicker: 0 };

afterEach(cleanup);

describe('LightingCanvas', () => {
    it('renders a dim hex map with hex walls without throwing', () => {
        const map = {
            cols: 8,
            rows: 8,
            gridType: 'hex',
            ambientLight: 'dim',
            lights: [lamp],
            walls: ['2:2:ne'],
        } as BattleMapConfig;

        const { container } = render(<LightingCanvas map={map} css={{ width: 400, height: 400 }} />);

        expect(container.querySelector('[data-map-lighting]')).not.toBeNull();
    });
});
