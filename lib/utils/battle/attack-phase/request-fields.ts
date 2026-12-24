import { moduleVocab } from '@/lib/utils/rules/systems/vocab';

/** An attack body whose old module field names are replaced by the current ones */
export function currentAttackFields<T extends object>(body: T): T {
    const next = { ...body } as Record<string, unknown>;

    for (const { id, field } of moduleVocab('attackFields')) {
        if (!(id in next)) continue;

        next[field] ??= next[id];
        delete next[id];
    }

    return next as T;
}
