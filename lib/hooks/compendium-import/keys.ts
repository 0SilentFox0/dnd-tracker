import type { QueryKey } from '@tanstack/react-query';

import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import { characterKeys } from '@/lib/hooks/characters/keys';
import { importInvalidateKeys } from '@/lib/hooks/content-import/keys';
import { scenarioKeys, scenarioWriteKeys } from '@/lib/hooks/scenario/keys';
import type { TargetKind } from '@/types/content/compendium-import';

export const compendiumKeys = {
    all: (campaignId: string) => ['compendium-import', campaignId] as const,
    reports: (campaignId: string, offset: number) =>
        ['compendium-import', campaignId, 'reports', offset] as const,
    entries: (
        campaignId: string,
        offset: number,
        kind: string,
        targetId: string
    ) =>
        [
            'compendium-import',
            campaignId,
            'entries',
            kind,
            targetId,
            offset,
        ] as const,
    options: (campaignId: string) =>
        ['compendium-import', campaignId, 'options'] as const,
};

/** Kinds a hero sheet is computed from */
const SHEET_KINDS = new Set<TargetKind>([
    'races',
    'classes',
    'feats',
    'backgrounds',
]);

const kindKeys = (campaignId: string, kind: TargetKind): QueryKey[] =>
    kind === 'scenarioPages'
        ? [...scenarioWriteKeys(campaignId), scenarioKeys.index(campaignId)]
        : [
              ...importInvalidateKeys(campaignId, kind),
              ...(SHEET_KINDS.has(kind)
                  ? [
                        characterKeys.lists(campaignId),
                        characterKeys.sheet(campaignId),
                    ]
                  : []),
          ];

/** Queries that show what an import wrote: the given kinds only, plus the rules when it patched them */
export const compendiumWriteKeys = (
    campaignId: string,
    kinds: readonly TargetKind[],
    rulesPatched = false
): QueryKey[] => [
    ...new Map(
        [
            compendiumKeys.all(campaignId),
            ...kinds.flatMap((kind) => kindKeys(campaignId, kind)),
            ...(rulesPatched ? [campaignKeys.rules(campaignId)] : []),
        ].map((key) => [JSON.stringify(key), key])
    ).values(),
];
