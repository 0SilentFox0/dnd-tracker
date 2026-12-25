import { stableStringify } from '@/lib/utils/common/stable-stringify';

/** Names a stored tree by its content: the model has no version column. */
export function treeVersion(skills: unknown): string {
    const text = stableStringify(skills ?? null);

    let hash = 0x811c9dc5;

    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);

    return `${text.length}-${(hash >>> 0).toString(36)}`;
}
