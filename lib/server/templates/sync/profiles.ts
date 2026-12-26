import type { SyncProfileScope } from '@/lib/constants/content/source-sync';
import type { BundleTable } from '@/lib/server/templates/bundle';
import { remapIds } from '@/lib/server/templates/import/remap-ids';
import { indexOf } from '@/lib/server/templates/sync/index';
import type { SyncContext } from '@/lib/server/templates/sync/types';

type SourceProfile = {
    lore: unknown;
    facts: unknown;
    gallery: unknown;
};

export const PROFILE_KINDS: Record<
    SyncProfileScope,
    {
        table: BundleTable;
        sourceProfiles: (ctx: SyncContext) => Array<SourceProfile & { id: string }>;
    }
> = {
    unitProfiles: {
        table: 'units',
        sourceProfiles: (ctx) =>
            (ctx.sourceBundle.unitProfiles ?? []).map((p) => ({
                ...p,
                id: p.unitId,
            })),
    },
    spellProfiles: {
        table: 'spells',
        sourceProfiles: (ctx) =>
            (ctx.sourceBundle.spellProfiles ?? []).map((p) => ({
                ...p,
                id: p.spellId,
            })),
    },
};

export const profileScopes = Object.keys(PROFILE_KINDS) as SyncProfileScope[];

export const isProfileScope = (scope: string): scope is SyncProfileScope =>
    scope in PROFILE_KINDS;

export const profileContent = (p: SourceProfile): SourceProfile => ({
    lore: p.lore,
    facts: p.facts,
    gallery: p.gallery,
});

export function sourceProfile(
    ctx: SyncContext,
    scope: SyncProfileScope,
    key: string
) {
    return PROFILE_KINDS[scope].sourceProfiles(ctx).find((p) => p.id === key);
}

export const profileSides = (
    ctx: SyncContext,
    scope: SyncProfileScope,
    key: string
) => {
    const index = indexOf(ctx);

    const local = ctx.target.profiles[scope].get(
        index.sourceToLocal.get(key) ?? ''
    );

    const src = sourceProfile(ctx, scope, key);

    return {
        before: local ? remapIds(profileContent(local), index.localToSource) : null,
        after: src ? profileContent(src) : null,
    };
};
