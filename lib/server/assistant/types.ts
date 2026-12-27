import type { AssistantIntent, Prisma } from '@prisma/client';
import type { z } from 'zod';

import type { Locale } from '@/lib/i18n/config';
import type { Actor, ActorNeed } from '@/lib/utils/api/access/actor';
import type {
    ActionPreview,
    ActionResult,
    AssistantChannel,
    HandoffResult,
    JsonValue,
} from '@/types/assistant';

export type {
    ActionPreview,
    ActionResult,
    AssistantChannel,
    ConfirmationNotice,
    ConfirmationReason,
    DispatchResult,
    EffectDescription,
    EffectKind,
    ExecutionMode,
    FieldChange,
    HandoffResult,
    IntentDetail,
    IntentStatus,
    IntentSummary,
    JsonValue,
    ReceiptDto,
    TargetRef,
} from '@/types/assistant';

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
/** `standard` runs at once in `auto`; every other rule always waits for the DM and names the reason. */
export type ConfirmationRule =
    'standard' | 'always' | 'campaign-settings' | 'new-campaign';
/** Read by the policy, never stored. `savedLinks`: links the changed records already hold where `changes[].before` does not show them. `newLinks`: set by an action that compared each record itself, replaces the comparison with the input. `changesRules`: the input does not show that campaign rules or settings change. */
export type PreparedPreview = Omit<ActionPreview, 'confirmation'> & {
    savedLinks?: string[];
    newLinks?: string[];
    changesRules?: boolean;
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
    /** A 422 at confirmation means the campaign moved under the draft: the intent goes stale. */
    staleWhenInvalid?: boolean;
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
