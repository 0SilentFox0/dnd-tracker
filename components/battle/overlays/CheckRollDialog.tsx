'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';

import { CheckWaitingBanner } from './CheckWaitingBanner';
import { StrikeRoll } from './StrikeRoll';

import {
    AiRollButton,
    DamageDice,
    DiceGrid,
} from '@/components/battle/hud/DiceInput';
import { useHudSlotTargets } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { useSceneSlot } from '@/components/battle/scene/layout/SceneSlots';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import {
    type RollableCheck,
    useCheckRoll,
    useHudAllHidden,
} from '@/lib/hooks/battle';
import { DESKTOP_QUERY, useMediaQuery } from '@/lib/hooks/common';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';
import { diceSlots } from '@/lib/utils/common/dice';
import { signed } from '@/lib/utils/common/format/format';
import type { PendingCheck } from '@/types/battle/checks';

type View = ReturnType<typeof useCheckRoll>;

/** Also owns the banner: folding the window and unfolding it share one state */
export function CheckRollDialog() {
    const view = useCheckRoll();

    const slot = useSceneSlot('dock');

    // H hides today's desktop dock while the battle still waits for the roll; the grid has its own host
    const inGrid = !!useHudSlotTargets();

    const hudHidden = useHudAllHidden();

    const wide = useMediaQuery(DESKTOP_QUERY);

    const loose = hudHidden && wide && !inGrid;

    // id of the check the viewer folded away or, for a player's roll, asked to see
    const [toggled, setToggled] = useState<string | null>(null);

    const first = view.mine[0];

    const open =
        !!first &&
        (first.own ? toggled !== first.check.id : toggled === first.check.id);

    const flip = () => {
        const id = first?.check.id ?? null;

        setToggled((was) => (was === id ? null : id));
    };

    const expand = first && !open ? flip : undefined;

    // in the dock's flow, so it covers no control; the markers lift toasts and pad the phone list
    const bar = (view.waitingFor.length > 0 || expand) && (
        <div
            data-float-bar="dock"
            data-check-bar
            className={cn(
                'pointer-events-auto order-first flex max-w-full flex-col items-end gap-2',
                // above the button that brings the HUD back
                loose && 'absolute right-3 bottom-16 z-30'
            )}
        >
            <CheckWaitingBanner names={view.waitingFor} onExpand={expand} />
        </div>
    );

    return (
        <>
            {slot && bar && !loose ? createPortal(bar, slot) : bar}
            {open && (
                <RollWindow
                    key={first.check.id}
                    entry={first}
                    view={view}
                    onCollapse={flip}
                />
            )}
        </>
    );
}

function RollWindow({
    entry,
    view,
    onCollapse,
}: {
    entry: RollableCheck;
    view: View;
    onCollapse: () => void;
}) {
    const t = useTranslations('battle.checkRoll');

    const { check, roller, abilityName, strike, scale, passes } = entry;

    const text = useText();

    const { actions, pending, mine } = view;

    const own = mine.filter((m) => m.own).length;

    return (
        <ResponsiveDialog
            open
            onOpenChange={() => onCollapse()}
            dismissible={false}
            hud
            title={
                scale
                    ? t('scaleTitle', { scale: text(scale.name) })
                    : t('title', { name: text(abilityName) })
            }
            description={t('roller', { name: roller.basicInfo.name })}
            footer={
                <>
                    <Button variant="ghost" onClick={onCollapse}>
                        {t('collapse')}
                    </Button>
                    {own > 1 && (
                        <Button
                            variant="outline"
                            disabled={pending}
                            onClick={actions.autoAll}
                        >
                            {t('autoAll')}
                        </Button>
                    )}
                </>
            }
        >
            <div className="space-y-3 py-2">
                {check.kind === 'strike' ? (
                    strike && (
                        <StrikeRoll
                            {...strike}
                            disabled={pending}
                            onRoll={(rolled) =>
                                actions.submit(check.id, { strike: rolled })
                            }
                        />
                    )
                ) : (
                    <CheckDice
                        check={check}
                        passes={passes}
                        formula={scale?.formula
                            ?.map((part) =>
                                typeof part === 'string'
                                    ? part
                                    : part.chance
                                      ? t('chanceOf', { name: text(part.name) })
                                      : text(part.name)
                            )
                            .join('')}
                        disabled={pending}
                        onRoll={(dice) => actions.submit(check.id, dice)}
                    />
                )}
                <AiRollButton
                    label={t('auto')}
                    disabled={pending}
                    onClick={() => actions.auto(check.id)}
                />
                {mine.length > 1 && (
                    <p className="text-center text-sm text-[var(--hud-muted)]">
                        {t('more', { count: mine.length - 1 })}
                    </p>
                )}
            </div>
        </ResponsiveDialog>
    );
}

/** Whether this face of a single die passes the check */
const faceWins = (check: PendingCheck, face: number) =>
    face + check.bonus >= check.atLeast;

function CheckDice({
    check,
    passes,
    formula,
    disabled,
    onRoll,
}: {
    check: PendingCheck;
    passes?: (face: number) => boolean;
    formula?: string;
    disabled: boolean;
    onRoll: (dice: number[]) => void;
}) {
    const t = useTranslations('battle.checkRoll');

    const slots = diceSlots(check.dice);

    const [values, setValues] = useState<(number | undefined)[]>([]);

    const single = slots.length === 1 && slots[0] <= 20;

    const filled = slots.every((_, i) => values[i] !== undefined);

    const winning = check.veiled
        ? []
        : Array.from({ length: slots[0] ?? 0 }, (_, i) => i + 1).filter((n) =>
              passes ? passes(n) : faceWins(check, n)
          );

    return (
        <>
            {!check.veiled && (
                <p className="text-center text-lg">
                    {t('need', { target: check.atLeast })}
                    {check.bonus !== 0 && (
                        <span className="ml-2 text-[var(--hud-muted)]">
                            {t('bonus', { bonus: signed(check.bonus) })}
                        </span>
                    )}
                </p>
            )}
            {formula && (
                <p className="text-center text-sm text-[var(--hud-muted)]">
                    {t('scaleFormula', { formula })}
                </p>
            )}
            {single && winning.length > 0 && (
                <p className="text-center text-sm text-[var(--hud-muted)]">
                    {t('lucky', { faces: winning.join(', ') })}
                </p>
            )}
            {single ? (
                <DiceGrid
                    sides={slots[0]}
                    disabled={disabled}
                    highlight={{ rolls: winning, tone: 'gold' }}
                    onPick={(n) => onRoll([n])}
                />
            ) : (
                <>
                    <DamageDice
                        slots={slots}
                        values={values}
                        onChange={(i, v) =>
                            setValues((prev) => {
                                const next = [...prev];

                                next[i] = v;

                                return next;
                            })
                        }
                    />
                    <Button
                        className="w-full"
                        disabled={disabled || !filled}
                        onClick={() => onRoll(values as number[])}
                    >
                        {t('submit')}
                    </Button>
                </>
            )}
        </>
    );
}
