import { randomBytes } from 'node:crypto';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

export function newContentId(): string {
    const bytes = randomBytes(24);

    return 'c' + Array.from(bytes, (b) => ALPHABET[b % 36]).join('');
}
