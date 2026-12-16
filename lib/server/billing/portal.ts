import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { getStripe } from '@/lib/server/billing/stripe';
import { ContentError } from '@/lib/utils/api/content-error';

export async function createPortalSession(
    userId: string,
    origin: string
): Promise<{ url: string }> {
    const stripe = getStripe();

    const customer = await prisma.billingCustomer.findUnique({
        where: { userId },
    });

    if (!customer) throw new ContentError(API_ERRORS.NOT_FOUND, 404);

    const configuration = process.env.STRIPE_PORTAL_CONFIGURATION;

    const session = await stripe.billingPortal.sessions.create({
        customer: customer.stripeCustomerId,
        return_url: `${origin}/settings/subscription`,
        ...(configuration && { configuration }),
    });

    return { url: session.url };
}
