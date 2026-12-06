// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { WorldFilterLegend } from '../WorldFilterLegend';

import { render } from '@/components/ui/__tests__/uk-intl';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

describe('WorldFilterLegend', () => {
    it('keeps the filters collapsed until the icon button is pressed', () => {
        render(
            <WorldFilterLegend>
                <span>chips</span>
            </WorldFilterLegend>
        );

        expect(screen.queryByText('chips')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Шари й сліди' }));

        expect(screen.getByText('chips')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Шари й сліди' }));
    });
});
