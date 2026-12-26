import { request } from '@/lib/api/client';
import type { UserDiceImageContentType } from '@/lib/constants/media/dice-style';
import type { CampaignDiceStyles, DiceStyle } from '@/types/media/dice-style';
import type { SlideUploadTicket } from '@/types/media/show';

export const diceStyleApi = {
    get: () =>
        request<{ style: DiceStyle | null }>('/api/account/dice-style', {
            cache: 'no-store',
        }),
    save: (style: DiceStyle) =>
        request<{ style: DiceStyle }>('/api/account/dice-style', {
            method: 'PUT',
            body: JSON.stringify(style),
        }),
    reset: () =>
        request<{ ok: true }>('/api/account/dice-style', { method: 'DELETE' }),
    imageTicket: (contentType: UserDiceImageContentType) =>
        request<SlideUploadTicket>('/api/account/dice-style/image/ticket', {
            method: 'POST',
            body: JSON.stringify({ contentType }),
        }),
    commitImage: (url: string) =>
        request<{ imageUrl: string }>('/api/account/dice-style/image', {
            method: 'PUT',
            body: JSON.stringify({ url }),
        }),
    campaign: (campaignId: string) =>
        request<CampaignDiceStyles>(
            `/api/campaigns/${campaignId}/dice-styles`,
            { cache: 'no-store' }
        ),
};
