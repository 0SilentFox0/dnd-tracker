import { campaignGet, campaignPut } from './client';

import type { UiLayoutSave, UiLayoutView } from '@/types/battle/interface';

export const getUiLayout = (campaignId: string) =>
    campaignGet<UiLayoutView>(campaignId, '/interface');

export const saveUiLayout = (campaignId: string, body: UiLayoutSave) =>
    campaignPut<UiLayoutView>(campaignId, '/interface', body);
