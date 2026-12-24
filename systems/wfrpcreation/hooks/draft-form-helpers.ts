import { ApiError } from '@/lib/api/client';
import { RULE_SYSTEM_REGISTRY } from '@/lib/utils/rules/systems';
import type { WfrpDraftIdentityInput } from '@/systems/wfrp/api/draft';
import { CHARACTERISTIC_KEYS } from '@/systems/wfrp/rules/characteristics/constants';
import type { CreationPicks } from '@/systems/wfrp/rules/creation';

export type StatsMode = CreationPicks['stats']['mode'];

export type CareerMode = CreationPicks['career']['mode'];

export const STAT_COUNT = CHARACTERISTIC_KEYS.length;

export const VISIBLE_STEP_ERRORS = new Set([
    'CAREER_UNKNOWN',
    'FEAT_UNKNOWN',
    'PROFILE_NOT_READY',
    'STATS_DISTRIBUTION',
    'SKILL_CAP',
]);

export const cleanIdentity = ({
    name,
    alignment,
    background,
    avatar,
    goals,
}: WfrpDraftIdentityInput): WfrpDraftIdentityInput => ({
    name: name.trim(),
    ...(alignment &&
        RULE_SYSTEM_REGISTRY.wfrp.identity.alignments && { alignment }),
    ...(background && { background }),
    // empty means "remove the photo", a missing one is left as it is
    ...(avatar !== undefined && { avatar }),
    ...(goals?.length && { goals }),
});

export const serverIssueCodes = (error: unknown): string[] => {
    const issues =
        error instanceof ApiError
            ? (error.body as { issues?: unknown } | undefined)?.issues
            : undefined;

    return Array.isArray(issues)
        ? [...new Set(issues.filter((i): i is string => typeof i === 'string'))]
        : [];
};
