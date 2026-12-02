import type {
    SpellResolution,
    SpellTargetFilter,
} from '@/lib/utils/spells/model/schema';

export type SaveResolution = Extract<SpellResolution, { kind: 'save' }>;

const isEmpty = (value: unknown) =>
    value === undefined || (Array.isArray(value) && value.length === 0);

export function setFilterField<K extends keyof SpellTargetFilter>(
    f: SpellTargetFilter | undefined,
    key: K,
    value: SpellTargetFilter[K] | undefined
): SpellTargetFilter | undefined {
    const next: SpellTargetFilter = { ...f };

    if (isEmpty(value)) delete next[key];
    else next[key] = value as SpellTargetFilter[K];

    return Object.keys(next).length > 0 ? next : undefined;
}

export function setSaveExtra(
    res: SaveResolution,
    patch: Partial<Pick<SaveResolution, 'immunityAfterSave' | 'saveModeIf'>>
): SaveResolution {
    const next: SaveResolution = { ...res };

    for (const key of Object.keys(patch) as (keyof typeof patch)[]) {
        if (isEmpty(patch[key])) delete next[key];
        else (next as Record<string, unknown>)[key] = patch[key];
    }

    return next;
}
