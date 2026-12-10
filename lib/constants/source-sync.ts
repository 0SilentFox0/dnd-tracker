import {
    SYNC_TABLE_SCOPES,
    type SyncTableScope,
} from '@/lib/utils/rules/systems/content-tables';

export { SYNC_TABLE_SCOPES };

export const SYNC_PROFILE_SCOPES = ['unitProfiles', 'spellProfiles'] as const;

export type SyncProfileScope = (typeof SYNC_PROFILE_SCOPES)[number];

type SyncScope = SyncTableScope | SyncProfileScope | 'rules' | 'settings';

export const SYNC_SCOPES = [
    ...SYNC_TABLE_SCOPES,
    ...SYNC_PROFILE_SCOPES,
    'rules',
    'settings',
] as unknown as readonly [SyncScope, ...SyncScope[]];

export const SYNC_STATUSES = [
    'new',
    'updated',
    'conflict',
    'deletedInSource',
    'deletedLocally',
] as const;

export const SYNC_DEFAULT_ON: ReadonlySet<string> = new Set(['new', 'updated']);

export const syncStatusKey = (
    status: (typeof SYNC_STATUSES)[number],
    fromTemplate: boolean
) =>
    fromTemplate && status === 'deletedInSource' ? 'deletedInTemplate' : status;

export const syncTitleKey = (isTemplate: boolean) =>
    isTemplate ? 'fromSource' : 'fromTemplate';
