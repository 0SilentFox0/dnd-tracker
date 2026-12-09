'use client';

import { refOf } from './useSheetSituations';

import { useProfile } from '@/components/character-profile/ProfileContext';
import type { RollDialogBodyProps } from '@/components/systems/types';
import type { SheetSessionPower } from '@/systems/wfrp/rules/characteristics/sheet-block';
import { powerFits } from '@/systems/wfrp/rules/percentile/session-power';
import { wfrpExtraOf } from '@/systems/wfrp/rules/sheet-test/extra';
import { SHEET_SLOT } from '@/systems/wfrp/rules/slots';

export interface SheetSessionPowers {
    entries: SheetSessionPower[];
    isOn(key: string): boolean;
    toggle(key: string, on: boolean): void;
}

/** Null when no once-per-session power fits this roll; one power per roll */
export function useSheetSessionPowers({
    request,
    extra,
    setExtra,
}: Pick<
    RollDialogBodyProps,
    'request' | 'extra' | 'setExtra'
>): SheetSessionPowers | null {
    const { sheet } = useProfile();

    const base = refOf(request.subject);

    const { situations, power, ...rest } = wfrpExtraOf(extra);

    const entries = base
        ? (SHEET_SLOT.read(sheet.systemSlot)?.powers ?? []).filter(
              (o) => o.key === power || powerFits(o, { ...base, situations })
          )
        : [];

    if (entries.length === 0) return null;

    return {
        entries,
        isOn: (key) => power === key,
        toggle: (key, on) =>
            setExtra({
                ...rest,
                ...(situations && { situations }),
                ...(on && { power: key }),
            }),
    };
}
