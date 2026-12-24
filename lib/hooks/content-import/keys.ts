import type { QueryKey } from '@tanstack/react-query';

import type { ContentKind } from '@/lib/constants/content-kinds';
import { artifactKeys } from '@/lib/hooks/artifacts/keys';
import { featKeys } from '@/lib/hooks/feats/keys';
import { raceKeys } from '@/lib/hooks/races/keys';
import { spellKeys } from '@/lib/hooks/spells/keys';
import { unitKeys, unitWriteKeys } from '@/lib/hooks/units/keys';
import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';
import type { ImportKind } from '@/types/content-import';

export const contentImportKeys = {
    aiAvailability: (campaignId: string, kind: ImportKind) =>
        ['content-import-ai', campaignId, kind] as const,
    fallbackList: (campaignId: string, kind: ContentKind) =>
        [kind, campaignId] as const,
};

/** Kinds a module owns keep the `[kind, campaignId]` list key */
const INVALIDATE: Partial<
    Record<ContentKind, (campaignId: string) => QueryKey[]>
> = {
    units: (c) => [...unitWriteKeys(c), unitKeys.details(c)],
    spells: (c) => [spellKeys.list(c), spellKeys.details(c)],
    'spell-groups': (c) => [spellKeys.groups(c), spellKeys.list(c)],
    races: (c) => [raceKeys.list(c), unitKeys.list(c)],
    feats: (c) => [featKeys.list(c)],
    artifacts: (c) => [artifactKeys.list(c)],
};

const ownKeys = (campaignId: string, kind: ContentKind): QueryKey[] =>
    INVALIDATE[kind]?.(campaignId) ?? [
        contentImportKeys.fallbackList(campaignId, kind),
    ];

const linkedKinds = (kind: ContentKind): string[] =>
    (SYSTEM_META as readonly SystemMeta[]).flatMap(
        (m) => m.importLinks?.[kind] ?? []
    );

/** Own keys of the kind plus those of the kinds linked by modules (one level) */
export const importInvalidateKeys = (
    campaignId: string,
    kind: ContentKind
): QueryKey[] => [
    ...ownKeys(campaignId, kind),
    ...linkedKinds(kind).flatMap((link) =>
        ownKeys(campaignId, link as ContentKind)
    ),
];
