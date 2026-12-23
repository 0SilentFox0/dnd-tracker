import { parseYoutubeId, youtubeWatchUrl } from '@/lib/utils/audio/youtube-id';
import { isHostedOnProjectStorage } from '@/lib/utils/common/image-url';

// `//host`, `\\host` and `https:host` are absolute addresses for a URL parser too
const ADDRESS =
    /(?:(?:https?|wss?|ftp):|(?<![^\s"'(=<>[\]|,;])(?=[\\/]{2}))[\\/]*[^\s"'<>`\\/][^\s"'<>`]*/gi;

// a text can carry an address encoded in a query: `/_next/image?url=https%3A%2F%2F…`
const ENCODED_ADDRESS =
    /(?:https?|wss?|ftp)(?:%3a|:(?=%2f|%5c))[^\s"'<>`&]*/gi;

const ENCODED_DELIMITER = /%(?:3a|2f|5c)/gi;

const ADDRESS_CHARS = /[:\\/%]/;

const TRAILING_PUNCTUATION = new Set('.,;:!?)]}*_|');

const WEB_PROTOCOLS = new Set(['http:', 'https:', 'ws:', 'wss:', 'ftp:']);

const SITE = 'https://site.invalid';

/** What a browser opens for the value: tabs and line breaks dropped, `\` read as `/`, a relative address kept on the site. */
function resolve(address: string): URL | null {
    if (URL.canParse(address)) return new URL(address);

    return URL.canParse(address, SITE) ? new URL(address, SITE) : null;
}

function hrefOf({ href }: URL): string {
    const youtubeId = parseYoutubeId(href);

    return youtubeId ? youtubeWatchUrl(youtubeId) : href;
}

function externalHref(url: URL | null): string | null {
    return url && WEB_PROTOCOLS.has(url.protocol) && url.origin !== SITE
        ? hrefOf(url)
        : null;
}

function linkOf(match: string): string {
    let end = match.length;

    while (end > 0 && TRAILING_PUNCTUATION.has(match[end - 1])) end--;

    const address = match.slice(0, end);

    const url = resolve(address);

    return url ? hrefOf(url) : address;
}

// a field trims its value, and an import also drops a leading apostrophe
const fieldText = (raw: string) => raw.trim().replace(/^'+/, '').trim();

/** An import takes nested data as JSON text, where `\u0068ttps` is an address too. */
function parsedJson(raw: string): unknown {
    const text = fieldText(raw);

    if (!/^[[{]/.test(text)) return null;

    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

/** The text read as one address, exactly as a URL field uses it, then every address inside it. */
function linksOfText(raw: string): string[] {
    const text = fieldText(raw);

    const whole = resolve(text);

    const opened = externalHref(whole);

    if (opened && !/\s/.test(text)) return [opened];

    const nested = opened
        ? [opened]
        : Array.from(whole?.searchParams.values() ?? [], (value) =>
              externalHref(resolve(value.trim()))
          );

    return [
        ...nested.filter((link) => link !== null),
        ...Array.from(raw.matchAll(ADDRESS), ([match]) => linkOf(match)),
        ...Array.from(raw.matchAll(ENCODED_ADDRESS), ([match]) =>
            linkOf(match.replace(ENCODED_DELIMITER, decodeURIComponent))
        ),
    ];
}

/** Links of `after` that `before` does not hold. */
export function addedLinks(before: unknown, after: unknown): string[] {
    const links = externalLinks(after);

    if (!links.size) return [];

    const saved = externalLinks(before);

    return [...links].filter((link) => !saved.has(link));
}

/** Every address outside the project storage found in the strings and keys of a JSON value, normalized for comparison. */
export function externalLinks(value: unknown): Set<string> {
    const links = new Set<string>();

    const queue: unknown[] = [value];

    for (const item of queue) {
        if (typeof item === 'string') {
            if (!ADDRESS_CHARS.test(item)) continue;

            for (const link of linksOfText(item))
                if (!isHostedOnProjectStorage(link)) links.add(link);

            queue.push(parsedJson(item));
        } else if (Array.isArray(item))
            for (const entry of item) queue.push(entry);
        else if (item && typeof item === 'object')
            for (const [key, entry] of Object.entries(item))
                queue.push(key, entry);
    }

    return links;
}
