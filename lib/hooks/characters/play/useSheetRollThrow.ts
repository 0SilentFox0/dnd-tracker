'use client';

import {
    type RefObject,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';
import { useTranslations } from 'next-intl';

import { prefersReducedMotion, useNotify } from '@/lib/hooks/common';
import type { DiceThrowSpec } from '@/lib/utils/battle/fx/dice';
import { styleDice } from '@/lib/utils/battle/fx/dice/style';
import {
    type SheetDie,
    sheetRollBody,
    sheetRollDice,
    type SheetRollFlash,
    sheetRollFlash,
} from '@/lib/utils/characters/sheet/roll-dialog';
import { cryptoRandom } from '@/lib/utils/common/dice';
import type { SystemData } from '@/lib/utils/rules/systems/slot';
import type {
    SheetRollBody,
    SheetRollResult,
} from '@/types/characters/sheet-rolls';
import type { DiceStyle } from '@/types/media/dice-style';

const DICE_WAIT_MS = 1200;

const FLASH_MS = 4500;

interface RollRequest {
    subject: SheetRollBody;
}

interface DiceTable {
    stage: RefObject<{ play(spec: DiceThrowSpec): Promise<void> } | null>;
    style: DiceStyle;
}

interface Outcome {
    result: SheetRollResult | null;
    error: string | null;
}

const NO_OUTCOME: Outcome = { result: null, error: null };

/** One throw on the stage at a time; `cancel` drops the one that still rolls */
function useDiceTable({ stage, style }: DiceTable) {
    const [rolling, setRolling] = useState(false);

    const run = useRef(0);

    /** false = cancelled while rolling */
    const play = async (dice: SheetDie[]): Promise<boolean> => {
        if (!dice.length || prefersReducedMotion()) return true;

        const mine = ++run.current;

        setRolling(true);
        await Promise.race([
            stage.current?.play(
                styleDice(
                    {
                        seed: Math.floor(cryptoRandom() * 2 ** 31),
                        groups: [dice],
                    },
                    () => style,
                    ''
                )
            ),
            new Promise((resolve) => setTimeout(resolve, DICE_WAIT_MS)),
        ]);

        if (mine !== run.current) return false;

        setRolling(false);

        return true;
    };

    return {
        rolling,
        play,
        reset: () => setRolling(false),
        cancel: () => {
            run.current++;
        },
    };
}

/** The roll of the sheet dialog: its inputs, the request, the dice, the result */
export function useSheetRollThrow(
    request: RollRequest | null,
    send: (body: SheetRollBody) => Promise<SheetRollResult>,
    table: DiceTable
) {
    const t = useTranslations('rest');

    const [useInspiration, setUseInspiration] = useState(false);

    const [difficulty, setDifficulty] = useState('challenging');

    const [extra, setExtra] = useState<SystemData>({});

    const [result, setResult] = useState<SheetRollResult | null>(null);

    const [error, setError] = useState<string | null>(null);

    const dice = useDiceTable(table);

    const reset = () => {
        dice.reset();
        setResult(null);
        setError(null);
        setUseInspiration(false);
        setDifficulty('challenging');
        setExtra({});
    };

    const throwDice = async (): Promise<Outcome> => {
        if (!request) return NO_OUTCOME;

        setError(null);

        try {
            const r = await send(
                sheetRollBody(request.subject, {
                    difficulty,
                    useInspiration,
                    extra,
                })
            );

            setUseInspiration(false);
            setExtra({});

            if (!(await dice.play(sheetRollDice(r)))) return NO_OUTCOME;

            setResult(r);

            return { result: r, error: null };
        } catch (e) {
            const message =
                e instanceof Error ? e.message : t('errors.rollFailed');

            setError(message);

            return { result: null, error: message };
        }
    };

    return {
        inspiration: { value: useInspiration, set: setUseInspiration },
        difficulty: { value: difficulty, set: setDifficulty },
        extra: { value: extra, set: setExtra },
        result,
        error,
        rolling: dice.rolling,
        throwDice,
        reset,
        cancel: dice.cancel,
    };
}

/** A roll without a choice skips the dialog: it is thrown at once and its total flashes */
export function useInstantSheetRoll<R extends RollRequest>(
    request: R | null,
    instant: boolean,
    {
        throwDice,
        finish,
    }: { throwDice: () => Promise<Outcome>; finish: () => void }
): SheetRollFlash | null {
    const t = useTranslations('rest');

    const notify = useNotify();

    const [flash, setFlash] = useState<SheetRollFlash | null>(null);

    const flashTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

    const latest = useRef<R | null>(null);

    const handled = useRef<R | null>(null);

    const rollInstantly = useEffectEvent(async (req: R) => {
        const { result, error } = await throwDice();

        const next = result && sheetRollFlash(result, t('sheetRoll.autoFail'));

        if (next) {
            clearTimeout(flashTimer.current);
            setFlash(next);
            flashTimer.current = setTimeout(() => setFlash(null), FLASH_MS);
        } else if (error) {
            void notify(error);
        }

        if (latest.current === req) finish();
    });

    useEffect(() => {
        latest.current = request;

        if (request && instant && handled.current !== request) {
            handled.current = request;
            void rollInstantly(request);
        }
    }, [request, instant]);

    useEffect(() => () => clearTimeout(flashTimer.current), []);

    return flash;
}
