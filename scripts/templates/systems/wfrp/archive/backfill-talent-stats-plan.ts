import { jsonEqual } from '@/lib/utils/battle/store/stable-json';
import '@/lib/utils/rules/systems/registry';
import {
    type TalentFeats,
    talentStatsOf,
} from '@/systems/wfrp/rules/characteristics/talent-stats';

export interface CharacterRow {
    id: string;
    campaignId: string;
    characteristics: unknown;
}

export interface TalentStatsPlan {
    id: string;
    action: 'write' | 'current';
    before: Record<string, unknown>;
    after?: Record<string, unknown>;
}

const talentsOf = (c: Record<string, unknown>): Record<string, number> => {
    const t = c.talents;

    return typeof t === 'object' && t !== null && !Array.isArray(t)
        ? (t as Record<string, number>)
        : {};
};

/** Additive: only the `talentStats` key is added, changed or dropped; the rest of the JSON stays as stored */
export function planTalentStats(
    rows: readonly CharacterRow[],
    featsOf: (campaignId: string) => TalentFeats
): TalentStatsPlan[] {
    return rows.flatMap((r): TalentStatsPlan[] => {
        const before =
            typeof r.characteristics === 'object' &&
            r.characteristics !== null &&
            !Array.isArray(r.characteristics)
                ? (r.characteristics as Record<string, unknown>)
                : null;

        if (!before) return [];

        const stats = talentStatsOf(talentsOf(before), featsOf(r.campaignId));

        if (jsonEqual(before.talentStats ?? null, stats ?? null))
            return [{ id: r.id, action: 'current', before }];

        const { talentStats: _old, ...rest } = before;

        return [
            {
                id: r.id,
                action: 'write',
                before,
                after: stats ? { ...rest, talentStats: stats } : rest,
            },
        ];
    });
}
