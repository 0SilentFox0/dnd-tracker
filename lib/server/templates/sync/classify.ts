import {
    BUNDLE_SETTING_KEYS,
    BUNDLE_TABLES,
    type BundleTableDef,
    pick,
} from '@/lib/server/templates/bundle';
import {
    collectKeysAndStrings,
    remapIds,
} from '@/lib/server/templates/import/remap-ids';
import {
    EMPTY_PROFILE,
    EMPTY_PROFILE_HASH,
    mechanicKeysOf,
    profileHash,
    rowHash,
    settingsHash,
} from '@/lib/server/templates/sync/hash';
import { indexOf, type SyncIndex } from '@/lib/server/templates/sync/index';
import {
    PROFILE_KINDS,
    profileContent,
    profileScopes,
} from '@/lib/server/templates/sync/profiles';
import { getEntry } from '@/lib/server/templates/sync/state';
import {
    IGNORED_DELETED,
    type SyncContext,
    type SyncItem,
} from '@/lib/server/templates/sync/types';
import { hashJson } from '@/lib/utils/battle/store/stable-json';
import { SECTION_DEFAULTS } from '@/lib/utils/rules/defaults';
import { replacedActionSwitches } from '@/lib/utils/rules/mechanics/ready/replaced-switches';
import { isModified } from '@/lib/utils/rules/mechanics/ready/seed';
import { isScaleModified } from '@/lib/utils/rules/scales/ready/section';
import { parseRules } from '@/lib/utils/rules/schema';
import type { SourceSyncStatus } from '@/types/campaign/campaigns';

type Row = Record<string, unknown> & { id: string };

type ItemFields = Pick<
    SyncItem,
    'scope' | 'key' | 'name' | 'status' | 'changedFields' | 'sourceHash'
> &
    Partial<Pick<SyncItem, 'localId' | 'requires' | 'visible'>>;

export const rowName = (row: Record<string, unknown>): string =>
    String(row.name ?? row.title ?? row.race ?? row.id);

// S/B/L present → status; null = no change
export function pairStatus(
    s: string,
    b: string | undefined,
    l: string
): SourceSyncStatus | null {
    if (s === l || s === b) return null;

    if (b === undefined) return 'conflict';

    return l === b ? 'updated' : 'conflict';
}

export const changed = (
    a: Record<string, unknown>,
    b: Record<string, unknown>,
    keys: readonly string[]
) =>
    keys.filter(
        (k) =>
            k !== 'id' &&
            k !== 'slug' &&
            hashJson(a[k] ?? null) !== hashJson(b[k] ?? null)
    );

export function item(
    ctx: Pick<SyncContext, 'ignored'>,
    fields: ItemFields
): SyncItem {
    const ignoredHash = getEntry(ctx.ignored, fields.scope, fields.key);

    return {
        localId: null,
        requires: [],
        visible: true,
        ...fields,
        ignored:
            ignoredHash !== undefined &&
            ignoredHash === (fields.sourceHash ?? IGNORED_DELETED),
    };
}

export function classify(
    ctx: SyncContext,
    ruleLabel: (key: string) => string = (key) => key
): SyncItem[] {
    const index = indexOf(ctx);

    return [
        ...BUNDLE_TABLES.flatMap((t) => classifyTable(ctx, t, index)),
        ...classifyRules(ctx, ruleLabel),
        ...classifySettings(ctx),
        ...classifyProfiles(ctx, index),
    ];
}

function classifyTable(
    ctx: SyncContext,
    t: BundleTableDef,
    index: SyncIndex
): SyncItem[] {
    const sourceRows = new Map(ctx.sourceBundle[t.key].map((r) => [r.id, r]));

    const localRows = new Map(
        index.rowsByTable
            .get(t.key)!
            .filter((r) => r.sourceId)
            .map((r) => [r.sourceId!, r])
    );

    const base = ctx.baseline.tables[t.key] ?? {};

    const keys = new Set([
        ...sourceRows.keys(),
        ...Object.keys(base),
        ...localRows.keys(),
    ]);

    const out: SyncItem[] = [];

    for (const key of keys) {
        const src = sourceRows.get(key);

        const loc = localRows.get(key);

        const b = base[key];

        const s = src ? rowHash(src, t) : null;

        const locInSource = loc
            ? (remapIds(pick(loc, t.columns), index.localToSource) as Row)
            : null;

        const l = locInSource ? rowHash(locInSource, t) : null;

        let status: SourceSyncStatus | null;

        let visible = true;

        if (s && l) status = pairStatus(s, b, l);
        else if (!s && l) status = 'deletedInSource';
        else if (s && !l) {
            status = b === undefined ? 'new' : 'deletedLocally';
            visible = b === undefined || s !== b;
        } else status = null;

        if (!status) continue;

        const requires =
            src && status !== 'deletedInSource'
                ? [...collectKeysAndStrings(src)]
                      .filter(
                          (v) =>
                              v !== key &&
                              index.sourceIndex.has(v) &&
                              !index.sourceToLocal.has(v)
                      )
                      .map((v) => ({
                          scope: index.sourceIndex.get(v)!.table,
                          key: v,
                          name: rowName(index.sourceIndex.get(v)!.row),
                      }))
                : [];

        out.push(
            item(ctx, {
                scope: t.key,
                key,
                localId: loc?.id ?? null,
                name: rowName(src ?? loc!),
                status,
                changedFields:
                    src && locInSource
                        ? changed(src, locInSource, t.columns)
                        : [],
                sourceHash: s,
                requires,
                visible,
            })
        );
    }

    return out;
}

