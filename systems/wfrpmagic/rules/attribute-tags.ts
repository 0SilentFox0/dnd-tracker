import { targetHasTag } from '@/systems/wfrp/rules/public';

import type { AttributeEntry } from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';

/** Whether an attribute entry's `tags` filter lets it land on the target */
export function entryReaches(
    entry: Pick<AttributeEntry, 'tags'>,
    target: BattleParticipant
): boolean {
    const { only, except } = entry.tags ?? {};

    const has = (tags: string[]) => tags.some((t) => targetHasTag(target, t));

    return (!only || has(only)) && (!except || !has(except));
}
