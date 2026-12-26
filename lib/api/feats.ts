import { createCampaignCrudApi } from '@/lib/api/client';
import type { FeatEntry, FeatEntryForm } from '@/types/content/feats';

const featsApi = createCampaignCrudApi<
    FeatEntry,
    FeatEntryForm,
    Partial<FeatEntryForm>,
    { ok: true }
>('/feats');

export const getFeats = featsApi.list;
export const getFeat = featsApi.get;
export const createFeat = featsApi.create;
export const updateFeat = featsApi.update;
export const deleteFeat = featsApi.remove;
