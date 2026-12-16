export const SUBSCRIPTION_HREF = '/settings/subscription';

export const PLAN_UPSELL_EVENT = 'plan-upsell';

declare global {
    interface WindowEventMap {
        'plan-upsell': CustomEvent<string>;
    }
}

const GATE_KEYS = ['errors.planLimit', 'errors.planFeature'];

export function planGate(body: unknown): { message?: string } | null {
    if (typeof body !== 'object' || body === null) return null;

    const { errorKey, error } = body as Record<string, unknown>;

    if (typeof errorKey !== 'string' || !GATE_KEYS.includes(errorKey))
        return null;

    return typeof error === 'string' ? { message: error } : {};
}
