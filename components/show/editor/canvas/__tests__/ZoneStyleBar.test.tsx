// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ZoneStyleBar } from '../ZoneStyleBar';

import type { ZoneTools } from '@/lib/hooks/show';
import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

describe('ZoneStyleBar', () => {
    it.each(['1', '2', '3'])('shape tile %s shows its hotkey in the tooltip', async (digit) => {
        const zones = { shape: 'rect', setShape: vi.fn() } as unknown as ZoneTools;

        render(<ZoneStyleBar zones={zones} />, { wrapper: IntlWrapper });

        fireEvent.focus(screen.getAllByRole('button')[Number(digit) - 1]);

        await screen.findAllByText(/—/);

        expect(
            [...document.querySelectorAll('kbd')].map((k) => k.textContent)
        ).toContain(digit);
    });
});
