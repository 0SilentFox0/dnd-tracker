import {
    byteLength,
    COMPENDIUM_LIMITS,
    COMPENDIUM_MATERIAL_KINDS,
    type JsonRecord,
} from '@/lib/constants/content/compendium-import';
import { moduleVocab } from '@/lib/utils/rules/systems/vocab';

const WORDS = moduleVocab('compendiumKinds');

const CATEGORIES = WORDS.flatMap(({ id, group }) =>
    group ? [{ id, group }] : []
);

export const COMPENDIUM_KINDS: readonly string[] = CATEGORIES.map((c) => c.id);

/** Groups in the order the bases name them, each with its categories */
export const CATEGORY_GROUPS = [
    ...new Set(CATEGORIES.map((c) => c.group)),
].map((id) => ({
    id,
    kinds: CATEGORIES.filter((c) => c.group === id).map((c) => c.id),
}));

export const COMPENDIUM_REF_KINDS: Record<string, string> = Object.fromEntries(
    WORDS.flatMap(({ id, ref }) => (ref ? [[id, ref] as const] : []))
);

export const recordSizeLimited = (kind: string) =>
    COMPENDIUM_KINDS.includes(kind) &&
    !(COMPENDIUM_MATERIAL_KINDS as readonly string[]).includes(kind);

export function oversizedRecordKind(
    root: JsonRecord,
    kinds: Iterable<string> = Object.keys(root)
): string | undefined {
    for (const kind of kinds) {
        const rows = root[kind];

        if (
            recordSizeLimited(kind) &&
            Array.isArray(rows) &&
            rows.some(
                (row) =>
                    byteLength(JSON.stringify(row)) >
                    COMPENDIUM_LIMITS.recordBytes
            )
        )
            return kind;
    }

    return undefined;
}
