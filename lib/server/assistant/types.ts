import type { AssistantIntent, Prisma } from '@prisma/client';
import type { z } from 'zod';

import type {
    ASSISTANT_CONFIRMATION_REASONS,
    ASSISTANT_EFFECT_STATUSES,
    ASSISTANT_INTENT_STATUSES,
} from '@/lib/constants/assistant';
import type { Locale } from '@/lib/i18n/config';
import type { Actor, ActorNeed } from '@/lib/utils/api/actor';

export type JsonValue = Prisma.JsonValue;
export type AssistantChannel = 'chat' | 'mcp';
export type ExecutionMode = 'review' | 'auto';
export type AssistantCaller = {
    actor: Actor;
    channel: AssistantChannel;
    threadId: string | null;
    tokenId: string | null;
    locale: Locale;
    runId?: string;
};
export type ActionRequest = {
    actionId: string;
    input: unknown;
    requestId: string;
};
export type TargetRef = { domain: string; id: string; name: string };
export type FieldChange = {
    target: TargetRef;
    path: string;
    before: JsonValue;
    after: JsonValue;
};
export type EffectKind =
    | 'update'
    | 'create'
    | 'delete'
    | 'erase-progress'
    | 'change-access'
    | 'publish'
    | 'paid';
export type EffectDescription = {
    kind: EffectKind;
    targets: TargetRef[];
    description: string;
};
/** `standard` runs at once in `auto`; every other rule always waits for the DM and names the reason. */
export type ConfirmationRule =
    'standard' | 'always' | 'campaign-settings' | 'new-campaign';
export type ConfirmationReason =
    (typeof ASSISTANT_CONFIRMATION_REASONS)[number];
export type ConfirmationNotice = {
    reasons: ConfirmationReason[];
    links: string[];
    linkCount: number;
};
export type ActionPreview = {
    summary: string;
    targets: TargetRef[];
    changes: FieldChange[];
    warnings: string[];
    preconditions: JsonValue;
    effects: EffectDescription[];
    confirmation?: ConfirmationNotice;
};
/** Read by the policy, never stored. `savedLinks`: links the changed records already hold where `changes[].before` does not show them. `newLinks`: set by an action that compared each record itself, replaces the comparison with the input. `changesRules`: the input does not show that campaign rules or settings change. */
export type PreparedPreview = Omit<ActionPreview, 'confirmation'> & {
    savedLinks?: string[];
    newLinks?: string[];
    changesRules?: boolean;
};
export type ActionResult = {
    data: JsonValue;
    affected: TargetRef[];
    warnings: string[];
};
export type DurableEffect = {
    key: string;
    kind:
        | 'invalidate'
        | 'publish'
        | 'media-cleanup'
        | 'world-changed'
        | 'world-delete';
    payload: JsonValue;
};
export type ActionExecutionContext = {
    caller: AssistantCaller;
    intentId: string;
    expected: JsonValue;
    db: Prisma.TransactionClient;
    afterCommit(effect: DurableEffect): void;
    externalResult?: JsonValue;
};
export type IntentStatus = (typeof ASSISTANT_INTENT_STATUSES)[number];
export type IntentSummary = {
    id: string;
    actionId: string;
    status: IntentStatus;
    summary: string;
    targets: TargetRef[];
    expiresAt: string;
    channel: AssistantChannel;
    legacyProposalId?: string | null;
};
export type IntentDetail = IntentSummary & { preview: ActionPreview };
export type ReceiptDto = {
    id: string;
    status: IntentStatus;
    result: ActionResult | null;
    effectsStatus: (typeof ASSISTANT_EFFECT_STATUSES)[number];
};
export type HandoffResult = { href: string; reason: string };
export type DispatchResult =
    | { kind: 'result'; result: ActionResult }
    | {
          kind: 'pending';
          intent: IntentSummary;
          reviewUrl: string;
          confirmation?: ConfirmationNotice;
      }
    | ({ kind: 'handoff' } & HandoffResult);

type ActionBase = {
    id: string;
    title: string;
    description: string;
    input: z.ZodType;
    need: ActorNeed;
    /** Registry key of the module operation the action runs; hidden where the campaign's composition lacks it */
    systemOperation?: string;
    /** Content kind the action works on; hidden where the campaign's composition lacks it */
    contentKind?: string;
    /** Belongs to the JSON compendium import; hidden where the campaign's rule system has no adapters */
    compendium?: true;
};
export type AssistantReadAction = ActionBase & {
    effect: 'read';
    handoff?(
        caller: AssistantCaller,
        input: unknown
    ): Promise<HandoffResult | null>;
    execute(caller: AssistantCaller, input: unknown): Promise<ActionResult>;
};
export type AssistantHandoffAction = ActionBase & {
    effect: 'handoff';
    execute(caller: AssistantCaller, input: unknown): Promise<HandoffResult>;
};
export type AssistantWriteAction = ActionBase & {
    effect: 'write' | 'paid';
    confirmation: ConfirmationRule;
    /** Once per request (a dispatch or a confirmation), before any transaction or lock; throws to refuse */
    admit?(caller: AssistantCaller, input: unknown): Promise<void>;
    prepare(caller: AssistantCaller, input: unknown): Promise<PreparedPreview>;
    /** Runs once, outside any DB transaction, after a durable claim. */
    external?(
        caller: AssistantCaller,
        input: unknown,
        signal?: AbortSignal
    ): Promise<JsonValue>;
    execute(ctx: ActionExecutionContext, input: unknown): Promise<ActionResult>;
    /** The intent ended without being applied: closes the record it stands for, in the same transaction. */
    onClosed?(
        tx: Prisma.TransactionClient,
        intent: AssistantIntent,
        status: 'stale' | 'rejected'
    ): Promise<void>;
};
export type AssistantActionDef =
    | AssistantReadAction
    | AssistantHandoffAction
    | AssistantWriteAction;
