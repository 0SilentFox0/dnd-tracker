// @vitest-environment happy-dom
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { hazardRegions,HazardTags } from '../HazardTags';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import type { BattleMapConfig } from '@/types/battle-grid';

enableRealIntl();

afterEach(cleanup);

const hz = (extra = {}) => ({
    kind: 'hazard' as const,
    label: 'Lava',
    damage: { dice: '2d6', type: 'fire' },
    ...extra,
});

const map = (terrain: BattleMapConfig['terrain']): BattleMapConfig => ({
    cols: 6,
    rows: 6,
    background: null,
    opacity: 0.3,
    terrain,
});

describe('hazardRegions', () => {
    it('anchors each connected region at its top-left cell', () => {
        const regions = hazardRegions(
            map({ '2:2': hz(), '1:2': hz(), '1:3': hz(), '5:5': hz() })
        );

        expect(regions.map((r) => r.anchor).sort()).toEqual(['1:2', '5:5']);
    });

    it('splits neighbours with a different signature', () => {
        expect(
            hazardRegions(map({ '0:0': hz(), '1:0': hz({ label: 'Acid' }) }))
        ).toHaveLength(2);
    });
});

describe('HazardTags', () => {
    it('renders label, dice, type and rounds left in the active locale', () => {
        const { container } = render(
            <HazardTags
                map={map({ '1:1': hz({ untilRound: 4 }) })}
                round={2}
                cellPx={100}
            />
        );

        expect(container.querySelector('[data-hazard-tag="1:1"]')?.textContent).toMatch(
            /^Lava · 2d6 .+ · ще .+/
        );
    });
});
