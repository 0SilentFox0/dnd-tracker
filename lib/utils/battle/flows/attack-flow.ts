import type {
    AttackFlowAction,
    AttackFlowState,
    Strike,
} from './attack-flow-types';
import { isHit, nextHit, prevHit } from './attack-strikes';

export * from './attack-flow-types';
export { attackPayload } from './attack-payload';
export {
    effectiveD20,
    forcedModeOf,
    lockedRollSource,
    strikeMode,
} from './attack-strikes';

type ActionOf<T extends AttackFlowAction['type']> = Extract<
    AttackFlowAction,
    { type: T }
>;

export const initialAttackFlow: AttackFlowState = {
    step: 'closed',
    weaponCount: 0,
    maxTargets: 1,
    diceSlots: [],
    targetIds: [],
    mode: 'normal',
    strikes: [],
    index: 0,
    results: [],
};

const withSingleSystemInput = (s: AttackFlowState): AttackFlowState => {
    if (s.targetIds.length <= 1) return s;

    const { system: _s, ...rest } = s;

    return rest;
};

export function attackFlow(
    s: AttackFlowState,
    a: AttackFlowAction
): AttackFlowState {
    switch (a.type) {
        case 'OPEN':
            return openFlow(a);
        case 'SELECT_WEAPON':
            return {
                ...s,
                step: 'target',
                attackId: a.attackId,
                maxTargets: a.maxTargets,
                diceSlots: a.diceSlots,
                targetIds: s.targetIds.slice(0, a.maxTargets),
            };
        case 'CHANGE_WEAPON':
            return s.weaponCount > 1 && s.step === 'roll'
                ? {
                      ...s,
                      step: 'weapon',
                      strikes: [],
                      index: 0,
                      error: undefined,
                      picked: false,
                  }
                : s;
        case 'TOGGLE_TARGET':
            return toggleTarget(s, a.id);
        case 'SET_TARGETS':
            return withSingleSystemInput({
                ...s,
                targetIds: a.ids.slice(0, s.maxTargets),
            });
        case 'SET_SYSTEM_INPUT': {
            const { system: _old, ...rest } = s;

            return a.value ? { ...rest, system: a.value } : rest;
        }
        case 'CONFIRM_TARGETS':
            return confirmTargets(s, a);
        case 'SET_MODE':
            return s.step === 'roll' && s.strikes[s.index]?.forced
                ? s
                : { ...s, mode: a.mode };
        case 'SET_INSPIRATION':
            return setInspiration(s, a);
        case 'SET_CUNNING_STRIKE':
            return {
                ...s,
                cunningStrike: a.effects.length > 0 ? a.effects : undefined,
            };
        case 'ROLL':
            return rollStrike(s, a);
        case 'QUICK_ROLL':
            return quickRoll(s, a);
        case 'DAMAGE':
            return setDamage(s, a.values);
        case 'BACK':
            return stepBack(s);
        case 'SUBMIT':
            return s.step === 'summary'
                ? { ...s, step: 'submitting', error: undefined }
                : s;
        case 'WAIT_CRIT':
            return s.step === 'submitting' ? { ...s, waitingCrit: true } : s;
        // an answer may land after the wizard was closed or opened anew
        case 'SUCCESS':
            return s.step === 'submitting'
                ? {
                      ...s,
                      quick: undefined,
                      step: 'result',
                      results: a.results,
                      error: undefined,
                      waitingCrit: false,
                  }
                : s;
        case 'FAIL':
            return s.step === 'submitting' ? failSubmit(s, a) : s;
        case 'CLOSE':
            return initialAttackFlow;
    }
}

const openFlow = (a: ActionOf<'OPEN'>): AttackFlowState => ({
    ...initialAttackFlow,
    step: a.weaponCount > 1 ? 'weapon' : 'target',
    weaponCount: a.weaponCount,
    attackId: a.attackId,
    maxTargets: a.maxTargets,
    diceSlots: a.diceSlots,
    targetIds: (a.targetIds ?? []).slice(0, a.maxTargets),
    ...(a.picked && { picked: true }),
    ...(a.offHand && { offHand: true }),
});

