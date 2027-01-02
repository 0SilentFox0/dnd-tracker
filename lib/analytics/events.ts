import {
    hasAnalyticsConsent,
    PENDING_SIGN_UP_COOKIE,
    PENDING_SIGN_UP_MAX_AGE,
    readCookie,
    SIGN_UP_METHODS,
    type SignUpMethod,
} from './consent';

export type AnalyticsEvent =
    | { event: 'sign_up'; method: SignUpMethod }
    | { event: 'campaign_create' };

declare global {
    interface Window {
        dataLayer?: unknown[];
    }
}

const GTM_SCRIPT_ID = 'gtm-script';

const gtmId = () => process.env.NEXT_PUBLIC_GTM_ID?.trim();

/** Only the section: full paths and queries hold invite codes, tokens and campaign ids. */
const safeLocation = () =>
    `${location.origin}/${location.pathname.split('/')[1] ?? ''}`;

function loadGtm(id: string, dataLayer: unknown[]): void {
    if (document.getElementById(GTM_SCRIPT_ID)) return;

    // the Google tag reads gtag commands only as `arguments` objects, not arrays
    function gtag(..._args: unknown[]) {
        // eslint-disable-next-line prefer-rest-params
        dataLayer.push(arguments);
    }

    gtag('consent', 'default', {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
    });
    gtag('set', { page_location: safeLocation(), page_referrer: '' });
    dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });

    const script = document.createElement('script');

    script.id = GTM_SCRIPT_ID;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(script);
}

/** GTM loads with the first event, so the app's private screens are not tracked on their own. */
export function trackEvent(event: AnalyticsEvent): void {
    const id = gtmId();

    if (!id || !hasAnalyticsConsent(document.cookie)) return;

    const dataLayer = (window.dataLayer ??= []);

    loadGtm(id, dataLayer);
    dataLayer.push(event);
}

export function rememberSignUp(method: SignUpMethod): void {
    if (!gtmId() || !hasAnalyticsConsent(document.cookie)) return;

    document.cookie = `${PENDING_SIGN_UP_COOKIE}=${method}; path=/; max-age=${PENDING_SIGN_UP_MAX_AGE}; samesite=lax`;
}

export function flushPendingSignUp(): void {
    const value = readCookie(document.cookie, PENDING_SIGN_UP_COOKIE);

    if (!value) return;

    document.cookie = `${PENDING_SIGN_UP_COOKIE}=; path=/; max-age=0`;

    const method = SIGN_UP_METHODS.find((m) => m === value);

    if (method) trackEvent({ event: 'sign_up', method });
}
