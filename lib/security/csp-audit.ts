import { createHash } from 'node:crypto';

export interface CspHeaders {
    'content-security-policy': string | null;
    'content-security-policy-report-only': string | null;
}

export interface CspAudit {
    scripts: number;
    problems: string[];
}

const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;

// comments and the bodies of raw-text elements are consumed whole, so markup inside them is not read as tags
const TOKEN =
    /<!--[\s\S]*?-->|<([a-zA-Z][\w:-]*)((?:\s*[^\s"'<>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>/g;

const RAW_TEXT = new Set(['script', 'style', 'textarea', 'title']);

const SCRIPT_TYPES = new Set([
    '',
    'module',
    'importmap',
    'speculationrules',
    'text/javascript',
    'application/javascript',
]);

interface Tag {
    name: string;
    attrs: Map<string, string>;
    body: string;
}

function* tags(html: string): Generator<Tag> {
    const token = new RegExp(TOKEN);

    for (let m = token.exec(html); m; m = token.exec(html)) {
        if (!m[1]) continue;

        const name = m[1].toLowerCase();

        const attrs = new Map(
            [...m[2].matchAll(ATTRIBUTE)].map((a) => [
                a[1].toLowerCase(),
                a[2] ?? a[3] ?? a[4] ?? '',
            ])
        );

        let body = '';

        if (RAW_TEXT.has(name)) {
            const close = new RegExp(`</${name}\\s*>`, 'gi');

            close.lastIndex = token.lastIndex;

            const end = close.exec(html);

            body = html.slice(token.lastIndex, end?.index);
            token.lastIndex = end ? close.lastIndex : html.length;
        }

        yield { name, attrs, body };
    }
}

/** The one policy that governs scripts; anything else that could is a problem. */
function scriptPolicy(headers: CspHeaders, problems: string[]): string[] {
    const governing = Object.values(headers as unknown as Record<string, string | null>)
        // a repeated header arrives joined by commas
        .flatMap((value) => value?.split(',') ?? [])
        .map((policy) => policy.split(';').map((d) => d.trim()))
        .filter((d) => d.some((x) => /^(script|default)-src/.test(x)));

    if (governing.length !== 1) {
        problems.push(`${governing.length} policies govern scripts, expected 1`);

        return [];
    }

    const sources =
        governing[0].find((d) => d.startsWith('script-src'))?.split(/\s+/) ?? [];

    if (!sources.some((s) => s.startsWith("'nonce-")))
        problems.push('script-src has no nonce');

    for (const unsafe of ["'unsafe-inline'", "'unsafe-eval'"])
        if (sources.includes(unsafe)) problems.push(`script-src has ${unsafe}`);

    return sources;
}

const isScriptLink = ({ name, attrs }: Tag) =>
    name === 'link' &&
    (attrs.get('rel') === 'modulepreload' ||
        (attrs.get('rel') === 'preload' && attrs.get('as') === 'script'));

/** Checks an HTML answer against its own CSP headers, as a browser under `'strict-dynamic'` would. */
export function auditDocument(html: string, headers: CspHeaders): CspAudit {
    const problems: string[] = [];

    const sources = scriptPolicy(headers, problems);

    let scripts = 0;

    for (const tag of tags(html)) {
        const { name, attrs, body } = tag;

        const nonced = sources.includes(`'nonce-${attrs.get('nonce')}'`);

        const describe = () =>
            attrs.get('src') ?? attrs.get('href') ?? body.slice(0, 80);

        for (const [key, value] of attrs)
            if (/^on/.test(key) || /^\s*javascript:/i.test(value))
                problems.push(`inline handler ${key} on <${name}>`);

        if (isScriptLink(tag) && !nonced)
            problems.push(`preload without the nonce: ${describe()}`);

        if (name !== 'script' || !SCRIPT_TYPES.has(attrs.get('type') ?? ''))
            continue;

        scripts++;

        const digest = createHash('sha256').update(body).digest('base64');

        const hashed = !attrs.has('src') && sources.includes(`'sha256-${digest}'`);

        if (!nonced && !hashed)
            problems.push(`script without nonce or hash: ${describe()}`);
    }

    return { scripts, problems };
}
