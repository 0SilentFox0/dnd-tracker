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
