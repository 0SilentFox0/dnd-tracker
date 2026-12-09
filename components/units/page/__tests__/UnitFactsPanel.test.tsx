// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { UnitFactsPanel } from '../UnitFactsPanel';

import type { UnitPageModel } from '@/lib/utils/units/page-model';

afterEach(cleanup);

const empty: UnitPageModel['facts'] = {
    saves: [],
    senses: { list: [], passivePerception: null },
    movement: { list: [], hover: false },
    languages: null,
    telepathy: null,
    immunities: [],
};

describe('UnitFactsPanel', () => {
    it('renders nothing when every group is empty', () => {
        const { container } = render(
            <UnitFactsPanel facts={empty} cr={{ label: null, xp: null }} />
        );

        expect(container.firstChild).toBeNull();
    });

    it('renders only the groups that have data', () => {
        const { container } = render(
            <UnitFactsPanel
                facts={{ ...empty, languages: 'Common' }}
                cr={{ label: null, xp: null }}
            />
        );

        expect(container.querySelectorAll('dt')).toHaveLength(1);
    });
});
