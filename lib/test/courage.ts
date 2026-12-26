import { READY_SCALES } from '@/lib/utils/rules/scales/ready/catalog';
import type { Ruleset } from '@/lib/utils/rules/schema';
import {
    FALLBACK_SYSTEM_KEY,
    PRESETS,
} from '@/lib/utils/rules/systems/catalog';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';

const BASE = PRESETS[FALLBACK_SYSTEM_KEY].base;

export function courageIn(p: BattleParticipant): number;
export function courageIn(p: BattleParticipant | undefined): number | undefined;
export function courageIn(p: BattleParticipant | undefined) {
    return p && (p.battleData.scales?.courage?.value ?? 0);
}

export const withCourage = (
    p: BattleParticipant,
    value: number,
    bound = 3
): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        scales: {
            ...p.battleData.scales,
            courage: { value, min: -bound, max: bound },
        },
    },
});

/** What a failed panic check leaves: the turn and the reaction are spent */
export const panicked = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    actionFlags: {
        ...p.actionFlags,
        hasUsedAction: true,
        hasUsedBonusAction: true,
        hasUsedReaction: true,
    },
    battleData: { ...p.battleData, forcedAction: { action: 'halt' } },
});

/** Scene state of an old battle: a check rolled by the retired module and not applied yet */
export const oldPendingCheck = (
    participantId: string,
    result: { shouldSkipTurn?: boolean; hasExtraTurn?: boolean } = {}
): SystemSlot => ({
    key: BASE,
    data: {
        ext: {
            morale: {
                pending: {
                    participantId,
                    d10Roll: 1,
                    moraleResult: {
                        shouldSkipTurn: false,
                        hasExtraTurn: false,
                        moralePositive: false,
                        message: '',
                        ...result,
                    },
                },
            },
        },
    },
});

/** The rules with the standard courage scale, which carries the fear mark */
export const withCourageScale = (rules: Ruleset): Ruleset => ({
    ...rules,
    scales: { ...rules.scales, list: [READY_SCALES.courage.build(3)] },
});
