import { isDocEmpty, isSecret, stripSecrets } from '@/lib/utils/scenario/doc';
import type { RichDoc, RichNode } from '@/types/campaign/scenario';

/** What players get of a chapter; `mixed`: visible text next to a secret */
export type LoreVisibility = 'open' | 'mixed' | 'empty' | 'secretOnly';

const holdsSecret = (node: RichNode): boolean =>
    isSecret(node) || (node.content ?? []).some(holdsSecret);

export function loreVisibility(doc: RichDoc): LoreVisibility {
    const secret = doc.content.some(holdsSecret);

    if (isDocEmpty(stripSecrets(doc))) return secret ? 'secretOnly' : 'empty';

    return secret ? 'mixed' : 'open';
}
