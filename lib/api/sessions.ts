import { campaignGet, campaignPost } from './client';

import type {
    ActiveSessionResponse,
    GameSessionView,
    SessionDetail,
    SessionEndReason,
} from '@/types/campaign/sessions';

export type StartSessionBody = {
    name?: string;
    description?: string;
    color?: string;
};

export const getActiveSession = (campaignId: string) =>
    campaignGet<ActiveSessionResponse>(campaignId, '/sessions/active', {
        cache: 'no-store',
    });

export const startSession = (campaignId: string, body: StartSessionBody = {}) =>
    campaignPost<GameSessionView>(campaignId, '/sessions', body);

export const endSession = (
    campaignId: string,
    sessionId: string,
    reason?: Exclude<SessionEndReason, 'replaced'>
) =>
    campaignPost<GameSessionView>(
        campaignId,
        `/sessions/${sessionId}/end`,
        reason ? { reason } : {}
    );

export const getSessionDetail = (campaignId: string, sessionId: string) =>
    campaignGet<SessionDetail>(campaignId, `/sessions/${sessionId}`, {
        cache: 'no-store',
    });

export const retellSession = (campaignId: string, sessionId: string) =>
    campaignPost<SessionDetail>(campaignId, `/sessions/${sessionId}/retell`, {});
