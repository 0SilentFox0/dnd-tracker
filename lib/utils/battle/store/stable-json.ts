import { createHash } from 'node:crypto';

import { stableStringify } from '@/lib/utils/common/records/stable-stringify';

// client code imports these two from their own file: here they would bring the node:crypto polyfill
export { jsonEqual, stableStringify } from '@/lib/utils/common/records/stable-stringify';

export function hashJson(value: unknown): string {
    return createHash('sha1').update(stableStringify(value)).digest('hex');
}

export const requestDigest = (value: unknown): string =>
    createHash('sha256').update(stableStringify(value)).digest('hex');
