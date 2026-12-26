import { campaignPost } from './client';

import type { CallToken } from '@/types/media/call';

export const getCallToken = (campaignId: string) =>
    campaignPost<CallToken>(campaignId, '/call/token', {});
