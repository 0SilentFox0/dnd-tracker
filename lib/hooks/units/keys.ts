import { battleKeys } from '@/lib/hooks/battles/keys';

export const unitKeys = {
    list: (campaignId: string) => ['units', campaignId] as const,
    rows: (campaignId: string) => ['units', campaignId, 'rows'] as const,
    compact: (campaignId: string) => ['units', campaignId, 'compact'] as const,
    knowingAll: (campaignId: string) =>
        ['units', campaignId, 'knows'] as const,
    knowing: (campaignId: string, spellId: string) =>
        [...unitKeys.knowingAll(campaignId), spellId] as const,
    details: (campaignId: string) => ['unit', campaignId] as const,
    detail: (campaignId: string, unitId: string) =>
        ['unit', campaignId, unitId] as const,
    // own root, so unit detail invalidation does not refetch the profile
    profile: (campaignId: string, unitId: string) =>
        ['unit-profile', campaignId, unitId] as const,
};

/** Writes put their answers into the lists, so an older answer must not come after a newer one */
export const unitWriteScope = (campaignId: string) => ({
    id: `units:${campaignId}`,
});

/** Unit writes change enemy power in battle balance (its query includes unit stats). */
export const unitWriteKeys = (campaignId: string) => [
    unitKeys.list(campaignId),
    battleKeys.balance(campaignId),
];
