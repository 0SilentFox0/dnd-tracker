import { mapScaleRefs } from './rename-scale';

import { isCustomConditionKey } from '@/lib/utils/abilities/schema/kinds';
import { isBundledStaticAsset, isSharedAssetUrl } from '@/lib/utils/common/image-url';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { CONTENT_ID_RE } from '@/lib/utils/content/content-id';
import { collectKeysAndStrings } from '@/lib/utils/content/remap-ids';

export function scaleRefsOf(node: unknown): string[] {
    const found = new Set<string>();

    mapScaleRefs(node, (id) => {
        found.add(id);

        return id;
    });

    return [...found];
}

export const conditionRefsOf = (node: unknown): string[] =>
    [...collectKeysAndStrings(node)].filter(isCustomConditionKey);

export const contentIdsOf = (node: unknown): string[] =>
    [...collectKeysAndStrings(node)].filter((s) => CONTENT_ID_RE.test(s));

const travels = (icon: string) =>
    icon.startsWith('ui:') ||
    isBundledStaticAsset(icon) ||
    isSharedAssetUrl(icon);

const REF_KEYS = {
    unitId: 'units',
    spellId: 'spells',
    spellIds: 'spells',
} as const;

/** What the fields that name a creature or a spell hold, whatever its shape */
export function contentRefsOf(
    node: unknown,
    found = { units: new Set<string>(), spells: new Set<string>() }
) {
    if (Array.isArray(node))
        for (const item of node) contentRefsOf(item, found);
    else if (isRecord(node))
        for (const [key, value] of Object.entries(node)) {
            const kind = Object.hasOwn(REF_KEYS, key)
                ? REF_KEYS[key as keyof typeof REF_KEYS]
                : undefined;

            if (kind)
                for (const id of [value].flat())
                    if (typeof id === 'string') found[kind].add(id);

            contentRefsOf(value, found);
        }

    return found;
}

export const REF_RE = /^ref:\d+$/;

/** A row of some campaign, named by its id instead of a `ref:N` */
export const namesForeignRow = (node: unknown): boolean => {
    const { units, spells } = contentRefsOf(node);

    return (
        contentIdsOf(node).length > 0 ||
        [...units, ...spells].some((id) => !REF_RE.test(id))
    );
};

/** Icons from a campaign's own files or a foreign site are removed */
export function dropForeignIcons<T>(node: T): { value: T; dropped: boolean } {
    let dropped = false;

    const walk = (current: unknown): unknown => {
        if (Array.isArray(current)) return current.map(walk);

        if (!isRecord(current)) return current;

        return Object.fromEntries(
            Object.entries(current).flatMap(([key, value]) => {
                if (key !== 'icon' || typeof value !== 'string' || !value)
                    return [[key, walk(value)]];

                if (travels(value)) return [[key, value]];

                dropped = true;

                return [];
            })
        );
    };

    return { value: walk(node) as T, dropped };
}
