import type { MechanicDraft } from './mechanic-draft-build';

import 'server-only';
import { formatText } from '@/lib/i18n/translate/text-ref';
import type { Translator } from '@/lib/i18n/translate/translator';
import {
    describeMechanic,
    describeScale,
} from '@/lib/server/campaigns/rule-text';
import { checkOddsOf } from '@/lib/utils/rules/mechanics/check-odds';
import { mechanicConflicts } from '@/lib/utils/rules/mechanics/mechanic-conflicts';
import { previewOdds } from '@/lib/utils/rules/mechanics/mechanic-preview';
import { scaleConflicts } from '@/lib/utils/rules/scales/conflicts';
import { scaleLabel } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { MechanicDraftView } from '@/types/assistant';

const PREVIEW_RUNS = 200;

/** The rules as they would read with the draft switched on */
function switchedOn(rules: Ruleset, { mechanic, scale }: MechanicDraft) {
    return {
        ...rules,
        customMechanics: {
            ...rules.customMechanics,
            list: [
                ...rules.customMechanics.list,
                { ...mechanic, enabled: true },
            ],
        },
        scales: scale
            ? {
                  ...rules.scales,
                  list: [...rules.scales.list, { ...scale, enabled: true }],
              }
            : rules.scales,
    };
}

function conflictTexts(t: Translator, rules: Ruleset): Map<string, string> {
    return new Map([
        ...mechanicConflicts(rules).map(
            (c) =>
                [
                    `${c.code}:${c.mechanicIds.join()}`,
                    t(`rules.customMechanics.conflicts.${c.code}`),
                ] as const
        ),
        ...scaleConflicts(rules).map(
            (c) =>
                [
                    `${c.code}:${c.scale?.id}:${c.threshold}`,
                    t(`rulesBuilder.scales.conflicts.${c.code}`, {
                        name: c.scale
                            ? formatText(t, scaleLabel(c.scale))
                            : '',
                        threshold: c.threshold ?? '',
                    }),
                ] as const
        ),
    ]);
}

function oddsLines(
    t: Translator,
    { mechanic }: MechanicDraft,
    rules: Ruleset
): string[] {
    if (mechanic.ability.trigger.event === 'passive') return [];

    const odds = previewOdds(
        { ...mechanic, enabled: true },
        rules,
        PREVIEW_RUNS
    );

    const line = (key: Exclude<keyof typeof odds, 'check'>) =>
        t(`rules.customMechanics.preview.${key}`, {
            percent: Math.round(odds[key] * 100),
        });

    return [
        line('fired'),
        ...(['extraTurn', 'skipsTurn', 'strikesBack'] as const)
            .filter((key) => odds[key] > 0)
            .map(line),
        ...checkOddsOf(odds).map(({ key, share }) =>
            t(`rules.customMechanics.preview.${key}`, {
                percent: Math.round(share * 100),
            })
        ),
        t('rules.customMechanics.preview.runs', { runs: PREVIEW_RUNS }),
    ];
}

/** What the DM reads on the confirmation card, and the contradictions the draft would bring */
export function draftView(
    t: Translator,
    draft: MechanicDraft,
    rules: Ruleset
): { view: MechanicDraftView; conflicts: string[] } {
    const next = switchedOn(rules, draft);

    const before = conflictTexts(t, rules);

    return {
        view: {
            sections: [
                describeMechanic(t, draft.mechanic, next),
                ...(draft.scale
                    ? [describeScale(t, draft.scale, next)]
                    : []),
            ],
            odds: oddsLines(t, draft, next),
        },
        conflicts: [...conflictTexts(t, next)]
            .filter(([key]) => !before.has(key))
            .map(([, text]) => text),
    };
}
