export type NoSourceReason = 'noApi' | 'notUsed';

/** Limit metrics no provider API can feed: the dashboard explains instead of showing n/a. */
export const LIMIT_NO_SOURCE: Record<string, NoSourceReason> = {
    'provider.pusher.connections': 'noApi',
    'provider.supabase.egress_bytes': 'noApi',
    'provider.upstash.commands_month': 'notUsed',
};

export function providerNoSource(
    provider: string,
    limits: { provider: string; id: string }[]
): NoSourceReason | null {
    const own = limits.filter((l) => l.provider === provider);

    if (own.length === 0 || !own.every((l) => l.id in LIMIT_NO_SOURCE))
        return null;

    return LIMIT_NO_SOURCE[own[0].id];
}
