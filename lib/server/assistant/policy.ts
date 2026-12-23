import type {
    ActionPreview,
    AssistantActionDef,
    AssistantWriteAction,
    ConfirmationNotice,
    ConfirmationReason,
    ConfirmationRule,
    ExecutionMode,
    PreparedPreview,
} from './types';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { ASSISTANT_LIMITS } from '@/lib/constants/assistant';
import { ContentError } from '@/lib/server/content/errors';
import { externalLinks } from '@/lib/utils/ai/external-links';

const EFFECT_KINDS = new Set([
    'update',
    'create',
    'delete',
    'erase-progress',
    'change-access',
    'publish',
    'paid',
]);

const HUMAN_EFFECTS = new Set(['delete', 'erase-progress', 'change-access']);

const RULE_REASONS: Record<ConfirmationRule, ConfirmationReason | null> = {
    standard: null,
    always: 'protected',
    'campaign-settings': 'campaign-settings',
    'new-campaign': 'new-campaign',
};

/** Links of the input that the changed records do not hold yet. */
function newLinks(preview: PreparedPreview, input: unknown): string[] {
    const links = externalLinks(input);

    if (!links.size) return [];

    // `$dependencies` shows related records, not the changed one
    const before = preview.changes.flatMap((change) =>
        change.path === '$dependencies' ? [] : [change.before]
    );

    const saved = externalLinks([before, preview.savedLinks]);

    return [...links].filter((link) => !saved.has(link));
}

/** Why the action waits for the DM even in `auto`; empty when only the review mode asks. */
export function confirmationNotice(
    def: AssistantWriteAction,
    preview: PreparedPreview,
    input: unknown
): ConfirmationNotice {
    const links = newLinks(preview, input);

    const guarded =
        def.need.sessionOnly ||
        preview.effects.some((e) => HUMAN_EFFECTS.has(e.kind));

    const reason =
        RULE_REASONS[def.confirmation] ?? (guarded ? 'protected' : null);

    return {
        reasons: [
            ...(reason ? [reason] : []),
            ...(links.length ? (['new-link'] as const) : []),
        ],
        links: links
            .slice(0, ASSISTANT_LIMITS.shownLinks)
            .map((link) => link.slice(0, ASSISTANT_LIMITS.shownLinkChars)),
        linkCount: links.length,
    };
}

export const shownPreview = (
    { savedLinks: _savedLinks, ...preview }: PreparedPreview,
    confirmation: ConfirmationNotice
): ActionPreview => ({
    ...preview,
    ...(confirmation.reasons.length > 0 && { confirmation }),
});

export function confirmationFor(
    def: AssistantActionDef,
    mode: ExecutionMode,
    preview: PreparedPreview,
    input: unknown
): 'none' | 'human' {
    if (mode !== 'review' && mode !== 'auto')
        throw new ContentError(API_ERRORS.ASSISTANT_UNKNOWN_EXEC_MODE, 400);

    if (
        !Array.isArray(preview.effects) ||
        preview.effects.some((e) => !e || !EFFECT_KINDS.has(e.kind))
    )
        throw new ContentError(API_ERRORS.ASSISTANT_PREVIEW_INVALID, 400);

    if (def.effect === 'read' || def.effect === 'handoff') return 'none';

    if (!Object.hasOwn(RULE_REASONS, def.confirmation))
        throw new ContentError(
            API_ERRORS.ASSISTANT_UNKNOWN_CONFIRM_POLICY,
            400
        );

    return mode === 'review' ||
        confirmationNotice(def, preview, input).reasons.length > 0
        ? 'human'
        : 'none';
}
