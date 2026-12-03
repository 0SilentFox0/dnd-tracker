import type {
    SpellFlowAction,
    SpellFlowState,
    SpellPick,
} from './spell-flow-types';
import { withInputCount } from './spell-pick';

import type { SpellCastData } from '@/types/api';

export * from './spell-costs';
export * from './spell-flow-types';
export * from './spell-pick';

export const initialSpellFlow: SpellFlowState = {
    step: 'closed',
    level: 0,
    targetIds: [],
    saves: {},
    attacks: {},
    damage: [],
};

const selfCentered = (p: SpellPick | undefined) =>
    p?.template?.shape === 'emanation';

const needsRolls = (p: SpellPick) =>
    p.needsSaves ||
    !!p.needsAttackRolls ||
    !!p.castTest ||
    p.diceSlots.length > 0;

export const optionMissing = (s: SpellFlowState): boolean =>
    !!s.pick?.options && s.optionIndex === undefined;

export const choiceNeeded = (s: SpellFlowState): boolean => {
    const c = s.pick?.choice;

    return (
        !!c &&
        (c.onOption === undefined || c.onOption === s.optionIndex)
    );
};

const perTargetChoice = (s: SpellFlowState): boolean => {
    const c = s.pick?.choice;

    return c?.kind === 'unit' && !!c.effect.perTarget && choiceNeeded(s);
};

export const choiceMissing = (s: SpellFlowState): boolean => {
    if (!choiceNeeded(s)) return false;

    if (perTargetChoice(s))
        return (
            s.targetIds.length === 0 ||
            s.targetIds.some((id) => !s.pickedIds?.[id])
        );

    return !s.pickedId;
};

export function rollsComplete(s: SpellFlowState): boolean {
    if (!s.pick) return false;

    return (
        s.pick.diceSlots.every((_, i) => typeof s.damage[i] === 'number') &&
        (!s.pick.castTest || castTestRolled(s))
    );
}

function castTestRolled(s: SpellFlowState): boolean {
    if (s.castServer) return true;

    return s.castRoll !== undefined;
}

const afterTargets = (s: SpellFlowState): SpellFlowState =>
    s.pick && needsRolls(s.pick)
        ? { ...s, step: 'rolls' }
        : { ...s, step: 'summary' };

const BACK_ORDER: SpellFlowState['step'][] = [
    'book',
    'spell',
    'targets',
    'rolls',
    'summary',
];

function previousStep(s: SpellFlowState): SpellFlowState['step'] | null {
    let i = BACK_ORDER.indexOf(s.step) - 1;

    if (BACK_ORDER[i] === 'rolls' && s.pick && !needsRolls(s.pick)) i -= 1;

    if (
        BACK_ORDER[i] === 'targets' &&
        (s.pick?.targetMode === 'none' ||
            s.pick?.targetMode === 'all' ||
            selfCentered(s.pick))
    )
        i -= 1;

    return i >= 0 ? BACK_ORDER[i] : null;
}

export const canGoBack = (s: SpellFlowState): boolean =>
    previousStep(s) !== null;

const firstLevelWithSpells = (current: number, levels: number[]): number =>
    levels.length === 0 || levels.includes(current)
        ? current
        : Math.min(...levels);

function reconcileSpellPick(
    s: SpellFlowState,
    incoming: SpellPick,
    patch: Partial<SpellFlowState>
): SpellFlowState {
    const count = patch.inputCount ?? s.inputCount;

    const pick = count ? withInputCount(incoming, count) : incoming;

    const sameDice =
        s.pick?.diceSlots.length === pick.diceSlots.length &&
        s.pick.diceSlots.every((d, i) => d === pick.diceSlots[i]);

    const targetIds =
        pick.maxTargets === undefined
            ? s.targetIds
            : s.targetIds.slice(0, pick.maxTargets);

    const kept = <T>(rolls: Record<string, T>) =>
        Object.fromEntries(
            Object.entries(rolls).filter(([id]) => targetIds.includes(id))
        );

    const next: SpellFlowState = {
        ...s,
        ...patch,
        pick,
        targetIds,
        saves: kept(s.saves),
        attacks: kept(s.attacks),
        damage: sameDice ? s.damage : pick.diceSlots.map(() => undefined),
        error: undefined,
    };

    return next.step === 'summary' && !rollsComplete(next)
        ? { ...next, step: 'rolls' }
        : next;
}

