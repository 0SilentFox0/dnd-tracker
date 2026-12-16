export const SUBSCRIPTION_HREF = '/settings/subscription';

export const PLAN_UPSELL_EVENT = 'plan-upsell';

const GATE_KEYS = ['errors.planLimit', 'errors.planFeature'];

export const isPlanGateError = (errorKey: unknown): boolean =>
    typeof errorKey === 'string' && GATE_KEYS.includes(errorKey);

export function planGateMessage(body: unknown): string | null {
    const { errorKey, error } = (body ?? {}) as {
        errorKey?: unknown;
        error?: unknown;
    };

    if (!isPlanGateError(errorKey)) return null;

    return typeof error === 'string' ? error : '';
}
