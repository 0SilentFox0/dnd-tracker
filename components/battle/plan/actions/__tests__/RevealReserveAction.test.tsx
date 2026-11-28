// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/hud/fonts', () => ({
    hudFontClassName: '',
    HUD_SURFACE: 'hud-surface',
}));

import { RevealReserveAction } from '../RevealReserveAction';

import type { PlanRoster } from '@/lib/hooks/battles';
import { render } from '@/lib/i18n/test/render-uk';

vi.unmock('next-intl');

const roster: PlanRoster = {
    entries: [],
    reserve: [],
    nameOf: () => '',
    isPrepared: false,
    map: null,
};

const mount = (storedRefs?: ReadonlySet<string>) =>
    render(
        <RevealReserveAction
            action={{ type: 'revealReserve', participantIds: ['gone'] }}
            roster={roster}
            campaignId="c1"
            issues={[]}
            onChange={vi.fn()}
            storedRefs={storedRefs}
        />
    );

afterEach(cleanup);

describe('RevealReserveAction', () => {
    it('labels an id from the stored plan as already revealed', () => {
        mount(new Set(['gone']));

        expect(screen.getByText('Уже розкрито')).toBeTruthy();
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('keeps the invalid label for an unknown id', () => {
        mount(new Set());

        expect(screen.getByRole('alert')).toBeTruthy();
        expect(screen.queryByText('Уже розкрито')).toBeNull();
    });
});
