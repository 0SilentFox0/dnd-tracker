// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { flushPendingSignUp, rememberSignUp, trackEvent } from '../events';

const w = window as unknown as { dataLayer?: unknown[] };

const script = () => document.getElementById('gtm-script');

const clear = (name: string) => {
    document.cookie = `${name}=; path=/; max-age=0`;
};

beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_GTM_ID', 'GTM-TEST');
    (
        window as unknown as {
            happyDOM: { settings: Record<string, unknown> };
        }
    ).happyDOM.settings.handleDisabledFileLoadingAsSuccess = true;
    document.cookie = 'cn_consent=granted; path=/';
});

afterEach(() => {
    vi.unstubAllEnvs();
    script()?.remove();
    delete w.dataLayer;
    clear('cn_consent');
    clear('cn_signup');
});

describe('trackEvent', () => {
    it('loads GTM once, sets the consent first and pushes the events', () => {
        trackEvent({ event: 'campaign_create' });
        trackEvent({ event: 'sign_up', method: 'email' });

        expect(document.querySelectorAll('#gtm-script')).toHaveLength(1);
        expect(Array.from(w.dataLayer?.[0] as ArrayLike<unknown>)[0]).toBe(
            'consent'
        );
        expect(w.dataLayer?.slice(-2)).toEqual([
            { event: 'campaign_create' },
            { event: 'sign_up', method: 'email' },
        ]);
    });

    it.each(['no id', 'no consent'])('does nothing with %s', (missing) => {
        if (missing === 'no id') vi.stubEnv('NEXT_PUBLIC_GTM_ID', '');
        else clear('cn_consent');

        trackEvent({ event: 'campaign_create' });

        expect(script()).toBeNull();
        expect(w.dataLayer).toBeUndefined();
    });
});

describe('a sign-up carried over a redirect', () => {
    it('is reported once', () => {
        rememberSignUp('google');
        flushPendingSignUp();
        flushPendingSignUp();

        expect(
            w.dataLayer?.filter(
                (e) => (e as { event?: string }).event === 'sign_up'
            )
        ).toEqual([{ event: 'sign_up', method: 'google' }]);
    });

    it('ignores an unknown method', () => {
        document.cookie = 'cn_signup=x; path=/';
        flushPendingSignUp();

        expect(w.dataLayer).toBeUndefined();
    });
});
