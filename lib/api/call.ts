import { campaignPost } from './client';

import type { CallToken } from '@/types/call';

export const getCallToken = (campaignId: string) =>
    campaignPost<CallToken>(campaignId, '/call/token', {});
