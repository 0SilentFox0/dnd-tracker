import { campaignGet, campaignPost } from './client';
import { withClock } from './with-clock';

import type {
    PuzzleCommand,
    ShowCommand,
    ShowResponse,
    ShowSnapshot,
} from '@/types/media/show';
import type { ShowEphemeral, ShowMediaOption } from '@/types/media/show-layers';

export const getShow = (campaignId: string): Promise<ShowSnapshot> =>
    withClock((onResponse) =>
        campaignGet<ShowResponse>(campaignId, '/show', {
            cache: 'no-store',
            onResponse,
        })
    );

export const sendShow = (
    campaignId: string,
    cmd: ShowCommand
): Promise<ShowSnapshot> =>
    withClock((onResponse) =>
        campaignPost<ShowResponse>(campaignId, '/show', cmd, { onResponse })
    );

export const sendPuzzle = (
    campaignId: string,
    cmd: PuzzleCommand
): Promise<ShowSnapshot> =>
    withClock((onResponse) =>
        campaignPost<ShowResponse>(campaignId, '/show/puzzle', cmd, {
            onResponse,
        })
    );

export const searchShowMedia = (
    campaignId: string,
    params: { q: string } | { ref: string }
): Promise<ShowMediaOption[]> =>
    campaignGet<ShowMediaOption[]>(
        campaignId,
        `/show/media?${new URLSearchParams(params)}`
    );

export const postShowEphemeral = (
    campaignId: string,
    body: ShowEphemeral
): Promise<void> =>
    campaignPost<void>(campaignId, '/show/ephemeral', body);
