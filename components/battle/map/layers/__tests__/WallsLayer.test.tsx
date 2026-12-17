// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { WallsLayer } from '../WallsLayer';

afterEach(cleanup);

const renderLayer = (map: Parameters<typeof WallsLayer>[0]['map']) =>
    render(
        <svg>
            <WallsLayer map={map} />
        </svg>
    );

describe('WallsLayer', () => {
    it('нічого не малює без стін і ґрат', () => {
        const { container } = renderLayer({});

        expect(container.querySelector('[data-map-edges]')).toBeNull();
    });

    it('стіни — прямокутники на ребрах, ґрати — лінії', () => {
        const { container } = renderLayer({
            walls: ['1:1:e', '2:0:s'],
            bars: ['3:3:e'],
        });

        expect(container.querySelectorAll('rect[data-map-wall]')).toHaveLength(
            2
        );

        const line = container.querySelector('line[data-map-bars="3:3:e"]');

        expect(line?.getAttribute('x1')).toBe('400');
        expect(line?.getAttribute('y1')).toBe('300');
        expect(line?.getAttribute('y2')).toBe('400');
    });

    it('на гекс-мапі стіни повернуті вздовж ребер', () => {
        const { container } = renderLayer({
            gridType: 'hex',
            walls: ['2:2:ne', '2:2:se'],
        });

        const walls = container.querySelectorAll('rect[data-map-wall]');

        expect(walls).toHaveLength(2);
        walls.forEach((w) =>
            expect(w.getAttribute('transform')).toContain('rotate(')
        );
    });

    it('draws no walls, bars or ghosts when the map art is baked', () => {
        const { container } = render(
            <svg>
                <WallsLayer
                    map={{ walls: ['1:1:e'], bars: ['3:3:e'], artBaked: true }}
                    ghost={new Set(['2:0:s'])}
                />
            </svg>
        );

        expect(container.querySelectorAll('[data-map-wall]')).toHaveLength(0);
        expect(container.querySelector('[data-map-edges]')).toBeNull();
    });

    it('still draws walls when only terrain is baked', () => {
        const { container } = render(
            <svg>
                <WallsLayer map={{ walls: ['1:1:e'], bars: [], artBaked: true, terrainBaked: true }} />
            </svg>
        );

        expect(container.querySelectorAll('[data-map-wall]').length).toBeGreaterThan(0);
    });
});

describe('WallsLayer with a map look', () => {
    it('draws bars only, no brick walls', () => {
        const { container } = renderLayer({
            walls: ['1:1:e'],
            bars: ['3:3:e'],
            look: { floor: 1, wall: 'stone' },
        });

        expect(container.querySelectorAll('rect[data-map-wall]')).toHaveLength(0);
        expect(container.querySelector('line[data-map-bars="3:3:e"]')).not.toBeNull();
    });
});
