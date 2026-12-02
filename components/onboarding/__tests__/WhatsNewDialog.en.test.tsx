// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createWrapper } from '@/components/onboarding/__tests__/onboarding-test-utils';
import { WhatsNewDialog } from '@/components/onboarding/WhatsNewDialog';
import * as api from '@/lib/api/onboarding';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { WHATS_NEW_SHOWN } from '@/lib/onboarding/whats-new';

enableRealIntl();
vi.mock('@/lib/api/onboarding', async () =>
    (
        await import('@/components/onboarding/__tests__/onboarding-test-utils')
    ).onboardingApiMock()
);

Object.assign(Element.prototype, {
    hasPointerCapture: () => false,
    releasePointerCapture: () => {},
    setPointerCapture: () => {},
    scrollIntoView: () => {},
});

afterEach(cleanup);

describe('WhatsNewDialog in English', () => {
    it('lists entries in English without Cyrillic or raw keys', async () => {
        vi.mocked(api.getOnboardingFlags).mockResolvedValue({
            flags: {},
            audiences: ['dm', 'player'],
        });

        const Wrapper = createWrapper();

        await renderWithIntl(
            <Wrapper>
                <WhatsNewDialog open onOpenChange={vi.fn()} />
            </Wrapper>,
            { locale: 'en', namespaces: ['common', 'whatsNew'] }
        );

        const dialog = await screen.findByRole('dialog');

        expect(dialog.textContent).toContain("What's new");
        expect(dialog.textContent).not.toMatch(/[А-Яа-яІіЇїЄє]/);
        expect(dialog.textContent).not.toContain(WHATS_NEW_SHOWN[0].id + '.');
    });
});
