import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import { nonceCsp, STATIC_REPORT_ONLY_CSP } from '@/lib/security/csp';
import { auditDocument } from '@/lib/security/csp-audit';

const inline = 'window.a = 1 < 2';

const hash = `'sha256-${createHash('sha256').update(inline).digest('base64')}'`;

const policy = `default-src 'self'; script-src 'nonce-N1' 'strict-dynamic' ${hash}`;

const audit = (html: string, reportOnly = policy, enforced = '') =>
    auditDocument(html, {
        'content-security-policy': enforced || null,
        'content-security-policy-report-only': reportOnly || null,
    });

describe('auditDocument', () => {
    it('accepts nonced scripts, a hashed inline one and data blocks', () => {
        const result = audit(
            `<head><link rel="preload" as="script" nonce="N1" href="/a.js"/>` +
                `<script src="/a.js" async="" nonce="N1"></script>` +
                `<script>${inline}</script>` +
                `<script type="application/ld+json">{"a":1}</script></head>` +
                `<body><script nonce="N1">self.__next_f.push(["<script onload=x>"])</script>` +
                `<a href="/x" data-on="1">javascript: the good parts</a></body>`
        );

        expect(result).toEqual({ scripts: 3, problems: [] });
    });

    it.each([
        ['a script without a nonce', '<script src="/a.js"></script>'],
        ['another nonce', '<script nonce="N2">1</script>'],
        ['an inline script with no hash', '<script>alert(1)</script>'],
        [
            'an external script covered by a hash only',
            `<script src="/a.js">${inline}</script>`,
        ],
        [
            'a preload without a nonce',
            '<link rel="preload" href="/a.js" as="script"/>',
        ],
        ['a module preload', '<link rel="modulepreload" href="/a.js">'],
        ['an event handler', '<img src="x" onerror="alert(1)">'],
        ['a javascript: URL', '<a href="javascript:alert(1)">x</a>'],
    ])('reports %s', (_, html) => {
        expect(audit(html).problems).toHaveLength(1);
    });

    it.each([
        ['no policy at all', '', ''],
        ['a static policy', STATIC_REPORT_ONLY_CSP, ''],
        ['a second policy with scripts', policy, `script-src 'unsafe-inline'`],
        ['two policies in one header', `${policy}, default-src *`, ''],
    ])('reports %s', (_, reportOnly, enforced) => {
        expect(audit('', reportOnly, enforced).problems).not.toEqual([]);
    });

    it('reads the real policies, report-only and enforced', () => {
        const html = '<script nonce="N1">1</script>';

        const baseline = "frame-ancestors 'self'; object-src 'none'";

        // tests run as development, where the policy also carries the eval of the dev server
        const production = (enforced: boolean) =>
            nonceCsp('N1', enforced).replace(" 'unsafe-eval'", '');

        expect(audit(html, production(false), baseline).problems).toEqual([]);
        expect(audit(html, '', production(true)).problems).toEqual([]);
    });
});
