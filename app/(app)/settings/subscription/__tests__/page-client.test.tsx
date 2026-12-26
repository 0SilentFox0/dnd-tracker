// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SubscriptionClient } from '../page-client';

import { PLAN_FEATURES, PLAN_LIMITS } from '@/lib/constants/platform/plans';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type { BillingState } from '@/types/platform/billing';

enableRealIntl();

const checkout = vi.fn();

const openPortal = vi.fn();

let state: BillingState;

vi.mock('@/lib/hooks/billing', () => ({
    useBilling: () => ({ billing: state, isLoading: false, error: null }),
    useCheckout: () => ({ checkout, isPending: false, error: null }),
    useBillingPortal: () => ({ openPortal, isPending: false, error: null }),
    useCheckoutReturn: () => null,
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

const free = (over: Partial<BillingState> = {}): BillingState => ({
    plan: 'free',
    source: 'free',
    grant: null,
    status: null,
    interval: null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    trialUsed: false,
    isAdmin: false,
    currency: null,
    mode: 'on',
    limits: PLAN_LIMITS.free,
    features: PLAN_FEATURES.free,
    usage: { campaigns: 1 },
    ...over,
});

const render = () =>
    renderWithIntl(<SubscriptionClient />, {
        locale: 'en',
        namespaces: ['common', 'validation', 'billing'],
    });

describe('SubscriptionClient', () => {
    it('offers the trial on Hero and starts a yearly checkout', async () => {
        state = free();

        await render();

        expect(screen.getByText('14 days free, cancel anytime')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: /free trial/ }));

        expect(checkout).toHaveBeenCalledWith({
            plan: 'hero',
            interval: 'year',
            currency: 'eur',
        });
        expect(screen.getByText('Campaigns: 1 of 1')).toBeTruthy();
    });

    it('falls back to Upgrade once the trial is used', async () => {
        state = free({ trialUsed: true });

        await render();

        expect(screen.queryByRole('button', { name: /free trial/ })).toBeNull();
        expect(screen.getAllByRole('button', { name: 'Upgrade' })).toHaveLength(2);
    });

    it('routes plan changes of a paying user through the portal', async () => {
        state = free({
            plan: 'hero',
            status: 'active',
            interval: 'month',
            currentPeriodEnd: '2027-01-20T00:00:00.000Z',
            cancelAtPeriodEnd: true,
            limits: PLAN_LIMITS.hero,
        });

        await render();

        expect(screen.getByText(/Cancels on/)).toBeTruthy();
        expect(
            screen.getByRole('button', { name: 'Current plan' })
        ).toHaveProperty('disabled', true);

        fireEvent.click(screen.getAllByRole('button', { name: 'Change in portal' })[0]);

        expect(openPortal).toHaveBeenCalled();
        expect(checkout).not.toHaveBeenCalled();
    });

    it("sends the customer's existing currency to checkout", async () => {
        state = free({ currency: 'pln' });

        await render();

        fireEvent.click(screen.getByRole('button', { name: /free trial/ }));

        expect(checkout).toHaveBeenCalledWith(
            expect.objectContaining({ currency: 'pln' })
        );
    });

    it('shows an admin note instead of upgrade buttons', async () => {
        state = free({
            plan: 'legend',
            source: 'admin',
            isAdmin: true,
            limits: PLAN_LIMITS.legend,
        });

        await render();

        expect(screen.getByText(/Admin access/)).toBeTruthy();
        expect(screen.queryByRole('button', { name: /Upgrade|trial/ })).toBeNull();
        expect(
            screen.queryByRole('button', { name: 'Change in portal' })
        ).toBeNull();
    });

    it('shows a gifted plan, offers no checkout at or below it, keeps the portal for a Stripe sub', async () => {
        state = free({
            plan: 'legend',
            source: 'grant',
            grant: { plan: 'legend', expiresAt: '2999-03-01T23:59:59.999Z' },
            status: 'active',
            interval: 'month',
            currentPeriodEnd: '2999-01-01T00:00:00.000Z',
            limits: PLAN_LIMITS.legend,
        });

        await render();

        expect(
            screen.getByText(/Legend — granted by the administrator \(until/)
        ).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Upgrade' })).toBeNull();
        expect(screen.queryByRole('button', { name: /free trial/ })).toBeNull();
        expect(
            screen.queryByRole('button', { name: 'Change in portal' })
        ).toBeNull();

        fireEvent.click(
            screen.getByRole('button', { name: 'Manage subscription' })
        );

        expect(openPortal).toHaveBeenCalled();
    });

    it('still offers a higher plan than the gifted one', async () => {
        state = free({
            plan: 'hero',
            source: 'grant',
            grant: { plan: 'hero', expiresAt: null },
            limits: PLAN_LIMITS.hero,
        });

        await render();

        expect(
            screen.getByText('Hero — granted by the administrator (no end date)')
        ).toBeTruthy();
        expect(screen.getAllByRole('button', { name: 'Upgrade' })).toHaveLength(1);
    });

    it('shows Free instead of a bare 0 and a comparison with storage framed as uploads', async () => {
        state = free();

        await render();

        expect(
            screen.getAllByText('Free', { selector: 'p' }).length
        ).toBeGreaterThanOrEqual(2);
        expect(screen.queryByText('0')).toBeNull();
        expect(screen.getByText('Compare plans')).toBeTruthy();
        expect(screen.getByText('Storage for your files')).toBeTruthy();
        expect(screen.getByText(/we don't provide them/)).toBeTruthy();
        expect(screen.getByText('World maps you upload')).toBeTruthy();
        expect(screen.getByText('up to 3')).toBeTruthy();
        expect(screen.getByText('Everything in Hero, plus:')).toBeTruthy();
    });

    it('off mode: no prices or checkout, a coming-soon note and the current access', async () => {
        state = free({ mode: 'off', features: PLAN_FEATURES.legend });

        await render();

        expect(screen.getByText(/Plans and payments are coming soon/)).toBeTruthy();
        expect(screen.getByText('All features are open for now.')).toBeTruthy();
        expect(screen.queryByRole('button', { name: /Upgrade|trial/ })).toBeNull();
        expect(screen.queryByText('Compare plans')).toBeNull();
    });

    it('off mode: shows the grant, never a manage button', async () => {
        state = free({
            mode: 'off',
            plan: 'legend',
            source: 'grant',
            grant: { plan: 'legend', expiresAt: null },
            status: 'active',
            limits: PLAN_LIMITS.legend,
        });

        await render();

        expect(
            screen.getByText('Legend — granted by the administrator (no end date)')
        ).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Manage subscription' })).toBeNull();
    });
});