export function spellFlow(
    s: SpellFlowState,
    a: SpellFlowAction
): SpellFlowState {
    switch (a.type) {
        case 'OPEN':
            return {
                ...initialSpellFlow,
                step: 'book',
                casterId: a.casterId,
                level: firstLevelWithSpells(a.level, a.levels ?? []),
            };
        case 'SPELLS_LOADED':
            return s.step !== 'book' || s.levelPinned
                ? s
                : { ...s, level: firstLevelWithSpells(s.level, a.levels) };
        case 'SET_LEVEL':
            return {
                ...initialSpellFlow,
                step: 'book',
                casterId: s.casterId,
                level: a.level,
                levelPinned: true,
            };
        case 'PICK':
            return {
                ...s,
                step: 'spell',
                pick: a.pick,
                slotKey: a.slotKey,
                grantKey: a.grantKey,
                castLevel: a.castLevel,
                optionIndex: undefined,
                pickedId: undefined,
                pickedIds: undefined,
                inputCount: a.pick.inputDice ? 1 : undefined,
                targetIds: [],
                aim: undefined,
                cell: undefined,
                passengerId: undefined,
                saves: {},
                attacks: {},
                damage: a.pick.diceSlots.map(() => undefined),
                castRoll: undefined,
                castSecond: undefined,
                castServer: undefined,
                castSystem: undefined,
                useIngredient: undefined,
                error: undefined,
            };
        case 'SET_SLOT':
            return reconcileSpellPick(s, a.pick, {
                slotKey: a.slotKey,
                grantKey: undefined,
                castLevel: undefined,
            });
        case 'SET_GRANT':
            return reconcileSpellPick(s, a.pick, {
                grantKey: a.grantKey,
                castLevel: a.castLevel,
                slotKey: undefined,
            });
        case 'SET_CAST_LEVEL':
            return reconcileSpellPick(s, a.pick, { castLevel: a.castLevel });
        case 'SET_OPTION':
            return s.pick?.options &&
                a.index >= 0 &&
                a.index < s.pick.options.length
                ? {
                      ...s,
                      optionIndex: a.index,
                      pickedId: undefined,
                      pickedIds: undefined,
                  }
                : s;
        case 'SET_PICKED':
            return { ...s, pickedId: a.id };
        case 'PICK_FOR': {
            const { [a.targetId]: _old, ...rest } = s.pickedIds ?? {};

            return {
                ...s,
                pickedIds: a.id ? { ...rest, [a.targetId]: a.id } : rest,
            };
        }
        case 'SET_INPUT':
            return s.pick?.inputDice
                ? reconcileSpellPick(s, s.pick, {
                      inputCount: withInputCount(s.pick, a.count).diceSlots
                          .length,
                  })
                : s;
        case 'SET_ATTACK': {
            const { [a.id]: _cleared, ...rest } = s.attacks;

            return {
                ...s,
                attacks:
                    a.value === undefined ? rest : { ...rest, [a.id]: a.value },
            };
        }
        case 'TO_TARGETS':
            if (!s.pick) return s;

            return s.pick.targetMode === 'none' ||
                s.pick.targetMode === 'all' ||
                selfCentered(s.pick)
                ? afterTargets(s)
                : { ...s, step: 'targets' };
        case 'TOGGLE_TARGET': {
            if (s.pick?.targetMode === 'single')
                return {
                    ...s,
                    targetIds: [a.id],
                    cell: undefined,
                    saves: {},
                    pickedIds: undefined,
                };

            if (s.targetIds.includes(a.id)) {
                const { [a.id]: _gone, ...saves } = s.saves;

                return {
                    ...s,
                    targetIds: s.targetIds.filter((id) => id !== a.id),
                    saves,
                    pickedIds: keepIds(
                        s.pickedIds,
                        s.targetIds.filter((id) => id !== a.id)
                    ),
                };
            }

            if (
                s.pick?.maxTargets !== undefined &&
                s.targetIds.length >= s.pick.maxTargets
            )
                return s;

            return { ...s, targetIds: [...s.targetIds, a.id] };
        }
        case 'PICK_TARGET': {
            if (s.step !== 'targets') return s;

            const next = spellFlow(s, { type: 'TOGGLE_TARGET', id: a.id });

            return next.pick?.targetMode === 'single' &&
                !next.pick.chain &&
                !next.pick.destination
                ? spellFlow(next, { type: 'CONFIRM_TARGETS' })
                : next;
        }
        case 'SET_AIM': {
            if (s.step !== 'targets' || s.pick?.targetMode !== 'template')
                return s;

            const saves = Object.fromEntries(
                Object.entries(s.saves).filter(([id]) =>
                    a.targetIds.includes(id)
                )
            );

            return {
                ...s,
                aim: a.aim,
                targetIds: a.targetIds,
                saves,
                pickedIds: keepIds(s.pickedIds, a.targetIds),
            };
        }
        case 'SET_CELL':
            return s.step === 'targets' && s.pick?.destination
                ? { ...s, cell: a.cell }
                : s;
        case 'SET_PASSENGER':
            return s.pick?.passenger ? { ...s, passengerId: a.id } : s;
        case 'CONFIRM_TARGETS':
            if (s.step !== 'targets') return s;

            if (s.pick?.targetMode === 'template')
                return s.aim ? afterTargets(s) : s;

            if (s.pick?.destination && !s.cell) return s;

            return s.targetIds.length === 0 ? s : afterTargets(s);
        case 'SET_SAVE': {
            const { [a.id]: _cleared, ...rest } = s.saves;

            return {
                ...s,
                saves:
                    a.value === undefined ? rest : { ...rest, [a.id]: a.value },
            };
        }
        case 'SET_DAMAGE':
            return {
                ...s,
                damage: s.damage.map((v, i) => (i === a.index ? a.value : v)),
            };
        case 'SET_CAST_ROLL':
            return {
                ...s,
                castRoll: a.roll,
                castSecond: a.second,
                castServer: a.roll === undefined ? true : undefined,
            };
        case 'SET_CAST_INGREDIENT':
            return { ...s, useIngredient: a.value };

        case 'SET_CAST_SYSTEM':
            return {
                ...s,
                castSystem: a.value ?? undefined,
                castRoll: undefined,
                castSecond: undefined,
                castServer: undefined,
            };
        case 'TO_SUMMARY':
            return rollsComplete(s)
                ? { ...s, step: 'summary', error: undefined }
                : s;
        case 'BACK': {
            const prev = previousStep(s);

            return prev ? { ...s, step: prev, error: undefined } : s;
        }
        case 'SUBMIT':
            return s.step === 'summary'
                ? { ...s, step: 'submitting', error: undefined }
                : s;
        case 'WAIT_CRIT':
            return s.step === 'submitting' ? { ...s, waitingCrit: true } : s;
        case 'SUCCESS':
            return { ...s, step: 'result', waitingCrit: false };
        case 'FAIL':
            return {
                ...s,
                step: 'summary',
                error: a.error,
                waitingCrit: false,
            };
        case 'CLOSE':
            return initialSpellFlow;
    }
}

