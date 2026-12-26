import { toClassForReference } from '@/systems/d20/rules/classes/reference/reference';
import type { GameClassData } from '@/systems/d20/types/classes';
import type { ClassForReference } from '@/types/content/info-reference';

export function toClassReferencePreview(
    data: Omit<GameClassData, 'id'>,
    ctx: { id?: string }
): ClassForReference {
    return toClassForReference({ ...data, id: ctx.id ?? '' });
}
