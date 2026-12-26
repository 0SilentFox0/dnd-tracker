import { needsRolls, rollsComplete } from './spell-flow-guards';
import type {
    SpellFlowAction,
    SpellFlowState,
    SpellPick,
} from './spell-flow-types';
import { withInputCount } from './spell-pick';
import { isAimed, reaimDue, toReaim } from './spell-reaim';
import { aimTemplate, toggleTarget } from './spell-targets';

export * from './spell-costs';
export {
    choiceMissing,
    choiceNeeded,
    optionMissing,
    rollsComplete,
} from './spell-flow-guards';
export * from './spell-flow-types';
export { spellPayload } from './spell-payload';
export * from './spell-pick';
export { reaimDue } from './spell-reaim';
export {
    withAllTargets,
    withChainTargets,
    withLiveAimTargets,
} from './spell-targets';

export const initialSpellFlow: SpellFlowState = {
    step: 'closed',
    level: 0,
    targetIds: [],
    saves: {},
    attacks: {},
    damage: [],
};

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
    if (s.step === 'targets' && s.reaiming) return 'rolls';

    let i = BACK_ORDER.indexOf(s.step) - 1;

    if (BACK_ORDER[i] === 'rolls' && s.pick && !needsRolls(s.pick)) i -= 1;

    if (BACK_ORDER[i] === 'targets' && s.pick && !isAimed(s.pick)) i -= 1;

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

    const targetIds = s.targetIds.slice(
        0,
        pick.targetMode === 'single' ? 1 : pick.maxTargets
    );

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
            return pickSpell(s, a);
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

            return isAimed(s.pick)
                ? { ...s, step: 'targets', reaiming: undefined }
                : afterTargets(s);
        case 'TOGGLE_TARGET':
            return toggleTarget(s, a.id);
        case 'PICK_TARGET':
            return pickTarget(s, a.id);
        case 'SET_AIM':
            return aimTemplate(s, a);
        case 'SET_CELL':
            return s.step === 'targets' && s.pick?.destination
                ? { ...s, cell: a.cell }
                : s;
        case 'SET_PASSENGER':
            return s.pick?.passenger ? { ...s, passengerId: a.id } : s;
        case 'CONFIRM_TARGETS':
            return confirmTargets(s);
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
            return setCastSystem(s, a);
        case 'TO_SUMMARY':
            if (!rollsComplete(s)) return s;

            return reaimDue(s)
                ? toReaim(s)
                : { ...s, step: 'summary', error: undefined };
        case 'BACK': {
            const prev = previousStep(s);

            return prev
                ? { ...s, step: prev, reaiming: undefined, error: undefined }
                : s;
        }
        case 'SUBMIT':
            return s.step === 'summary'
                ? { ...s, step: 'submitting', error: undefined }
                : s;
        case 'WAIT_CRIT':
            return s.step === 'submitting' ? { ...s, waitingCrit: true } : s;
        // an answer may land after the book was closed or opened anew
        case 'SUCCESS':
            return s.step === 'submitting'
                ? { ...s, step: 'result', waitingCrit: false }
                : s;
        case 'FAIL':
            return failFlow(s, a);
        case 'CLOSE':
            return initialSpellFlow;
    }
}

/** A failed preparation of a long cast keeps the page it was sent from */
function failFlow(
    s: SpellFlowState,
    { error }: Extract<SpellFlowAction, { type: 'FAIL' }>
): SpellFlowState {
    if (s.step === 'closed') return s;

    return {
        ...s,
        step: s.step === 'submitting' ? 'summary' : s.step,
        error,
        waitingCrit: false,
    };
}

function setCastSystem(
    s: SpellFlowState,
    {
        value,
        pick,
        unreached = [],
    }: Extract<SpellFlowAction, { type: 'SET_CAST_SYSTEM' }>
): SpellFlowState {
    const patch = {
        castSystem: value ?? undefined,
        castRoll: undefined,
        castSecond: undefined,
        castServer: undefined,
    };

    return pick
        ? reconcileSpellPick(
              {
                  ...s,
                  targetIds: s.targetIds.filter(
                      (id) => !unreached.includes(id)
                  ),
              },
              pick,
              patch
          )
        : { ...s, ...patch };
}

const pickSpell = (
    s: SpellFlowState,
    a: Extract<SpellFlowAction, { type: 'PICK' }>
): SpellFlowState => ({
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
    aimed: undefined,
    reaiming: undefined,
    useIngredient: undefined,
    error: undefined,
});

/** A single target without a chain or a destination needs no confirmation. */
function pickTarget(s: SpellFlowState, id: string): SpellFlowState {
    if (s.step !== 'targets') return s;

    const next = toggleTarget(s, id);

    return next.pick?.targetMode === 'single' &&
        !next.pick.chain &&
        !next.pick.destination
        ? confirmTargets(next)
        : next;
}

function confirmTargets(s: SpellFlowState): SpellFlowState {
    if (s.step !== 'targets') return s;

    const template = s.pick?.targetMode === 'template';

    if (template ? !s.aim : s.targetIds.length === 0) return s;

    if (s.pick?.destination && !s.cell) return s;

    const next = { ...s, aimed: s.pick?.reach, reaiming: undefined };

    return s.reaiming && rollsComplete(s)
        ? { ...next, step: 'summary' }
        : afterTargets(next);
}
