import { MENTION_TYPES } from '@/lib/constants/campaign/scenario';
import type { MentionType, ScenarioIndex } from '@/types/campaign/scenario';

export type SceneEntity = {
    id: string;
    label: string;
    count: number;
    missing: boolean;
};

export type SceneEntityGroup = { type: MentionType; items: SceneEntity[] };

export function sceneEntityGroups(
    index: ScenarioIndex,
    sceneId: string
): SceneEntityGroup[] {
    const counts = new Map<string, number>();

    for (const e of index.edges) {
        if (e.sceneId !== sceneId) continue;

        const key = `${e.entityType}:${e.entityId}`;

        counts.set(key, (counts.get(key) ?? 0) + e.count);
    }

    return MENTION_TYPES.map((type) => ({
        type,
        items: index.entities
            .filter((e) => e.type === type && counts.has(`${type}:${e.id}`))
            .map((e) => ({
                id: e.id,
                label: e.label,
                missing: e.missing,
                count: counts.get(`${type}:${e.id}`) ?? 0,
            }))
            .sort((a, b) => a.label.localeCompare(b.label)),
    })).filter((g) => g.items.length > 0);
}
