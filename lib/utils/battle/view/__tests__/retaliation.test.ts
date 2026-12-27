import { describe, expect, it } from 'vitest';

import { actionTypeVocab } from '@/lib/utils/battle/action-types';
import { counterOutcome } from '@/lib/utils/battle/view';
import { COUNTER_RESULT_FALLBACK_KEY } from '@/lib/utils/battle/view/results/counter-outcome';
import type { BattleAction } from '@/types/battle/actions';

const ret = (actionIndex: number, change: number) =>
    ({
        actionIndex,
        actionType: 'retaliation',
        actorName: 'Гоблін',
        targets: [{ participantId: 'me', participantName: 'Фрейда' }],
        hpChanges: change
            ? [
                  {
                      participantId: 'me',
                      participantName: 'Фрейда',
                      oldHp: 20,
                      newHp: 20 - change,
                      change,
                  },
              ]
            : [],
    }) as unknown as BattleAction;

describe('counterOutcome', () => {
    it('нова подія відсічі → імʼя і шкода по атакувальнику; стара або відсутня — нічого', () => {
        expect(counterOutcome([ret(4, 3), ret(9, 4)], new Set([4]))).toEqual({
            name: 'Гоблін',
            damage: 4,
            resultKey: 'battleLog.offTurn.counterResult',
        });
        expect(counterOutcome([ret(9, 0)], new Set())).toEqual({
            name: 'Гоблін',
            damage: 0,
            resultKey: 'battleLog.offTurn.counterResult',
        });
        expect(counterOutcome([ret(4, 3)], new Set([4]))).toBeUndefined();
    });

    it('counter without label.result falls back to the core key and opportunity uses it', () => {
        const e = ret(1, 2);

        expect(
            counterOutcome([{ ...e, actionType: 'opportunity' }], new Set())
        ).toMatchObject({
            resultKey: COUNTER_RESULT_FALLBACK_KEY,
        });
        expect(
            actionTypeVocab().find((v) => v.id === 'opportunity')?.label?.result
        ).toBe(COUNTER_RESULT_FALLBACK_KEY);
    });
});
