import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { recreateCustomer } from '@/lib/server/billing/customer';
import { assertBillingActive } from '@/lib/server/billing/mode';
import { getStripe, isStripeNotFound } from '@/lib/server/billing/stripe';
import { ContentError } from '@/lib/utils/api/content-error';
import { logger } from '@/lib/utils/common/logger';

let warnedNoConfiguration = false;

export async function createPortalSession(
    userId: string,
    origin: string
): Promise<{ url: string }> {
    await assertBillingActive(userId);

    const stripe = getStripe();

    const customer = await prisma.billingCustomer.findUnique({
        where: { userId },
    });

    if (!customer) throw new ContentError(API_ERRORS.NOT_FOUND, 404);

    const configuration = process.env.STRIPE_PORTAL_CONFIGURATION;

    if (!configuration && !warnedNoConfiguration) {
        warnedNoConfiguration = true;
        logger.warn('[billing] STRIPE_PORTAL_CONFIGURATION is unset, plan switching is unavailable');
    }

    const open = (stripeCustomerId: string) =>
        stripe.billingPortal.sessions.create({
            customer: stripeCustomerId,
            return_url: `${origin}/settings/subscription`,
            ...(configuration && { configuration }),
        });

    try {
        return { url: (await open(customer.stripeCustomerId)).url };
    } catch (error) {
        if (!isStripeNotFound(error)) throw error;
    }

    const fresh = await recreateCustomer(userId, null, customer.stripeCustomerId);

    return { url: (await open(fresh.stripeCustomerId)).url };
}
