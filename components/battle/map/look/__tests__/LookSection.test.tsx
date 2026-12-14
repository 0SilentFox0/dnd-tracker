// @vitest-environment happy-dom
import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LookSection } from '../LookSection';

import type { MapLookTool } from '@/lib/hooks/battle';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

const tool = (setTool = vi.fn()) =>
    ({
        look: {
            current: { floor: 1, wall: 'stone' },
            lights: [],
            brush: 'cell',
            floor: 1,
            stroke: { commit: vi.fn(), pending: new Map() },
            zoneFrom: null,
            setBrush: vi.fn(),
            pickFloor: vi.fn(),
            pickWall: vi.fn(),
            reset: vi.fn(),
            clickZone: vi.fn(),
            clickLight: vi.fn(),
            light: {
                params: {
                    radius: 5,
                    color: '#ffb347',
                    intensity: 0.9,
                    flicker: 0.7,
                },
                preset: null,
                selectPreset: vi.fn(),
                set: vi.fn(),
            },
        },
        tool: 'none',
        setTool,
        active: false,
        editing: null,
        slot: {},
    }) as unknown as MapLookTool;

describe('LookSection', () => {
    it('renders nothing without a tool', () => {
        const { container } = render(<LookSection tool={null} />);

        expect(container.textContent).toBe('');
    });

    it('opens the floor tool from the switch', () => {
        const setTool = vi.fn();

        const { getByRole } = render(<LookSection tool={tool(setTool)} />);

        fireEvent.click(getByRole('radio', { name: 'Підлога' }));

        expect(setTool).toHaveBeenCalledWith('paint');
    });
});
