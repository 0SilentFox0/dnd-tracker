// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { TurnRestrictionNotice } from '@/components/battle/turn/TurnRestrictionNotice';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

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
