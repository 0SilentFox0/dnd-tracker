// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const sync = vi.hoisted(() => vi.fn());

const user = vi.hoisted(() => ({
    value: null as { id: string; email?: string } | null,
}));

vi.mock('@/lib/hooks/auth', () => ({ useSessionUser: () => user.value }));
vi.mock('@/lib/hooks/notifications', () => ({
    useNotificationsSync: sync,
}));

import { NotificationsSync } from '@/components/notifications/NotificationsSync';

afterEach(() => {
    cleanup();
    sync.mockClear();
});

describe('NotificationsSync', () => {
    it('subscribes for a signed-in user', () => {
        user.value = { id: 'u1', email: 'a@x.com' };

        render(<NotificationsSync />);

        expect(sync).toHaveBeenCalledWith('u1');
    });

    it('passes null without an email', () => {
        user.value = { id: 'u1' };

        render(<NotificationsSync />);

        expect(sync).toHaveBeenCalledWith(null);
    });
});
