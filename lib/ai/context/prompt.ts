import { actionsPromptLine } from './actions-line';
import {
    campaignBlocks,
    digestBlock,
    focusBlock,
    requiredBlocks,
} from './blocks';
import { type ContextBlock, fitContext } from './budget';
import { loadFocus } from './focus';
import { magicPromptLine } from './magic-line';

import 'server-only';
import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { AI_LIMITS, type AiThreadMode } from '@/lib/constants/platform/ai';
import { prisma } from '@/lib/db';
import { readCompendiumSummary } from '@/lib/server/assistant/actions/handoff/compendium-reads';
import { assistantCatalog } from '@/lib/server/assistant/catalog';
import { revalidateAssistantCaller } from '@/lib/server/assistant/execution/authorize';
import {
    type PartyMember,
    partySummary,
} from '@/lib/server/assistant/reads/party';
import { showSummary } from '@/lib/server/assistant/reads/show';
import type { AssistantCaller } from '@/lib/server/assistant/types';
import { ContentError } from '@/lib/server/content/errors';
import { loadDigestItems } from '@/lib/server/scenario/summary-store';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import type {
    AiFocus,
    AssistantContextDisclosure,
    ContextBlockId,
} from '@/types/ai';

export type SourceNoteSelection = {
    source: 'session-ui';
    selectedKeys: string[];
};

function validateSourceSelection(selection: SourceNoteSelection): string[] {
    if (selection.source !== 'session-ui')
        throw new ContentError(
            API_ERRORS.ASSISTANT_NOTE_SELECTION_REQUIRED,
            400
        );

    return selection.selectedKeys;
}

function promptMember(rules: Ruleset) {
    const own = systemServerOf(rules).ai?.promptMember;

    return (m: PartyMember) =>
        own?.(m) ?? {
            id: m.id,
            name: m.name,
            level: m.level,
            ...('class' in m && { class: m.class }),
            race: m.race,
            ...('armorClass' in m && { armorClass: m.armorClass }),
        };
}

async function loadPromptAccess(campaignId: string, caller: AssistantCaller) {
    if (!caller || caller.actor.campaignId !== campaignId)
        throw new ContentError(API_ERRORS.ASSISTANT_CONTEXT_UNAVAILABLE, 403);

    const actor = await revalidateAssistantCaller(caller);

    // Prompt context is a session DM boundary. Tokens use scoped tools and compendium handoffs.
    if (actor.via !== 'session')
        throw new ContentError(
            API_ERRORS.ASSISTANT_CONTEXT_DM_SESSION_ONLY,
            403
        );

    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: {
            name: true,
            description: true,
            aiInstructions: true,
            rules: true,
        },
    });

    if (!campaign) throw new ContentError(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

    const policy = caller.threadId
        ? await prisma.aiThread.findFirst({
              where: { id: caller.threadId, campaignId, userId: actor.userId },
              select: { executionMode: true },
          })
        : { executionMode: 'review' };

    if (!policy || !['review', 'auto'].includes(policy.executionMode))
        throw new ContentError(
            API_ERRORS.ASSISTANT_EXECUTION_POLICY_UNAVAILABLE,
            403
        );

    return { actor, campaign, executionMode: policy.executionMode };
}

function fitWithNotice(blocks: ContextBlock[]) {
    const ids: ContextBlockId[] = [];

    const fitted = fitContext(blocks, AI_LIMITS.contextChars, ids);

    if (!fitted.truncated) return { ...fitted, ids };

    const idsWithNotice: ContextBlockId[] = [];

    const { text } = fitContext(
        [
            {
                id: 'truncation',
                label: 'Truncation',
                text: '[truncated] Optional context was shortened or skipped. Read the full data with tools when needed.',
                required: true,
            },
            ...blocks,
        ],
        AI_LIMITS.contextChars,
        idsWithNotice
    );

    return { text, truncated: true, ids: idsWithNotice };
}

export async function buildInstructions({
    campaignId,
    mode,
    pageId,
    focus,
    caller,
    sourceNoteSelection,
    onDisclosure,
}: {
    campaignId: string;
    mode: AiThreadMode;
    pageId: string | null;
    focus?: AiFocus;
    caller: AssistantCaller;
    sourceNoteSelection?: SourceNoteSelection;
    onDisclosure?: (value: AssistantContextDisclosure) => void;
}): Promise<string> {
    const { actor, campaign, executionMode } = await loadPromptAccess(
        campaignId,
        caller
    );

    const rules = parseRules(campaign.rules);

    const domains = [
        ...new Set(
            assistantCatalog
                .listActions(actor, rules)
                .map((action) => action.id.split('.')[0])
        ),
    ].sort();

    const fixed = requiredBlocks({
        locale: caller.locale,
        mode,
        campaign,
        executionMode,
        systemLines: [
            systemServerOf(rules).ai?.promptLine ?? [],
            magicPromptLine(rules) ?? [],
            actionsPromptLine(rules) ?? [],
        ].flat(),
        domains,
    });

    // Validate mandatory content before loading optional private data.
    fitContext(fixed, AI_LIMITS.contextChars);

    const effectiveFocus = focus ?? (pageId ? { pageId } : undefined);

    const [party, show, focused, notes, digestItems] = await Promise.all([
        partySummary(campaignId, 20, rules),
        mode === 'live' ? showSummary(campaignId) : Promise.resolve(null),
        effectiveFocus
            ? loadFocus(campaignId, effectiveFocus, rules)
            : Promise.resolve(null),
        sourceNoteSelection
            ? readCompendiumSummary(actor, 'notes', {
                  selectedKeys: validateSourceSelection(sourceNoteSelection),
              })
            : Promise.resolve(null),
        mode === 'scenario' ? loadDigestItems(campaignId) : Promise.resolve([]),
    ]);

    const blocks = [
        ...fixed,
        ...campaignBlocks({
            mode,
            campaign,
            party: party.map(promptMember(rules)),
            focused,
            show,
            notes,
        }),
        focusBlock(mode, focused),
        digestBlock(digestItems, focused),
    ].filter((block) => block !== null);

    const { text, truncated, ids } = fitWithNotice(blocks);

    onDisclosure?.({
        blocks: ids,
        characters: text.length,
        truncated,
        focusAvailable: focused?.kind !== 'unavailable',
        sourceNoteCount: sourceNoteSelection?.selectedKeys.length ?? 0,
    });

    return text;
}
