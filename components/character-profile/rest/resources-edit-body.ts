import { changedFields } from '@/lib/utils/common/records/changed-fields';
import type { ResourcesEditBody } from '@/types/characters/operations';

interface ResourceValues {
    hp: string;
    extra: Record<string, string>;
    spent: Record<string, string>;
    scales?: Record<string, string>;
}

/** Only what differs from the opening values: play goes on behind the dialog */
export function resourcesEditBody(
    opened: ResourceValues,
    now: ResourceValues,
    poolKeys: ReadonlySet<string>
): ResourcesEditBody {
    const charges = Object.fromEntries(
        Object.entries(changedFields(opened.spent, now.spent)).flatMap(
            ([key, value]) => (value?.trim() ? [[key, Number(value)]] : [])
        )
    );

    const scales = Object.fromEntries(
        Object.entries(
            changedFields(opened.scales ?? {}, now.scales ?? {})
        ).flatMap(([id, value]) =>
            value?.trim() ? [[id, Number(value)]] : []
        )
    );

    const changed = changedFields(opened.extra, now.extra);

    const extraBy = (isPool: boolean) =>
        Object.fromEntries(
            Object.entries(changed)
                .filter(([key]) => poolKeys.has(key) === isPool)
                .map(([key, value]) => [key, Number(value)])
        );

    const pools = extraBy(true);

    return {
        ...(now.hp !== opened.hp && { hp: Number(now.hp) }),
        ...extraBy(false),
        ...(Object.keys(pools).length > 0 && { pools }),
        ...(Object.keys(charges).length > 0 && { charges }),
        ...(Object.keys(scales).length > 0 && { scales }),
    };
}
