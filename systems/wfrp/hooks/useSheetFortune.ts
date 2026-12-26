'use client';

import { useProfile } from '@/components/character-profile/ProfileContext';
import type { RollDialogBodyProps } from '@/components/systems/types';
import { useCampaignRules } from '@/lib/hooks/systems-kit';
import { editionOf } from '@/systems/wfrp/rules/edition';
import type {
    FortuneKind,
    SheetFortuneKind,
} from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { wfrpExtraOf } from '@/systems/wfrp/rules/sheet-test/extra';
import { SHEET_SLOT } from '@/systems/wfrp/rules/slots';

type FortuneChoice = FortuneKind | null;

const TO_CHOICE: Record<SheetFortuneKind, FortuneChoice> = {
    advantage: 'sl',
    reroll: 'reroll',
    notFail: 'notFail',
};

const FROM_CHOICE = {
    sl: 'advantage',
    reroll: 'reroll',
    notFail: 'notFail',
} as const;

export interface SheetFortune {
    left: number;
    fateLeft?: number;
    value: FortuneChoice;
    onChange(value: FortuneChoice): void;
    advantageLabel: boolean;
    rerolls?: { value: number; set(n: number): void };
    notFail?: {
        critical: boolean;
        set(critical: boolean): void;
    };
}

/** Null when the hero has nothing to spend. */
export function useSheetFortune({
    extra,
    setExtra,
}: Pick<RollDialogBodyProps, 'extra' | 'setExtra'>): SheetFortune | null {
    const { campaignId, sheet } = useProfile();

    const rules = useCampaignRules(campaignId).data;

    const block = SHEET_SLOT.read(sheet.systemSlot);

    if (!block) return null;

    const canon = editionOf(rules).fortunePools === 'split';

    const left = block.fortune ?? 0;

    const fateLeft = canon ? (block.fateLeft ?? block.fate) : undefined;

    if (left < 1 && (fateLeft ?? 0) < 1) return null;

    const picked = wfrpExtraOf(extra);

    const kind = picked.fortune;

    const kept = picked.situations ? { situations: picked.situations } : {};

    return {
        left,
        fateLeft,
        value: kind ? TO_CHOICE[kind as SheetFortuneKind] : null,
        onChange: (value) =>
            setExtra({
                ...kept,
                ...(value && { fortune: FROM_CHOICE[value] }),
            }),
        advantageLabel: editionOf(rules).advantageModel === 'reverse',
        ...(canon && {
            rerolls: {
                value: picked.rerolls ?? 1,
                set: (n) => setExtra({ ...picked, rerolls: n }),
            },
            notFail: {
                critical: picked.critical === true,
                set: (critical) =>
                    setExtra({
                        ...kept,
                        fortune: 'notFail',
                        ...(critical && { critical }),
                    }),
            },
        }),
    };
}
