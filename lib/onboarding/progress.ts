import { DAY_MS } from '@/lib/constants/platform/time';
import { DM_STEPS, PLAYER_STEPS } from '@/lib/onboarding/checklists';
import {
    CHECKLIST_HIDDEN,
    HIDE_ALL_HINTS_KEY,
    hintKey,
} from '@/lib/onboarding/flag-keys';
import type {
    ChecklistState,
    OnboardingFacts,
    OnboardingFlags,
    OnboardingRole,
    OnboardingStep,
    StepVariant,
    WhatsNewEntry,
} from '@/lib/onboarding/types';

const CHECKLIST_COLLAPSED_DAYS = 7;

export interface StepStatus {
    id: string;
    variant?: StepVariant;
    href?: string;
    helpSlug?: string;
    optional: boolean;
    informational: boolean;
    done: boolean;
}

function variantOf<F>(step: OnboardingStep<F>, facts: F) {
    const variant = step.variant?.(facts);

    return variant ? { variant } : {};
}

function statuses<F>(
    steps: OnboardingStep<F>[],
    facts: F,
    campaignId: string
): StepStatus[] {
    return steps.map((s) => ({
        id: s.id,
        ...variantOf(s, facts),
        ...(s.href && { href: s.href(campaignId) }),
        ...(s.helpSlug && { helpSlug: s.helpSlug }),
        optional: !!s.optional,
        informational: !!s.informational,
        done: s.isDone(facts),
    }));
}

// invitations and the AI assistant are off for demo copies
const DEMO_COPY_EXCLUDED_STEPS = ['players', 'ai'];

export function checklistProgress(
    facts: OnboardingFacts,
    campaignId: string,
    options: { demoCopy?: boolean } = {}
) {
    const dmSteps = options.demoCopy
        ? DM_STEPS.filter((s) => !DEMO_COPY_EXCLUDED_STEPS.includes(s.id))
        : DM_STEPS;

    const steps =
        facts.role === 'dm'
            ? statuses(dmSteps, facts.dm, campaignId)
            : statuses(PLAYER_STEPS, facts.player, campaignId);

    const required = steps.filter((s) => !s.optional);

    const requiredDone = required.filter((s) => s.done).length;

    return {
        steps,
        requiredDone,
        requiredTotal: required.length,
        allRequiredDone: requiredDone === required.length,
    };
}

export function checklistState(
    flag: string | null | undefined,
    allRequiredDone: boolean,
    now: Date
): ChecklistState {
    if (flag === CHECKLIST_HIDDEN) return 'hidden';

    const completedAt = flag ? Date.parse(flag) : NaN;

    // the completion date pins the result: later fact regressions never re-open the checklist
    if (Number.isNaN(completedAt))
        return allRequiredDone ? 'collapsed' : 'open';

    return now.getTime() - completedAt >= CHECKLIST_COLLAPSED_DAYS * DAY_MS
        ? 'hidden'
        : 'collapsed';
}

export function visibleWhatsNew(
    entries: WhatsNewEntry[],
    audiences: OnboardingRole[]
): WhatsNewEntry[] {
    return entries.filter(
        (e) => e.audience === 'all' || audiences.includes(e.audience)
    );
}

export function unseenWhatsNew(
    entries: WhatsNewEntry[],
    audiences: OnboardingRole[],
    lastSeenId: string | null | undefined
): WhatsNewEntry[] {
    const seenIndex = entries.findIndex((e) => e.id === lastSeenId);

    // unknown id (record removed): treat everything as seen instead of replaying the history
    if (seenIndex < 0) return [];

    return visibleWhatsNew(entries.slice(0, seenIndex), audiences);
}

export function isHintHidden(id: string, flags: OnboardingFlags): boolean {
    return HIDE_ALL_HINTS_KEY in flags || hintKey(id) in flags;
}
