import type { SyncProfileScope } from '@/lib/constants/content/source-sync';
import type { Bundle, BundleTable } from '@/lib/server/templates/bundle';
import type {
    SourceSyncScope,
    SourceSyncStatus,
} from '@/types/campaign/campaigns';

export type TableHashes = Partial<
    Record<BundleTable | SyncProfileScope, Record<string, string>>
>;

export type SyncState = {
    tables: TableHashes;
    rules: Record<string, string>;
    settings?: string;
};

export const IGNORED_DELETED = 'deleted';

export type LocalRow = {
    table: BundleTable;
    row: Record<string, unknown> & { id: string; sourceId: string | null };
    sourceHash?: string | null;
};

export type LocalProfile = {
    lore: unknown;
    facts: unknown;
    gallery: unknown;
    version: number;
};

export interface SyncContext {
    campaignId: string;
    templateOverlay?: boolean;
    source: { id: string; name: string; kind: string; contentVersion: number };
    sourceBundle: Bundle;
    target: {
        settings: Bundle['settings'];
        rules: unknown;
        credits?: string | null;
        rows: LocalRow[];
        profiles: Record<SyncProfileScope, Map<string, LocalProfile>>;
    };
    baseline: SyncState;
    ignored: SyncState;
    syncedAt: Date | null;
}

export interface SyncItem {
    scope: SourceSyncScope;
    key: string;
    localId: string | null;
    name: string;
    status: SourceSyncStatus;
    changedFields: string[];
    sourceHash: string | null;
    requires: Array<{ scope: BundleTable; key: string; name: string }>;
    visible: boolean;
    ignored: boolean;
}
