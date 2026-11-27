// @vitest-environment happy-dom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createWrapper } from '@/components/onboarding/__tests__/onboarding-test-utils';
import { WhatsNewDialog } from '@/components/onboarding/WhatsNewDialog';
import * as api from '@/lib/api/onboarding';
import { WHATS_NEW_SHOWN } from '@/lib/onboarding/whats-new';

vi.mock('@/lib/api/onboarding', async () =>
    (
        await import('@/components/onboarding/__tests__/onboarding-test-utils')
    ).onboardingApiMock()
);

afterEach(cleanup);

beforeEach(() => {
    vi.mocked(api.getOnboardingFlags).mockResolvedValue({
        flags: { 'whats-new': WHATS_NEW_SHOWN[WHATS_NEW_SHOWN.length - 1].id },
        audiences: ['dm', 'player'],
    });
});

describe('WhatsNewDialog', () => {
    it('renders nothing while closed and does not mark as seen', async () => {
        render(<WhatsNewDialog open={false} onOpenChange={vi.fn()} />, {
            wrapper: createWrapper(),
        });

        await new Promise((r) => setTimeout(r, 20));

        expect(
            screen.queryByText(`whatsNew.${WHATS_NEW_SHOWN[0].id}.title`)
        ).toBeNull();
        expect(api.setOnboardingFlag).not.toHaveBeenCalled();
    });

    it('opening lists entries, marks the new ones and sets the seen flag', async () => {
        const onOpenChange = vi.fn();

        const view = render(
            <WhatsNewDialog open={false} onOpenChange={onOpenChange} />,
            { wrapper: createWrapper() }
        );

        await waitFor(() => expect(api.getOnboardingFlags).toHaveBeenCalled());
        await new Promise((r) => setTimeout(r, 20));

        view.rerender(<WhatsNewDialog open onOpenChange={onOpenChange} />);

        expect(
            await screen.findByText(`whatsNew.${WHATS_NEW_SHOWN[0].id}.title`)
        ).toBeTruthy();
        await waitFor(() =>
            expect(vi.mocked(api.setOnboardingFlag).mock.calls[0]?.[0]).toEqual(
                { key: 'whats-new', value: WHATS_NEW_SHOWN[0].id }
            )
        );
        await waitFor(() =>
            expect(screen.getAllByText(/whatsNew\.ui\.new/)).toHaveLength(
                WHATS_NEW_SHOWN.length - 1
            )
        );
    });
});
