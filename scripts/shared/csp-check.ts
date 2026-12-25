/**
 * Checks the script policy of a built and running app.
 *
 *   pnpm csp:check http://localhost:3000 [--cookie "name=value"] [--manifest .next/prerender-manifest.json] [path...]
 *
 * Without paths it reads the pages that need no session. A redirect is a failure: give a cookie for signed-in pages.
 */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { usesNonce } from '@/lib/security/csp';
import { auditDocument } from '@/lib/security/csp-audit';

const PUBLIC_PATHS = [
    '/sign-in',
    '/sign-up',
    '/forgot-password',
    '/reset-password',
];

async function check(url: string, cookie: string | undefined) {
    const response = await fetch(url, {
        redirect: 'manual',
        headers: { accept: 'text/html', ...(cookie ? { cookie } : {}) },
    });

    if (response.status >= 300 && response.status < 400)
        return {
            scripts: 0,
            problems: [`redirects to ${response.headers.get('location')}`],
        };

    const audit = auditDocument(await response.text(), {
        'content-security-policy': response.headers.get(
            'content-security-policy'
        ),
        'content-security-policy-report-only': response.headers.get(
            'content-security-policy-report-only'
        ),
    });

    if (!audit.scripts) audit.problems.push('no scripts in the answer');

    return audit;
}

function prerenderedUnderNonce(manifest: string): string[] {
    const { routes } = JSON.parse(readFileSync(manifest, 'utf8')) as {
        routes: Record<string, unknown>;
    };

    return Object.keys(routes).filter(usesNonce);
}

async function main() {
    const { values, positionals } = parseArgs({
        allowPositionals: true,
        options: {
            cookie: { type: 'string' },
            manifest: { type: 'string' },
        },
    });

    const [base, ...paths] = positionals;

    if (!base) throw new Error('usage: csp-check <base url> [path...]');

    let failed = 0;

    if (values.manifest) {
        const stale = prerenderedUnderNonce(values.manifest);

        for (const route of stale)
            console.log(`FAIL ${route}: prerendered under a nonce prefix`);

        failed += stale.length;
    }

    for (const path of paths.length ? paths : PUBLIC_PATHS) {
        const { scripts, problems } = await check(
            new URL(path, base).toString(),
            values.cookie
        );

        console.log(
            `${problems.length ? 'FAIL' : 'ok  '} ${path}: ${scripts} scripts`
        );

        for (const problem of problems) console.log(`     ${problem}`);

        failed += problems.length;
    }

    process.exitCode = failed ? 1 : 0;
}

main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
});
