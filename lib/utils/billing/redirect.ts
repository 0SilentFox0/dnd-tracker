const STRIPE_HOSTS = ['checkout.stripe.com', 'billing.stripe.com'];

export function assertStripeUrl(url: string): string {
    let parsed: URL;

    try {
        parsed = new URL(url);
    } catch {
        throw new Error('Invalid billing redirect');
    }

    if (parsed.protocol !== 'https:' || !STRIPE_HOSTS.includes(parsed.hostname))
        throw new Error('Invalid billing redirect');

    return parsed.toString();
}
