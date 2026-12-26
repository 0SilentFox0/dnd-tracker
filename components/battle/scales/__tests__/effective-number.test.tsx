// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ScaleBadges } from '../ScaleBadges';
import { ScaleDetails } from '../ScaleDetails';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { shownScales } from '@/lib/utils/battle/view';
import type { Scale } from '@/lib/utils/rules/scales/schema';

enableRealIntl();

afterEach(cleanup);

const courage = {
    id: 'courage',
    name: '',
    ready: 'courage',
    color: '#000',
    enabled: true,
    keep: 'battle',
    thresholds: [],
} as unknown as Scale;

const hero = () => {
    const p = makeParticipant({ id: 'h' });

    p.battleData.scales = { courage: { value: 0, min: -3, max: 3 } };
    p.battleData.activeEffects = [
        makeEffect('aura', {
            abilityEffects: [
                {
                    kind: 'modifyStat',
                    stat: 'scale',
                    scale: 'courage',
                    flat: 2,
                },
            ],
        }),
    ];

    return p;
};

describe('the number a check uses is the number shown', () => {
    it('on the badge', () => {
        const p = hero();

        render(
            <ScaleBadges
                participant={p}
                scales={[courage]}
                states={shownScales(p, [p])}
            />
        );

        expect(screen.getByText('Бойовий дух 2')).toBeTruthy();
    });

    it('in the details', () => {
        const p = hero();

        render(
            <ScaleDetails
                participant={p}
                order={[p]}
                rules={{ scales: { list: [courage] } } as never}
            />
        );

        expect(screen.getByText('2 з 3')).toBeTruthy();
    });

    it('shows nothing of a scale the viewer did not get', () => {
        const p = hero();

        p.battleData.scales = {};

        expect(shownScales(p, [p])).toEqual({});
    });
});
