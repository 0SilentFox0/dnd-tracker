// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    handleApiError,
    resetUnauthorizedRedirect,
} from '../api-error-handler';

const assign = vi.fn();

const payload = (status: number) => ({ status, message: 'm', url: '/api/x' });

describe('handleApiError', () => {
    beforeEach(() => {
        assign.mockClear();
        resetUnauthorizedRedirect();
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.stubGlobal('location', { pathname: '/campaigns', assign });
    });

    it('401 веде на /sign-in один раз', () => {
        handleApiError(payload(401));
        handleApiError(payload(401));

        expect(assign).toHaveBeenCalledTimes(1);
        expect(assign).toHaveBeenCalledWith('/sign-in');
    });

    it('на сторінці входу не редіректить', () => {
        vi.stubGlobal('location', { pathname: '/sign-in', assign });
        handleApiError(payload(401));

        expect(assign).not.toHaveBeenCalled();
    });

    it('інші статуси не редіректять', () => {
        handleApiError(payload(403));
        handleApiError(payload(500));

        expect(assign).not.toHaveBeenCalled();
    });
});

describe('plan gate errors', () => {
    const gate = (errorKey: string, status = 403) => ({
        ...payload(status),
        body: { error: 'Plan limit', errorKey },
    });

    it('emits the upsell event with the translated message', () => {
        const listener = vi.fn();

        window.addEventListener('plan-upsell', listener);

        handleApiError(gate('errors.planLimit'));

        window.removeEventListener('plan-upsell', listener);

        expect(listener).toHaveBeenCalledTimes(1);
        expect((listener.mock.calls[0][0] as CustomEvent).detail).toBe(
            'Plan limit'
        );
    });

    it('ignores other errors', () => {
        const listener = vi.fn();

        window.addEventListener('plan-upsell', listener);

        handleApiError(gate('errors.forbidden'));
        handleApiError(gate('errors.planLimit', 500));

        window.removeEventListener('plan-upsell', listener);

        expect(listener).not.toHaveBeenCalled();
    });
});