const PROFILE_FIELDS = ['lore', 'facts', 'gallery'] as const;

export function classifyProfiles(
    ctx: SyncContext,
    index: SyncIndex
): SyncItem[] {
    return profileScopes.flatMap((scope) => {
        const kind = PROFILE_KINDS[scope];

        const base = ctx.baseline.tables[scope] ?? {};

        return kind.sourceProfiles(ctx).flatMap((src): SyncItem[] => {
            const unit = index.sourceIndex.get(src.id);

            const localUnitId = index.sourceToLocal.get(src.id);

            if (!localUnitId || unit?.table !== kind.table) return [];

            const s = profileHash(src);

            if (s === EMPTY_PROFILE_HASH) return [];

            const local = ctx.target.profiles[scope].get(localUnitId);

            const inSource = local
                ? remapIds(profileContent(local), index.localToSource)
                : EMPTY_PROFILE;

            const l = profileHash(inSource);

            if (s === l) return [];

            const b = base[src.id];

            const status =
                b === undefined && l === EMPTY_PROFILE_HASH
                    ? 'updated'
                    : pairStatus(s, b, l);

            if (!status) return [];

            return [
                item(ctx, {
                    scope,
                    key: src.id,
                    name: rowName(unit.row),
                    status,
                    changedFields: changed(
                        src as Record<string, unknown>,
                        inSource,
                        PROFILE_FIELDS
                    ),
                    sourceHash: s,
                    requires: [...collectKeysAndStrings(src)]
                        .filter(
                            (v) =>
                                v !== src.id &&
                                index.sourceIndex.has(v) &&
                                !index.sourceToLocal.has(v)
                        )
                        .map((v) => ({
                            scope: index.sourceIndex.get(v)!.table,
                            key: v,
                            name: rowName(index.sourceIndex.get(v)!.row),
                        })),
                }),
            ];
        });
    });
}

/** A baseline may have been taken with any of the old switches in the section, on or off */
const hashesWithOldSwitches = (section: unknown): string[] =>
    replacedActionSwitches()
        .reduce(
            (variants, key) =>
                variants.flatMap((v) => [
                    v,
                    { ...v, [key]: true },
                    { ...v, [key]: false },
                ]),
            [section as Record<string, unknown>]
        )
        .map((v) => hashJson(v));

/** Differences that only come from a module turning into a ready mechanic, not from the source's author */
function sameSourceAsBefore(
    key: string,
    base: string | undefined,
    ctx: SyncContext
): boolean {
    const rules = parseRules(ctx.sourceBundle.rules);

    // a baseline taken before the section existed: nothing in it but the standard ready ones
    if (!base && key === 'scales')
        return rules.scales.list.every(
            (s) => s.ready && s.enabled && !isScaleModified(s)
        );

    if (!base && key === 'magicLayers')
        return (
            hashJson(rules.magicLayers) ===
            hashJson(SECTION_DEFAULTS.magicLayers)
        );

    if (!base)
        return (
            key === 'customMechanics' &&
            rules.customMechanics.list.every(
                (m) => m.ready && m.enabled && !isModified(m, rules)
            )
        );

    // taken while the section still had a replaced module's switch
    return hashesWithOldSwitches(
        (rules as Record<string, unknown>)[key]
    ).includes(base);
}

function classifyRules(
    ctx: SyncContext,
    ruleLabel: (key: string) => string
): SyncItem[] {
    const src = parseRules(ctx.sourceBundle.rules) as Record<string, unknown>;

    const loc = parseRules(ctx.target.rules) as Record<string, unknown>;

    const keys = mechanicKeysOf(ctx.sourceBundle.rules);

    return keys.flatMap((key): SyncItem[] => {
        const s = hashJson(src[key]);

        const l = hashJson(loc[key]);

        const base = ctx.baseline.rules[key];

        const unchanged = sameSourceAsBefore(key, base, ctx);

        const status = pairStatus(s, unchanged ? s : (base ?? l), l);

        if (!status) return [];

        const a = (src[key] ?? {}) as Record<string, unknown>;

        const b = (loc[key] ?? {}) as Record<string, unknown>;

        return [
            item(ctx, {
                scope: 'rules',
                key,
                name: ruleLabel(key),
                status,
                changedFields: changed(a, b, [
                    ...new Set([...Object.keys(a), ...Object.keys(b)]),
                ]),
                sourceHash: s,
            }),
        ];
    });
}

function classifySettings(ctx: SyncContext): SyncItem[] {
    const s = settingsHash(ctx.sourceBundle.settings);

    const status = pairStatus(
        s,
        ctx.baseline.settings,
        settingsHash(ctx.target.settings)
    );

    if (!status) return [];

    return [
        item(ctx, {
            scope: 'settings',
            key: 'settings',
            name: 'Campaign settings',
            status,
            changedFields: changed(
                ctx.sourceBundle.settings,
                ctx.target.settings,
                BUNDLE_SETTING_KEYS
            ),
            sourceHash: s,
        }),
    ];
}
