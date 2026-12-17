import { NextResponse } from 'next/server';

import { requireAuth, requireDM } from '@/lib/utils/api/api-auth';

const TTL_MS = 30_000;

const MAX_ENTRIES = 500;

const granted = new Map<string, number>();

// Ink relays fire many times a second; a demoted DM may keep relaying for up to TTL_MS.
export async function requireDMForRelay(
    campaignId: string
): Promise<{ userId: string } | NextResponse> {
    const auth = await requireAuth();

    if (auth instanceof NextResponse) return auth;

    const key = `${auth.userId}:${campaignId}`;

    const exp = granted.get(key);

    if (exp !== undefined && Date.now() < exp) return { userId: auth.userId };

    const access = await requireDM(campaignId);

    if (access instanceof NextResponse) {
        granted.delete(key);

        return access;
    }

    if (granted.size >= MAX_ENTRIES) granted.clear();

    granted.set(key, Date.now() + TTL_MS);

    return { userId: access.userId };
}
