import {
    type AttackFlowAction,
    type AttackMode,
    type RollOutcome,
} from '@/lib/utils/battle/flows';
import { cryptoRandom, rollDie } from '@/lib/utils/common/dice';

export const rollDamage = (slots: number[]) =>
    slots.map((sides) => rollDie(sides, cryptoRandom));

export function rollD20s(dice: number, mode: AttackMode) {
    const d20 = rollDie(dice, cryptoRandom);

    const second = mode === 'normal' ? undefined : rollDie(dice, cryptoRandom);

    return { d20, second };
}

export function strikeRollAction(
    judge: {
        serverJudged: boolean;
        diceSlots: number[];
        outcomeOf(d20: number, second?: number): RollOutcome;
    },
    d20?: number,
    second?: number
): AttackFlowAction {
    return judge.serverJudged
        ? {
              type: 'ROLL',
              d20,
              outcome: 'hit',
              judge: 'server',
              damage: rollDamage(judge.diceSlots),
              ...(second !== undefined && { second }),
          }
        : {
              type: 'ROLL',
              d20,
              second,
              outcome: judge.outcomeOf(d20 ?? 0, second),
          };
}
