import type { ApiErrorPayload } from '@/lib/api/client';
import { PLAN_UPSELL_EVENT, planGate } from '@/lib/utils/billing/upsell';

let redirecting = false;

export function resetUnauthorizedRedirect() {
    redirecting = false;
}

export function handleApiError({ status, message, url, body }: ApiErrorPayload) {
    if (typeof window === 'undefined') return;

    console.error('[API Error]', status, url, message);

    const gate = status === 403 ? planGate(body) : null;

    if (gate)
        window.dispatchEvent(
            new CustomEvent(PLAN_UPSELL_EVENT, {
                detail: gate.message || message,
            })
        );

    if (
        status !== 401 ||
        redirecting ||
        window.location.pathname.startsWith('/sign-in')
    )
        return;

    redirecting = true;
    window.location.assign('/sign-in');
}
