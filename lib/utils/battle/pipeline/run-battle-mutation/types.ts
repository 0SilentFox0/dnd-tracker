import type { ZodType } from 'zod';

import type { PusherMessage } from '../pusher-messages';

import type { BattleStatus } from '@/lib/constants/battle';
import type { Locale } from '@/lib/i18n/config';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import type {
    BattleRateLimitScope,
    RateLimitResult,
} from '@/lib/utils/api/request/rate-limit';
import type {
    BattleAccessError,
    BattleDelta,
    BattleMeta,
    BattleMutationOutcome,
    BattleSceneState,
    BattleWrite,
    LoadedBattle,
} from '@/lib/utils/battle/store';
import type { BattleKnowledge } from '@/lib/utils/battle/view/redaction/knowledge';
import type { BattleScene, ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { BattleAudioCommand } from '@/types/media/audio';

export const BattleAccess = {
    DM: 'dm',
    CURRENT_CONTROLLER: 'currentController',
    MEMBER: 'member',
} as const;

export type BattleAccess = (typeof BattleAccess)[keyof typeof BattleAccess];

export interface BattleMutationContext {
    scene: BattleSceneState;
    meta: BattleMeta;
    participants: BattleParticipant[];
    pending: BattleParticipant[];
    userId: string;
    isDM: boolean;
    rng?: Rng;
}

export interface MutationResult extends BattleMutationOutcome {
    response?: Record<string, unknown>;
    planAudio?: BattleAudioCommand;
    /** Best-effort follow-up that must run only once the save committed. */
    afterSave?: () => Promise<void>;
}

export interface PipelineDeps {
    getUserId(): Promise<string | null>;
    rateLimit(input: {
        userId: string;
        scope: BattleRateLimitScope;
        battleId: string;
    }): Promise<RateLimitResult>;
    loadBattle(args: {
        battleId: string;
        campaignId: string;
        userId: string;
    }): Promise<(LoadedBattle & { isMember: boolean }) | null>;
    /** Lets a read without the campaign lock find out that a write landed between its queries */
    loadVersion?(battleId: string): Promise<number | null>;
    saveBattle(
        before: LoadedBattle,
        outcome: BattleMutationOutcome,
        write?: BattleWrite
    ): Promise<BattleDelta>;
    publish(messages: PusherMessage[]): void;
    onLeftActive?(campaignId: string, battleId: string): void;
    /** Owns its failure handling: the pipeline fires it and does not await */
    planAudio?(
        campaignId: string,
        battleId: string,
        cmd: BattleAudioCommand
    ): void;
    afterResponse?(task: () => Promise<void>): void;
    loadRecentEvents(battleId: string, limit: number): Promise<BattleAction[]>;
    loadKnowledge?(battleId: string): Promise<BattleKnowledge>;
    withWrite?<T>(campaignId: string, callback: () => Promise<T>): Promise<T>;
    /** Lock-free membership read; null for a member, otherwise the refusal the locked path would give */
    memberDenial?(args: {
        battleId: string;
        campaignId: string;
        userId: string;
    }): Promise<BattleAccessError | null>;
    recheckAccess?(args: {
        battleId: string;
        campaignId: string;
        userId: string;
    }): Promise<{ isMember: boolean; isDM: boolean } | null>;
    rng?: Rng;
    logLocale?(): Promise<Locale>;
}

export interface RunBattleMutationOptions<TBody> {
    params: { id: string; battleId: string; participantId?: string };
    operation?: string;
    access: BattleAccess;
    requireStatus?: BattleStatus | BattleStatus[];
    allowWhileAwaitingDm?: boolean;
    allowWhileCritPending?: boolean;
    allowWhileCheckPending?: boolean;
    schema?: ZodType<TBody>;
    /** When BODY_LIMITS.default is not enough */
    maxBodyBytes?: number;
    rateLimitScope?: BattleRateLimitScope | null;
    dryRun?: (body: TBody) => boolean;
    /** What a dry run answers: the scene with the response (default) or the response alone */
    respond?: 'battle' | 'response';
    includeRecentEvents?: number;
    includeKnowledge?: boolean;
    blockedByMode?: boolean;
    mutate(
        ctx: BattleMutationContext,
        body: TBody
    ): MutationResult | Promise<MutationResult>;
}

export class BattleOperationError extends Error {
    constructor(
        readonly status: number,
        message: string,
        readonly issues?: unknown,
        readonly rate?: RateLimitResult
    ) {
        super(message);
        this.name = 'BattleOperationError';
    }
}

export type BattleOperationOutcome = {
    delta: ClientBattleDelta | null;
    version: number;
    response?: Record<string, unknown>;
    /** The scene of a dry run, unless the operation answers only its `response` */
    preview?: BattleScene & { knowledge?: BattleKnowledge };
};
