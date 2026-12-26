// @vitest-environment happy-dom
import { cleanup, render, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { UnitFactsPanel } from '../UnitFactsPanel';

import type { UnitPageModel } from '@/lib/utils/units/view/page-model';
import { useChallengeFact } from '@/systems/d20/hooks/units/useChallengeFact';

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
            <UnitFactsPanel facts={empty} />
        );

        expect(container.firstChild).toBeNull();
    });

    it('renders only the groups that have data', () => {
        const { container } = render(
            <UnitFactsPanel
                facts={{ ...empty, languages: 'Common' }}
               
            />
        );

        expect(container.querySelectorAll('dt')).toHaveLength(1);
    });

    it('closes the list with the challenge and its experience', () => {
        const { result } = renderHook(() =>
            useChallengeFact({
                card: { stats: { cr: '5', xp: 1800 } },
            } as UnitPageModel)
        );

        const { container } = render(
            <UnitFactsPanel
                facts={{ ...empty, languages: 'Common' }}
                extra={result.current}
            />
        );

        expect(container.innerHTML).toMatchSnapshot();
    });
});
