import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { ASSISTANT_LIMITS } from '@/lib/constants/platform/assistant';
import type {
    ActionPreview,
    AssistantActionDef,
    AssistantWriteAction,
    ConfirmationNotice,
    ConfirmationReason,
    ConfirmationRule,
    ExecutionMode,
    PreparedPreview,
} from '@/lib/server/assistant/types';
import { ContentError } from '@/lib/server/content/errors';
import { addedLinks } from '@/lib/utils/ai/external-links';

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

// shown for context: related records and the state of the whole campaign, not the record being changed
const CONTEXT_PATHS = new Set(['$dependencies', '$operation']);

/** Links of the input that the changed records do not hold yet. */
function newLinks(preview: PreparedPreview, input: unknown): string[] {
    if (preview.newLinks) return [...new Set(preview.newLinks)];

    const before = preview.changes.flatMap((change) =>
        CONTEXT_PATHS.has(change.path) ? [] : [change.before]
    );

    return addedLinks([before, preview.savedLinks], input);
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
            ...(preview.changesRules && reason !== 'campaign-settings'
                ? (['campaign-settings'] as const)
                : []),
            ...(links.length ? (['new-link'] as const) : []),
        ],
        links: links
            .slice(0, ASSISTANT_LIMITS.shownLinks)
            .map((link) => link.slice(0, ASSISTANT_LIMITS.shownLinkChars)),
        linkCount: links.length,
    };
}

export const shownPreview = (
    {
        savedLinks: _saved,
        newLinks: _new,
        changesRules: _rules,
        ...preview
    }: PreparedPreview,
    confirmation: ConfirmationNotice
): ActionPreview => ({
    ...preview,
    ...(confirmation.reasons.length > 0 && { confirmation }),
});

export function confirmationFor(
    def: AssistantActionDef,
    mode: ExecutionMode,
    preview: PreparedPreview,
    input: unknown,
    notice?: ConfirmationNotice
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
        (notice ?? confirmationNotice(def, preview, input)).reasons.length > 0
        ? 'human'
        : 'none';
}
