// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TurnRestrictionNotice } from '@/components/battle/turn/TurnRestrictionNotice';
import { render } from '@/lib/i18n/test/render-uk';

vi.unmock('next-intl');

describe('TurnRestrictionNotice', () => {
    afterEach(cleanup);

    it('renders each line', () => {
        render(<TurnRestrictionNotice lines={['First', 'Second']} />);

        expect(screen.getByText('First')).toBeTruthy();
        expect(screen.getByText('Second')).toBeTruthy();
    });

    it('renders nothing for no lines', () => {
        render(<TurnRestrictionNotice lines={[]} />);

        expect(screen.queryByTestId('turn-restrictions')).toBeNull();
    });
});
