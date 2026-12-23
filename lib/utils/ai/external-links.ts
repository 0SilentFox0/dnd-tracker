import { parseYoutubeId, youtubeWatchUrl } from '@/lib/utils/audio/youtube-id';
import { isHostedOnProjectStorage } from '@/lib/utils/common/image-url';

// `//host`, `\\host` and `https:host` are absolute addresses for a URL parser too
const ADDRESS =
    /(?:(?:https?|wss?|ftp):|(?<![^\s"'(=<>[\]|,;])(?=[\\/]{2}))[\\/]*[^\s"'<>`\\/][^\s"'<>`]*/gi;

// an address can hide encoded in a query: `/_next/image?url=https%3A%2F%2F…`
const ENCODED_DELIMITER = /%(?:3a|2f|5c)/gi;

const TRAILING_PUNCTUATION = new Set('.,;:!?)]}*_|');

/** A URL parser drops tabs, line breaks and control characters, so a one-word value is read without them. */
function readable(text: string): string {
    const flat = text.replace(/\p{Cc}/gu, '');

    return (/\s/.test(flat.trim()) ? text : flat).replace(
        ENCODED_DELIMITER,
        decodeURIComponent
    );
}

function linkOf(match: string): string {
    let end = match.length;

    while (end > 0 && TRAILING_PUNCTUATION.has(match[end - 1])) end--;

    const address = match.slice(0, end);

    const youtubeId = parseYoutubeId(address);

    if (youtubeId) return youtubeWatchUrl(youtubeId);

    try {
        return new URL(/^[\\/]/.test(address) ? `https:${address}` : address)
            .href;
    } catch {
        return address;
    }
}

/** Every address outside the project storage found in the strings and keys of a JSON value, normalized for comparison. */
export function externalLinks(value: unknown): Set<string> {
    const links = new Set<string>();

    const queue: unknown[] = [value];

    for (const item of queue) {
        if (typeof item === 'string')
            for (const [match] of readable(item).matchAll(ADDRESS)) {
                const link = linkOf(match);

                if (!isHostedOnProjectStorage(link)) links.add(link);
            }
        else if (Array.isArray(item)) for (const entry of item) queue.push(entry);
        else if (item && typeof item === 'object')
            for (const [key, entry] of Object.entries(item))
                queue.push(key, entry);
    }

    return links;
}
