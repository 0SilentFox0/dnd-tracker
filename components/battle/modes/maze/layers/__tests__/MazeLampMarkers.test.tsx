// @vitest-environment happy-dom

import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MazeLampMarkers } from '../MazeLampMarkers';

import { MAZE_LIGHT_PRESETS } from '@/lib/constants/battle';
import type { MazeTools } from '@/lib/hooks/battle/modes/maze';
import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

const lamp = { x: 2, y: 3, ...MAZE_LIGHT_PRESETS.lantern };

function tools(tool: string, clickLight = vi.fn()) {
    return {
        state: { tool },
        look: { current: { lights: [lamp] }, clickLight },
    } as unknown as MazeTools;
}

const mount = (t: MazeTools) =>
    render(
        <IntlWrapper>
            <svg>
                <MazeLampMarkers tools={t} rotated={false} />
            </svg>
        </IntlWrapper>
    );

describe('MazeLampMarkers', () => {
    it('light tool: marker is a button and a click removes that lamp', () => {
        const clickLight = vi.fn();

        const { getByRole } = mount(tools('light', clickLight));

        fireEvent.click(getByRole('button', { name: 'Ліхтар' }));

        expect(clickLight).toHaveBeenCalledWith({ x: 2, y: 3 });
    });

    it('other edit tools: marker is shown but does not capture pointers', () => {
        const { container, queryByRole } = mount(tools('walls'));

        expect(container.querySelector('[data-maze-lamp="2:3"]')).not.toBeNull();
        expect(
            container.querySelector('[data-maze-lamps]')!.getAttribute('pointer-events')
        ).toBe('none');
        expect(queryByRole('button')).toBeNull();
    });

    it('renders nothing without lamps', () => {
        const t = tools('light');

        (t.look.current as { lights: unknown[] }).lights = [];

        expect((mount(t)).container.querySelector('[data-maze-lamps]')).toBeNull();
    });
});
