import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { DamageDice, DiceGrid } from '@/components/battle/hud/DiceInput';
import { Button } from '@/components/ui/button';
import type { RollableCheck, RolledDice } from '@/lib/hooks/battle';

// not `Extract<..., { strike }>`: the 'auto' string has a `strike` method
type Entered = Exclude<RolledDice, string | number[]>['strike'];

/** Attack die (two with advantage or disadvantage) and damage of a strike back; no `dice` = auto-roll only */
export function StrikeRoll({
    target,
    dice,
    disabled,
    onRoll,
}: NonNullable<RollableCheck['strike']> & {
    disabled: boolean;
    onRoll: (rolled: Entered) => void;
}) {
    const t = useTranslations('battle.checkRoll');

    const [first, setFirst] = useState<number>();

    const [second, setSecond] = useState<number>();

    const [damage, setDamage] = useState<(number | undefined)[]>([]);

    const ready =
        !!dice &&
        first !== undefined &&
        (!dice.second || second !== undefined) &&
        dice.damage.every((_, i) => damage[i] !== undefined);

    const submit = () =>
        onRoll({
            manualRoll: first as number,
            ...(second !== undefined && {
                roll: { advantage: second, disadvantage: second },
            }),
            ...(damage.length > 0 && { damageRolls: damage as number[] }),
        });

    return (
        <>
            <p className="text-center text-lg">
                {t('strikeAt', { name: target })}
            </p>
            {dice && (
                <>
                    <p className="text-sm">
                        {t('strikeDie', { sides: dice.die })}
                    </p>
                    <DiceGrid
                        sides={dice.die}
                        value={first}
                        disabled={disabled}
                        onPick={setFirst}
                    />
                    {dice.second && (
                        <>
                            <p className="text-sm">{t('strikeSecond')}</p>
                            <DiceGrid
                                sides={dice.die}
                                value={second}
                                disabled={disabled}
                                onPick={setSecond}
                            />
                        </>
                    )}
                    {dice.damage.length > 0 && (
                        <>
                            <p className="text-sm">{t('strikeDamage')}</p>
                            <DamageDice
                                slots={dice.damage}
                                values={damage}
                                onChange={(i, v) =>
                                    setDamage((prev) => {
                                        const next = [...prev];

                                        next[i] = v;

                                        return next;
                                    })
                                }
                            />
                        </>
                    )}
                    <Button
                        className="w-full"
                        disabled={disabled || !ready}
                        onClick={submit}
                    >
                        {t('submit')}
                    </Button>
                </>
            )}
        </>
    );
}
