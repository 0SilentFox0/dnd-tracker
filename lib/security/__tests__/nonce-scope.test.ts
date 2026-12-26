import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { NONCE_PATH_PREFIXES, usesNonce } from '@/lib/security/csp';
import { PROTECTED_SEGMENTS } from '@/lib/utils/auth/protected-paths';
import nextConfig, { STATIC_CSP_HEADER } from '@/next.config';
import { config as proxyConfig } from '@/proxy';

const APP = path.resolve('app');

/** Dynamic pages that stay without a nonce, each with its reason. */
const EXCEPTIONS: Record<string, string> = {
    '/[...missing]': 'the 404 of any unknown URL: no prefix can name it',
};

/** What makes Next render a segment on every request. */
const DYNAMIC_MARKER =
    /<(LocaleScope|RouteScope)\b|\b(getRequestLocale|getSessionUserId|getAuthUser|requireAuth|cookies|headers)\(|dynamic = 'force-dynamic'/;

interface Page {
    route: string;
    dynamic: boolean;
}

function pages(): Page[] {
    const files = readdirSync(APP, { recursive: true, encoding: 'utf8' })
        .map((f) => f.split(path.sep).join('/'))
        .filter((f) => /(^|\/)page\.tsx?$/.test(f));

    return files.map((file) => {
        const dirs = file.split('/').slice(0, -1);

        const chain = [
            file,
            // the root layout is shared by static and dynamic pages alike
            ...dirs
                .map((_, i) => `${dirs.slice(0, i + 1).join('/')}/layout.tsx`)
                .filter(
                    (f) =>
                        f !== '(app)/layout.tsx' &&
                        existsSync(path.join(APP, f))
                ),
        ].map((f) => readFileSync(path.join(APP, f), 'utf8'));

        const route = `/${dirs.filter((d) => !/^\(.*\)$/.test(d)).join('/')}`;

        const onDemand =
            route.includes('[') &&
            !chain.some((s) => s.includes('generateStaticParams'));

        return {
            route,
            dynamic: onDemand || chain.some((s) => DYNAMIC_MARKER.test(s)),
        };
    });
}

/** A concrete URL of a route pattern. */
const sample = (route: string) =>
    route.replace(/\[\[\.\.\.\w+\]\]|\[\.\.\.\w+\]|\[\w+\]/g, 'x1');

describe('the reach of the nonce policy', () => {
    const all = pages();

    it('reads the pages of the app', () => {
        expect(all.length).toBeGreaterThan(50);
        expect(
            readFileSync('lib/i18n/locale/request-locale.ts', 'utf8'),
            'LocaleScope is a marker because it reads cookies'
        ).toContain('cookies()');
    });

    it('has only dynamic pages under its prefixes: a static page has no nonce', () => {
        expect(
            all.filter((p) => usesNonce(sample(p.route)) && !p.dynamic)
        ).toEqual([]);
    });

    it('covers every dynamic page, or says why not', () => {
        expect(
            all
                .filter((p) => p.dynamic && !usesNonce(sample(p.route)))
                .map((p) => p.route)
        ).toEqual(Object.keys(EXCEPTIONS));
    });

    it('has no dead prefix', () => {
        for (const prefix of NONCE_PATH_PREFIXES)
            expect(
                all.some(
                    (p) =>
                        p.route === prefix || p.route.startsWith(`${prefix}/`)
                ),
                prefix
            ).toBe(true);
    });

    it('covers every signed-in segment that renders a document', () => {
        const rendered = PROTECTED_SEGMENTS.filter((segment) =>
            all.some(
                (p) => p.dynamic && p.route.split('/')[1] === segment
            )
        );

        for (const segment of rendered)
            expect(NONCE_PATH_PREFIXES).toContain(`/${segment}`);
    });
});

describe('the headers of a nonce page', () => {
    const under = NONCE_PATH_PREFIXES.flatMap((p) => [
        p,
        `${p}/x1`,
        `${p}/x1/y2`,
        `${p.toUpperCase()}/x1`,
    ]);

    it('get no static script policy from next.config', async () => {
        const rules = (await nextConfig.headers?.()) ?? [];

        const statics = rules.filter((r) =>
            r.headers.some((h) => h.value === STATIC_CSP_HEADER.value)
        );

        const hit = (url: string) =>
            statics.some((r) => getPathMatch(r.source)(url) !== false);

        for (const url of under) expect(hit(url), url).toBe(false);

        for (const url of ['/', '/ops', '/dev/fx-lab', '/campaignsx'])
            expect(hit(url), url).toBe(true);
    });

    it('come from no other rule with a script policy', async () => {
        const rules = (await nextConfig.headers?.()) ?? [];

        for (const { headers } of rules)
            for (const { key, value } of headers)
                if (
                    key.startsWith('Content-Security-Policy') &&
                    value !== STATIC_CSP_HEADER.value
                )
                    expect(value).not.toMatch(/script-src|default-src/);
    });

    // a path that looks like a file skips the first matcher and would render with no script policy at all
    it('pass the proxy even when the last segment looks like a file', () => {
        for (const prefix of NONCE_PATH_PREFIXES)
            expect(proxyConfig.matcher).toContain(`${prefix}/:path*`);
    });
});