const pickedForTargets = (s: SpellFlowState): Record<string, string> =>
    Object.fromEntries(
        s.targetIds.flatMap((id) => {
            const picked = s.pickedIds?.[id];

            return picked ? [[id, picked]] : [];
        })
    );

const keepIds = (
    picked: Record<string, string> | undefined,
    ids: string[]
) =>
    picked &&
    Object.fromEntries(Object.entries(picked).filter(([id]) => ids.includes(id)));

function withTargets(s: SpellFlowState, ids: string[]): SpellFlowState {
    if (
        ids.length === s.targetIds.length &&
        ids.every((id, i) => id === s.targetIds[i])
    )
        return s;

    return {
        ...s,
        targetIds: ids,
        saves: Object.fromEntries(
            Object.entries(s.saves).filter(([id]) => ids.includes(id))
        ),
        pickedIds: keepIds(s.pickedIds, ids),
    };
}

export function withLiveAimTargets(
    s: SpellFlowState,
    liveIds: string[]
): SpellFlowState {
    return s.pick?.targetMode === 'template' && (s.aim || selfCentered(s.pick))
        ? withTargets(s, liveIds)
        : s;
}

export function withAllTargets(
    s: SpellFlowState,
    sideIds: string[]
): SpellFlowState {
    return s.pick?.targetMode === 'all' ? withTargets(s, sideIds) : s;
}

