import {
    campaignDelete,
    campaignGet,
    createCampaignCrudApi,
} from '@/lib/api/client';
import type { UnitCompact } from '@/lib/utils/units/view/compact';
import type { UnitListRow } from '@/lib/utils/units/view/list-row';
import type { Unit } from '@/types/content/units';

const unitsApi = createCampaignCrudApi<
    Unit,
    Partial<Unit>,
    Partial<Unit>,
    { ok: true }
>('/units');

export const getUnits = unitsApi.list;
export type UnitListItem = Pick<Unit, 'id' | 'name' | 'avatar'>;

export const getUnitRows = (campaignId: string) =>
    campaignGet<UnitListRow[]>(campaignId, '/units?rows=1');

export const getUnitsCompact = (campaignId: string) =>
    campaignGet<UnitCompact[]>(campaignId, '/units?compact=1');

export const getUnitsKnowingSpell = (campaignId: string, spellId: string) =>
    campaignGet<UnitListItem[]>(
        campaignId,
        `/units?knowsSpell=${encodeURIComponent(spellId)}`
    );

export const getUnit = unitsApi.get;
export const createUnit = unitsApi.create;
export const updateUnit = unitsApi.update;
export const deleteUnit = unitsApi.remove;

export async function deleteAllUnits(
    campaignId: string
): Promise<{ ok: true; deleted: number }> {
    return campaignDelete<{ ok: true; deleted: number }>(campaignId, '/units');
}
