// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { OffMapBadge } from '../OffMapBadge';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';

enableRealIntl();

afterEach(cleanup);

const withMode = (mode: 'banish' | 'ethereal' | 'engulfed') => {
    const p = createMockParticipant();

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect('e', { type: 'debuff', effects: [], offMap: { mode } }),
            ],
        },
    };
};

describe('OffMapBadge', () => {
    it('shows the mode of an off-map participant', () => {
        const { container } = render(
            <OffMapBadge participant={withMode('ethereal')} />
        );

        expect(
            container.querySelector('[data-off-map="ethereal"]')
        ).not.toBeNull();
        expect(screen.getByText(/\S/)).toBeTruthy();
    });

    it('renders nothing for a participant on the map', () => {
        const { container } = render(
            <OffMapBadge participant={createMockParticipant()} />
        );

        expect(container.firstChild).toBeNull();
    });
});
