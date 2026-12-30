import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleAction } from '@/types/battle/actions';
import type { ResultFx } from '@/types/battle/scene';

type SpellSaves = Extract<ResultFx, { kind: 'spell' }>['saves'];

type HpChange = {
    participantId: string;
    participantName: string;
    change: number;
};

export function hpTotals(
    changes: HpChange[]
): { name: string; change: number }[] {
    const byId = new Map<string, { name: string; change: number }>();

    for (const c of changes) {
        const kept = byId.get(c.participantId);

        byId.set(c.participantId, {
            name: c.participantName,
            change: (kept?.change ?? 0) + c.change,
        });
    }

    return [...byId.values()].filter((c) => c.change !== 0);
}

export function buildSpellResultFx(
    spellName: string,
    changes: HpChange[],
    targetCount: number,
    system?: SystemSlot,
    countered?: boolean,
    saves?: SpellSaves
): ResultFx {
    return {
        kind: 'spell',
        spellName,
        ...(countered && { countered: true as const }),
        changes: hpTotals(changes),
        targetCount,
        ...(system && { system }),
        ...(saves && { saves }),
    };
}

/** Casting test of the caster's new log entry, when the system rolled one. */
export function castDetailsOf(
    log: BattleAction[],
    seen: Set<number>,
    actorId: string
): SystemSlot | undefined {
    return log.findLast(
        (e) =>
            !seen.has(e.actionIndex) &&
            e.actorId === actorId &&
            e.actionType === 'spell' &&
            e.actionDetails?.system
    )?.actionDetails?.system;
}

/** Saves of the caster's new log entry; undefined unless the system judged them by degrees */
export function castSavesOf(
    log: BattleAction[],
    seen: Set<number>,
    actorId: string
): SpellSaves | undefined {
    const throws = log.findLast(
        (e) =>
            !seen.has(e.actionIndex) &&
            e.actorId === actorId &&
            e.actionType === 'spell' &&
            e.actionDetails?.savingThrows
    )?.actionDetails.savingThrows;

    if (!throws?.some((s) => s.degree !== undefined)) return undefined;

    return throws.map((s) => ({
        targetId: s.participantId,
        success: s.result === 'success',
        ...(s.degree !== undefined && { degree: s.degree }),
    }));
}

export const wasCountered = (
    log: BattleAction[],
    seen: Set<number>,
    actorId: string
): boolean =>
    log.some(
        (e) =>
            !seen.has(e.actionIndex) &&
            e.actorId === actorId &&
            e.actionDetails?.countered === true
    );