function toggleTarget(s: AttackFlowState, id: string): AttackFlowState {
    if (s.maxTargets <= 1) return { ...s, targetIds: [id] };

    if (s.targetIds.includes(id))
        return withSingleSystemInput({
            ...s,
            targetIds: s.targetIds.filter((x) => x !== id),
        });

    return s.targetIds.length >= s.maxTargets
        ? s
        : withSingleSystemInput({ ...s, targetIds: [...s.targetIds, id] });
}

function confirmTargets(
    s: AttackFlowState,
    { forced }: ActionOf<'CONFIRM_TARGETS'>
): AttackFlowState {
    if (s.targetIds.length === 0) return s;

    return {
        ...s,
        step: 'roll',
        index: 0,
        error: undefined,
        inspiration: undefined,
        strikes: s.targetIds.map((targetId) => ({
            targetId,
            damage: [],
            ...(forced?.[targetId] && { forced: forced[targetId] }),
        })),
    };
}

function setInspiration(
    s: AttackFlowState,
    a: ActionOf<'SET_INSPIRATION'>
): AttackFlowState {
    if (s.step !== 'roll' || s.index !== 0 || s.strikes[0]?.d20 !== undefined)
        return s;

    const strikes = s.strikes.map((st, i) => {
        if (i !== 0) return st;

        const { forced: _old, ...rest } = st;

        return a.forced ? { ...rest, forced: a.forced } : rest;
    });

    return { ...s, strikes, inspiration: a.value || undefined };
}

function rollStrike(s: AttackFlowState, a: ActionOf<'ROLL'>): AttackFlowState {
    const strikes = s.strikes.map((st, i) =>
        i === s.index
            ? {
                  ...st,
                  d20: a.d20,
                  second: a.second,
                  outcome: a.outcome,
                  damage: a.damage ?? [],
              }
            : st
    );

    if (s.index + 1 < strikes.length)
        return {
            ...s,
            strikes,
            index: s.index + 1,
            ...(a.judge && { judge: a.judge }),
        };

    if (a.judge)
        return {
            ...s,
            strikes,
            step: 'submitting',
            judge: a.judge,
            error: undefined,
        };

    const first = nextHit(strikes, 0);

    return first === -1
        ? { ...s, strikes, step: 'submitting', error: undefined }
        : { ...s, strikes, step: 'damage', index: first };
}

function quickRoll(
    s: AttackFlowState,
    a: ActionOf<'QUICK_ROLL'>
): AttackFlowState {
    if (s.step !== 'roll' || s.strikes.length !== 1) return s;

    const [st] = s.strikes;

    const strike: Strike = {
        ...st,
        d20: a.d20,
        second: a.second,
        outcome: a.outcome,
        damage: isHit({ ...st, outcome: a.outcome }) ? a.damage : [],
    };

    return {
        ...s,
        strikes: [strike],
        index: 0,
        step: 'submitting',
        quick: true,
        error: undefined,
        ...(a.judge && { judge: a.judge }),
    };
}

function setDamage(s: AttackFlowState, values: number[]): AttackFlowState {
    const strikes = s.strikes.map((st, i) =>
        i === s.index ? { ...st, damage: values } : st
    );

    const next = nextHit(strikes, s.index + 1);

    return next === -1
        ? { ...s, strikes, step: 'summary' }
        : { ...s, strikes, index: next };
}

function stepBack(s: AttackFlowState): AttackFlowState {
    if (s.step === 'summary')
        return {
            ...s,
            step: 'damage',
            index: prevHit(s.strikes, s.strikes.length),
            error: undefined,
        };

    if (s.step === 'damage') {
        const prev = prevHit(s.strikes, s.index);

        return prev === -1
            ? { ...s, step: 'roll', index: s.strikes.length - 1 }
            : { ...s, index: prev };
    }

    if (s.step === 'roll')
        return s.index > 0
            ? { ...s, index: s.index - 1 }
            : { ...s, step: 'target', picked: false };

    if (s.step === 'target' && s.weaponCount > 1)
        return { ...s, step: 'weapon' };

    return s;
}

function failSubmit(
    s: AttackFlowState,
    { error }: ActionOf<'FAIL'>
): AttackFlowState {
    const toSummary = !s.quick && s.strikes.some(isHit) && s.judge !== 'server';

    return {
        ...s,
        waitingCrit: false,
        step: toSummary ? 'summary' : 'roll',
        index: toSummary ? s.index : s.strikes.length - 1,
        error,
    };
}
