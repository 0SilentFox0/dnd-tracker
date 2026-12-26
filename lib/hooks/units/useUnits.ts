import { useQuery, useQueryClient } from '@tanstack/react-query';

import { putUnit } from './cache';
import { unitKeys, unitWriteKeys, unitWriteScope } from './keys';

import {
    createUnit,
    deleteAllUnits,
    deleteUnit,
    getUnit,
    getUnitRows,
    getUnits,
    getUnitsCompact,
    updateUnit,
} from '@/lib/api/units';
import { battleKeys } from '@/lib/hooks/battles/keys';
import { invalidateCampaignRules } from '@/lib/hooks/campaigns/invalidate';
import { useCrudMutation } from '@/lib/hooks/common';
import { REFERENCE_STALE_MS } from '@/lib/providers/query-provider';
import type { UnitListRow } from '@/lib/utils/units/view/list-row';
import type { Unit } from '@/types/content/units';

export type { Unit };

export function useUnits(campaignId: string, opts?: { enabled?: boolean }) {
    return useQuery<Unit[]>({
        queryKey: unitKeys.list(campaignId),
        queryFn: () => getUnits(campaignId),
        staleTime: REFERENCE_STALE_MS,
        enabled: !!campaignId && (opts?.enabled ?? true),
    });
}

export function useUnitRows(campaignId: string, initialRows?: UnitListRow[]) {
    return useQuery<UnitListRow[]>({
        queryKey: unitKeys.rows(campaignId),
        queryFn: () => getUnitRows(campaignId),
        staleTime: REFERENCE_STALE_MS,
        ...(initialRows !== undefined && { initialData: initialRows }),
        enabled: !!campaignId,
    });
}

export function useUnitsCompact(
    campaignId: string,
    opts?: { enabled?: boolean }
) {
    return useQuery({
        queryKey: unitKeys.compact(campaignId),
        queryFn: () => getUnitsCompact(campaignId),
        staleTime: REFERENCE_STALE_MS,
        enabled: !!campaignId && (opts?.enabled ?? true),
    });
}

export function useUnit(campaignId: string, unitId: string) {
    return useQuery<Unit>({
        queryKey: unitKeys.detail(campaignId, unitId),
        queryFn: () => getUnit(campaignId, unitId),
        staleTime: REFERENCE_STALE_MS,
    });
}

export function useCreateUnit(campaignId: string) {
    const queryClient = useQueryClient();

    return useCrudMutation({
        scope: unitWriteScope(campaignId),
        mutationFn: (data: Partial<Unit>) => createUnit(campaignId, data),
        invalidateKeys: [battleKeys.balance(campaignId)],
        onSuccess: (unit) => {
            putUnit(queryClient, campaignId, unit);
            invalidateCampaignRules(queryClient, campaignId);
        },
    });
}

export function useDeleteAllUnits(campaignId: string) {
    return useCrudMutation({
        scope: unitWriteScope(campaignId),
        mutationFn: () => deleteAllUnits(campaignId),
        invalidateKeys: unitWriteKeys(campaignId),
    });
}

export function useDeleteUnit(campaignId: string, errorText?: string) {
    return useCrudMutation({
        scope: unitWriteScope(campaignId),
        errorText,
        mutationFn: (unitId: string) => deleteUnit(campaignId, unitId),
        invalidateKeys: unitWriteKeys(campaignId),
    });
}

export function useUpdateUnit(campaignId: string, errorText?: string) {
    const queryClient = useQueryClient();

    return useCrudMutation({
        scope: unitWriteScope(campaignId),
        errorText,
        mutationFn: ({
            unitId,
            data,
        }: {
            unitId: string;
            data: Partial<Unit>;
        }) => updateUnit(campaignId, unitId, data),
        invalidateKeys: [battleKeys.balance(campaignId)],
        onSuccess: (unit) => putUnit(queryClient, campaignId, unit),
    });
}
