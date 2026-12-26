import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { BILLING_MODES, type BillingMode } from '@/lib/constants/platform/plans';
import { prisma } from '@/lib/db';
import { isAdmin } from '@/lib/utils/api/access/admin-access';
import { ContentError } from '@/lib/utils/api/content-error';
import { isBillingActive } from '@/lib/utils/billing/plan';
import { logger } from '@/lib/utils/common/logger';

let warnedInvalidMode = false;

export function billingMode(): BillingMode {
    const value = process.env.BILLING_MODE?.trim().toLowerCase();

    if ((BILLING_MODES as readonly string[]).includes(value ?? ''))
        return value as BillingMode;

    if (value && !warnedInvalidMode) {
        warnedInvalidMode = true;
        logger.error('[billing] BILLING_MODE is set to an invalid value, billing stays off', {
            allowed: BILLING_MODES,
        });
    }

    return 'off';
}

export function billingActiveFor(user: {
    id: string;
    email: string | null;
}): boolean {
    return isBillingActive(billingMode(), isAdmin(user));
}

export async function assertBillingActive(userId: string): Promise<void> {
    const mode = billingMode();

    if (mode === 'on') return;

    if (mode === 'admins') {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, email: true },
        });

        if (user && billingActiveFor(user)) return;
    }

    throw new ContentError(API_ERRORS.BILLING_DISABLED, 404);
}
