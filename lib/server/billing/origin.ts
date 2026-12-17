import 'server-only';

/** Return URLs must not follow a spoofable Host header; the request origin is only the dev fallback. */
export function billingOrigin(req: Request): string {
    const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();

    if (configured)
        try {
            return new URL(configured).origin;
        } catch {
            // a malformed value falls through to the request origin
        }

    return new URL(req.url).origin;
}
