'use client';

import { useProfile } from '@/components/character-profile/ProfileContext';
import type { RollDialogBodyProps } from '@/components/systems/types';
import type { SheetSituational } from '@/systems/wfrp/rules/characteristics/sheet-block';
import { situationsFor } from '@/systems/wfrp/rules/percentile/situational';
import type { WfrpTestRef } from '@/systems/wfrp/rules/percentile/test-bonus';
import { wfrpExtraOf } from '@/systems/wfrp/rules/sheet-test/extra';
import { skillDef } from '@/systems/wfrp/rules/skills/catalog';
import { SHEET_SLOT } from '@/systems/wfrp/rules/slots';

export interface SheetSituations {
    entries: SheetSituational[];
    isOn(when: string): boolean;
    toggle(when: string, on: boolean): void;
}

export function refOf(
    subject: RollDialogBodyProps['request']['subject']
): WfrpTestRef | null {
    if (subject.kind !== 'test') return null;

    if ('characteristic' in subject)
        return { characteristic: subject.characteristic as WfrpTestRef['characteristic'] };

    if (!('skill' in subject)) return null;

    return {
        skill: subject.skill,
        ...(subject.spec && { spec: subject.spec }),
        characteristic: skillDef(subject.skill)?.characteristic ?? 'wp',
    };
}

/** Null when no passive situational bonus applies to this roll. */
export function useSheetSituations({
    request,
    extra,
    setExtra,
}: Pick<
    RollDialogBodyProps,
    'request' | 'extra' | 'setExtra'
>): SheetSituations | null {
    const { sheet } = useProfile();

    const ref = refOf(request.subject);

    const entries = ref
        ? situationsFor(SHEET_SLOT.read(sheet.systemSlot)?.situational, ref)
        : [];

    if (entries.length === 0) return null;

    const picked = wfrpExtraOf(extra).situations ?? [];

    return {
        entries,
        isOn: (when) => picked.includes(when),
        toggle: (when, on) => {
            const next = on
                ? [...new Set([...picked, when])]
                : picked.filter((w) => w !== when);

            const { situations: _drop, ...rest } = wfrpExtraOf(extra);

            setExtra(next.length ? { ...rest, situations: next } : rest);
        },
    };
}
