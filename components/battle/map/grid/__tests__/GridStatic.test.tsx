// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { GridStatic } from '../GridStatic';

import type { BattleMapConfig } from '@/types/battle-grid';

afterEach(cleanup);

const map = (terrain: BattleMapConfig['terrain']): BattleMapConfig => ({
    cols: 6,
    rows: 6,
    background: null,
    opacity: 0.3,
    terrain,
});

const renderStatic = (
    terrain: BattleMapConfig['terrain'],
    props: {
        blocked?: Set<string>;
        showBlocked?: boolean;
        rotated?: boolean;
        hazardFx?: boolean;
    } = {}
) =>
    render(
        <svg>
            <GridStatic
                map={map(terrain)}
                blocked={props.blocked ?? new Set()}
                window={null}
                rotated={props.rotated ?? false}
                showBlocked={props.showBlocked}
                hazardFx={props.hazardFx}
            />
        </svg>
    );

describe('GridStatic', () => {
    it('draws nothing without terrain', () => {
        const { container } = renderStatic(undefined);

        expect(container.querySelector('[data-terrain]')).toBeNull();
        expect(container.querySelector('[data-hazard-layer]')).toBeNull();
    });

    it('merges each terrain kind into a single path', () => {
        const { container } = renderStatic({
            '0:0': { kind: 'wall' },
            '1:0': { kind: 'wall' },
            '3:3': { kind: 'barrier' },
        });

        expect(
            container.querySelectorAll('[data-terrain="wall"] path')
        ).toHaveLength(2);
        expect(
            container.querySelectorAll('[data-terrain="barrier"] path')
        ).toHaveLength(2);
    });

    it('renders a flame per hazard cell, upright on a rotated map', () => {
        const { container } = renderStatic(
            {
                '1:1': { kind: 'hazard' },
                '2:2': { kind: 'hazard' },
            },
            { rotated: true }
        );

        const flames = container.querySelectorAll('[data-hazard-flame]');

        expect(flames).toHaveLength(2);
        expect(flames[0].getAttribute('transform')).toContain('rotate(-90');
    });

    it('skips terrain under blocked cells and tints blocked ones only on request', () => {
        const blocked = new Set(['0:0']);

        const hidden = renderStatic({ '0:0': { kind: 'wall' } }, { blocked });

        expect(
            hidden.container.querySelector('[data-terrain="wall"]')
        ).toBeNull();
        expect(hidden.container.querySelector('[data-blocked]')).toBeNull();

        cleanup();

        const shown = renderStatic(undefined, { blocked, showBlocked: true });

        expect(shown.container.querySelector('[data-blocked]')).not.toBeNull();
    });

    it('marks difficult and obscured cells with their own overlay', () => {
        const { container } = renderStatic({
            '1:1': { kind: 'difficult' },
            '2:2': { kind: 'hazard', obscured: true },
        });

        expect(container.querySelector('[data-difficult]')).not.toBeNull();
        expect(container.querySelector('[data-obscured]')).not.toBeNull();
    });

    it('skips the SVG hazard fill, embers and flames when the WebGL layer is live', () => {
        const terrain = {
            '1:1': {
                kind: 'hazard' as const,
                damage: { dice: '1d6', type: 'fire' },
            },
            '2:1': { kind: 'hazard' as const, untilRound: 3 },
        };

        const fallback = renderStatic(terrain);

        expect(
            fallback.container.querySelector('[data-hazard-flame]')
        ).not.toBeNull();

        cleanup();

        const { container } = renderStatic(terrain, { hazardFx: true });

        expect(container.querySelector('[data-hazard-flame]')).toBeNull();
        expect(container.querySelector('[data-hazard-layer]')).toBeNull();
        expect(container.querySelector('[data-hazard-timed]')).toBeNull();
    });
});

describe('GridStatic light shading', () => {
    it('draws darkness cells and nothing for a plain map', () => {
        const dark = render(
            <svg>
                <GridStatic
                    map={{ ...map(undefined), ambientLight: 'darkness' }}
                    blocked={new Set()}
                    window={null}
                    rotated={false}
                />
            </svg>
        );

        expect(
            dark.container.querySelector('[data-light="darkness"]')
        ).not.toBeNull();
        cleanup();

        const plain = renderStatic({ '1:1': { kind: 'hazard' } });

        expect(plain.container.querySelector('[data-light]')).toBeNull();
    });
});