export function withChainTargets(
    s: SpellFlowState,
    chainIds: string[]
): SpellFlowState {
    return s.pick?.chain && s.targetIds.length > 0
        ? withTargets(s, chainIds)
        : s;
}

export function spellPayload(s: SpellFlowState): SpellCastData {
    const saves = Object.entries(s.saves).map(([participantId, roll]) => ({
        participantId,
        roll,
    }));

    const attacks = s.pick?.needsAttackRolls
        ? Object.entries(s.attacks)
              .filter(([id]) => s.targetIds.includes(id))
              .map(([participantId, roll]) => ({ participantId, roll }))
        : [];

    return {
        casterId: s.casterId as string,
        spellId: (s.pick?.inline?.spellId ?? s.pick?.spellId) as string,
        targetIds:
            s.pick?.targetMode === 'none'
                ? []
                : s.pick?.chain
                  ? s.targetIds.slice(0, 1)
                  : s.targetIds,
        ...(s.pick?.targetMode === 'template' &&
            !selfCentered(s.pick) &&
            s.aim && { targetCell: s.aim }),
        ...(s.pick?.destination && s.cell && { targetCell: s.cell }),
        ...(s.pick?.passenger &&
            s.passengerId && { passengerId: s.passengerId }),
        diceRolls: s.damage.filter((v): v is number => typeof v === 'number'),
        ...(saves.length > 0 && { saveRolls: saves }),
        ...(attacks.length > 0 && { attackRolls: attacks }),
        ...(s.slotKey && { slotKey: s.slotKey }),
        ...((s.pick?.inline?.grantKey ?? s.grantKey) && {
            grantKey: s.pick?.inline?.grantKey ?? s.grantKey,
        }),
        ...(s.castLevel !== undefined && { castLevel: s.castLevel }),
        ...(s.pick?.inputDice &&
            s.inputCount !== undefined && { inputCount: s.inputCount }),
        ...(s.pick?.options &&
            s.optionIndex !== undefined && { optionIndex: s.optionIndex }),
        ...(choiceNeeded(s) &&
            !perTargetChoice(s) &&
            s.pickedId && { pickedId: s.pickedId }),
        ...(perTargetChoice(s) && { pickedIds: pickedForTargets(s) }),
        ...(s.pick?.castTest && castTestPayload(s)),
        ...(s.useIngredient && { useIngredient: true as const }),
    };
}

function castTestPayload(
    s: SpellFlowState
): Pick<SpellCastData, 'castRoll' | 'serverRoll' | 'system' | 'secondRoll'> {
    return {
        ...(s.castServer
            ? { serverRoll: true as const }
            : s.castRoll !== undefined && { castRoll: s.castRoll }),
        ...(s.castSystem && { system: s.castSystem }),
        ...(s.castSystem &&
            !s.castServer &&
            s.castSecond !== undefined && { secondRoll: s.castSecond }),
    };
}
