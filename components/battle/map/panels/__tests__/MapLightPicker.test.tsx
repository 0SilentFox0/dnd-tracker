// @vitest-environment happy-dom
import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MapLightPicker } from '../MapLightPicker';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

describe('MapLightPicker', () => {
    it('shows three levels and chooses one', () => {
        const choose = vi.fn();

        const { getByRole } = render(
            <MapLightPicker
                tool={{ current: 'bright', pending: false, choose }}
            />
        );

        expect(
            getByRole('button', { name: 'Світло' }).getAttribute('aria-pressed')
        ).toBe('true');
        fireEvent.click(getByRole('button', { name: 'Темрява' }));
        expect(choose).toHaveBeenCalledWith('darkness');
    });
});
