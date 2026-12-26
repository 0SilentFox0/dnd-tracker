// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UserPlanGrant } from '../UserPlanGrant';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type { AdminUserDetail } from '@/types/platform/admin';

enableRealIntl();

const m = vi.hoisted(() => ({
    confirm: vi.fn(),
    grant: vi.fn(),
    revoke: vi.fn(),
}));

vi.mock('@/lib/hooks/admin', () => ({
    useAdminUserActions: () => ({
        grantPlan: { mutate: m.grant, isPending: false, error: null },
        revokePlan: { mutate: m.revoke, isPending: false, error: null },
    }),
}));
vi.mock('@/lib/hooks/common', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/common')>()),
    useConfirm: () => m.confirm,
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

const user = (plan: AdminUserDetail['user']['plan']) =>
    ({ id: 'u1', displayName: 'Ann', plan }) as AdminUserDetail['user'];

const render = (plan: AdminUserDetail['user']['plan']) =>
    renderWithIntl(<UserPlanGrant user={user(plan)} />, {
        locale: 'en',
        namespaces: ['common', 'admin', 'billing'],
    });

describe('UserPlanGrant', () => {
    it('grants Legend without an end date after confirmation', async () => {
        m.confirm.mockResolvedValue(true);

        await render({ plan: 'free', source: 'free', grant: null });

        expect(screen.queryByRole('button', { name: 'Revoke gift' })).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Grant plan' }));

        await waitFor(() =>
            expect(m.grant).toHaveBeenCalledWith(
                { plan: 'legend', expiresAt: null, note: null }
            )
        );
    });

    it('does nothing when the confirmation is declined', async () => {
        m.confirm.mockResolvedValue(false);

        await render({ plan: 'free', source: 'free', grant: null });

        fireEvent.click(screen.getByRole('button', { name: 'Grant plan' }));
        await waitFor(() => expect(m.confirm).toHaveBeenCalled());

        expect(m.grant).not.toHaveBeenCalled();
    });

    it('revokes an existing grant', async () => {
        m.confirm.mockResolvedValue(true);

        await render({
            plan: 'hero',
            source: 'grant',
            grant: { plan: 'hero', expiresAt: '2999-03-01T23:59:59.999Z', note: null },
        });

        expect(screen.getByText('Hero · gift until 2999-03-01')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Revoke gift' }));

        await waitFor(() => expect(m.revoke).toHaveBeenCalled());
    });

    it('keeps the end date and note after an update, so the next one does not wipe them', async () => {
        m.confirm.mockResolvedValue(true);
        m.grant.mockImplementation((_body, opts) => opts?.onSuccess?.());

        await render({
            plan: 'hero',
            source: 'grant',
            grant: { plan: 'hero', expiresAt: '2999-03-01T23:59:59.999Z', note: 'beta' },
        });

        const update = screen.getByRole('button', { name: 'Update gift' });

        fireEvent.click(update);
        await waitFor(() => expect(m.grant).toHaveBeenCalledTimes(1));
        fireEvent.click(update);
        await waitFor(() => expect(m.grant).toHaveBeenCalledTimes(2));

        expect(m.grant.mock.calls[1][0]).toEqual({
            plan: 'hero',
            expiresAt: '2999-03-01',
            note: 'beta',
        });
    });
});
