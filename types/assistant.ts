import type { Prisma } from '@prisma/client';

import type {
    ASSISTANT_CONFIRMATION_REASONS,
    ASSISTANT_EFFECT_STATUSES,
    ASSISTANT_INTENT_STATUSES,
} from '@/lib/constants/platform/assistant';
import type { RuleText } from '@/types/rules-share';
// Public DTOs have no stored action payload, origin token identity or credentials.
export type JsonValue = Prisma.JsonValue;

export type AssistantChannel = 'chat' | 'mcp';

export type ExecutionMode = 'review' | 'auto';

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

export type ActionResult = {
    data: JsonValue;
    affected: TargetRef[];
    warnings: string[];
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

export type IntentPage = { items: IntentSummary[]; nextCursor: string | null };

export type AssistantReviewReceipt =
    | ReceiptDto
    | { id: string; status: 'applied'; deleted: true };

/** `after` of the change `$mechanic`: the sentences the DM confirms */
export type MechanicDraftView = { sections: RuleText[]; odds: string[] };
