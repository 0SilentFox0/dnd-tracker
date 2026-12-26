import { DAY_MS } from '@/lib/constants/platform/time';
import {
    checkRateLimit,
    type RateLimitResult,
} from '@/lib/utils/api/request/rate-limit';

const PER_MINUTE = 3;

const PER_DAY = 20;

export async function checkDemoRateLimit(
    userId: string,
    scope: 'demo-reset' | 'demo-create'
): Promise<RateLimitResult | null> {
    const burst = await checkRateLimit({
        userId,
        scope,
        limit: PER_MINUTE,
        windowSeconds: 60,
    });

    if (!burst.allowed) return burst;

    const daily = await checkRateLimit({
        userId,
        scope: `${scope}-day`,
        limit: PER_DAY,
        windowSeconds: DAY_MS / 1000,
    });

    return daily.allowed ? null : daily;
}
