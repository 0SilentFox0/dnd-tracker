import { stableStringify } from '@/lib/utils/common/records/stable-stringify';

/** The server's refusal of a save made over another tree than the stored one. */
export const TREE_CONFLICT_KEY = 'skillTree.editor.conflict.refused';

/** Names a stored tree by its content: the model has no version column. */
export function treeVersion(skills: unknown): string {
    const text = stableStringify(skills ?? null);

    let hash = 0x811c9dc5;

    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);

    return `${text.length}-${(hash >>> 0).toString(36)}`;
}
