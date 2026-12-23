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

const isExternal = (url: URL | null): url is URL =>
    !!url && WEB_PROTOCOLS.has(url.protocol) && url.origin !== SITE;

function hrefOf({ href }: URL): string {
    const youtubeId = parseYoutubeId(href);

    return youtubeId ? youtubeWatchUrl(youtubeId) : href;
}

function linkOf(match: string): string {
    let end = match.length;

    while (end > 0 && TRAILING_PUNCTUATION.has(match[end - 1])) end--;

    const address = match.slice(0, end);

    const url = resolve(address);

    return url ? hrefOf(url) : address;
}

function parsedJson(text: string): unknown {
    if (!/^[[{]/.test(text)) return null;

    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

/** The text read as one address, exactly as a URL field uses it, then every address inside it. */
function linksOfText(raw: string): string[] {
    // a field trims its value, and an import also drops a leading apostrophe
    const text = raw.trim().replace(/^'+/, '').trim();

    const whole = resolve(text);

    if (isExternal(whole) && !/\s/.test(text)) return [hrefOf(whole)];

    const nested = isExternal(whole)
        ? [whole]
        : [...(whole?.searchParams.values() ?? [])]
              .map((value) => resolve(value.trim()))
              .filter(isExternal);

    return [
        ...nested.map(hrefOf),
        ...Array.from(raw.matchAll(ADDRESS), ([match]) => linkOf(match)),
        ...Array.from(raw.matchAll(ENCODED_ADDRESS), ([match]) =>
            linkOf(match.replace(ENCODED_DELIMITER, decodeURIComponent))
        ),
    ];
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

            // an import takes nested data as JSON text, where `\u0068ttps` is an address too
            queue.push(parsedJson(item.trim().replace(/^'+/, '').trim()));
        } else if (Array.isArray(item))
            for (const entry of item) queue.push(entry);
        else if (item && typeof item === 'object')
            for (const [key, entry] of Object.entries(item))
                queue.push(key, entry);
    }

    return links;
}
