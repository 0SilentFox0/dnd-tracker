'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';

import '@/components/fx/fx.css';
import { FormAlert } from '@/components/common/states';
import { DiceStage, type DiceStageHandle } from '@/components/dice/DiceStage';
import { type SheetRollRequest, systemUiOf } from '@/components/systems';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useDiceStyle } from '@/lib/hooks/account';
import { useSheetRoll } from '@/lib/hooks/characters';
import { prefersReducedMotion, useNotify } from '@/lib/hooks/common';
import { useCampaignSystem } from '@/lib/hooks/systems';
import { cn } from '@/lib/utils';
import { styleDice } from '@/lib/utils/battle/fx/dice';
import { cryptoRandom } from '@/lib/utils/common/dice';
import { signed } from '@/lib/utils/common/format';
import type { SystemData } from '@/lib/utils/rules/systems/slot';
import type { DieSides } from '@/types/battle-actions';
import type { SheetRollBody, SheetRollResult } from '@/types/characters';

export type { SheetRollRequest };

const DICE_WAIT_MS = 1200;

const FLASH_MS = 4500;

interface Flash {
    label: string;
    total: string;
    detail: string;
    tone?: 'crit' | 'fumble';
}

const DIE_SIDES: number[] = [4, 6, 8, 10, 12, 20];

function rollBody(
    subject: SheetRollBody,
    difficulty: string,
    useInspiration: boolean,
    extra: SystemData
): SheetRollBody {
    if (subject.kind === 'test')
        return {
            ...subject,
            difficulty,
            ...(Object.keys(extra).length > 0 && { extra }),
        };

    if (subject.kind === 'damage')
        return { ...subject, ...(extra.critical === true && { crit: true }) };

    return { ...subject, ...(useInspiration && { useInspiration: true }) };
}

function flashOf(r: SheetRollResult, autoFail: string): Flash | null {
    if (r.kind === 'check') {
        const tone =
            r.autoFail || r.roll !== 20 ? undefined : ('crit' as const);

        return {
            label: r.label,
            total: r.autoFail ? '✕' : String(r.total),
            detail: r.autoFail
                ? autoFail
                : `${r.rolls.join(' / ')} ${signed(r.mod + r.bonus)}`,
            tone: tone ?? (!r.autoFail && r.roll === 1 ? 'fumble' : undefined),
        };
    }

    if (r.kind === 'damage')
        return {
            label: r.label,
            total: String(r.total),
            detail: `${r.dice.map((d) => d.value).join(' + ')} ${signed(r.flat)}`,
            tone: r.crit ? 'crit' : undefined,
        };

    return null;
}

export function SheetRollDialog({
    request,
    onClose,
}: {
    request: SheetRollRequest | null;
    onClose: () => void;
}) {
    const t = useTranslations('rest');

    const { campaignId, characterId, sheet } = useProfile();

    const roll = useSheetRoll(campaignId, characterId);

    const { system } = useCampaignSystem(campaignId, sheet.system);

    const Ui = systemUiOf(system.key, system.modules);

    const stage = useRef<DiceStageHandle>(null);

    const { style: diceStyle } = useDiceStyle();

    useEffect(() => stage.current?.preload([diceStyle]), [diceStyle]);

    const [useInspiration, setUseInspiration] = useState(false);

    const [difficulty, setDifficulty] = useState('challenging');

    const [extra, setExtra] = useState<SystemData>({});

    const [result, setResult] = useState<SheetRollResult | null>(null);

    const [error, setError] = useState<string | null>(null);

    const [rolling, setRolling] = useState(false);

    const run = useRef(0);

    const flashTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

    const latest = useRef<SheetRollRequest | null>(null);

    const handled = useRef<SheetRollRequest | null>(null);

    const [flash, setFlash] = useState<Flash | null>(null);

    const notify = useNotify();

    const hasRerollToken = !!(Ui.rerollToken && sheet.rest?.inspiration);

    const instant =
        !!request &&
        request.subject.kind !== 'test' &&
        (request.subject.kind === 'damage' || !hasRerollToken);

    const reset = () => {
        setRolling(false);
        setResult(null);
        setError(null);
        setUseInspiration(false);
        setDifficulty('challenging');
        setExtra({});
    };

    const close = () => {
        run.current++;
        reset();
        onClose();
    };

    const throwDice = async (): Promise<{
        result: SheetRollResult | null;
        error: string | null;
    }> => {
        if (!request) return { result: null, error: null };

        setError(null);

        try {
            const r = await roll.mutateAsync(
                rollBody(request.subject, difficulty, useInspiration, extra)
            );

            setUseInspiration(false);
            setExtra({});

            const groups =
                r.kind === 'check'
                    ? [r.rolls.map((value) => ({ sides: 20 as const, value }))]
                    : r.kind === 'damage'
                      ? [
                            r.dice.filter(
                                (d): d is { sides: DieSides; value: number } =>
                                    DIE_SIDES.includes(d.sides as DieSides)
                            ),
                        ]
                      : null;

            if (groups?.[0].length && !prefersReducedMotion()) {
                const mine = ++run.current;

                setRolling(true);
                await Promise.race([
                    stage.current?.play(
                        styleDice(
                            {
                                seed: Math.floor(cryptoRandom() * 2 ** 31),
                                groups,
                            },
                            () => diceStyle,
                            ''
                        )
                    ),
                    new Promise((resolve) => setTimeout(resolve, DICE_WAIT_MS)),
                ]);

                if (mine !== run.current) return { result: null, error: null };

                setRolling(false);
            }

            setResult(r);

            return { result: r, error: null };
        } catch (e) {
            const message =
                e instanceof Error ? e.message : t('errors.rollFailed');

            setError(message);

            return { result: null, error: message };
        }
    };

    const rollInstantly = useEffectEvent(async (req: SheetRollRequest) => {
        const { result: r, error: message } = await throwDice();

        const next = r && flashOf(r, t('sheetRoll.autoFail'));

        if (next) {
            clearTimeout(flashTimer.current);
            setFlash(next);
            flashTimer.current = setTimeout(() => setFlash(null), FLASH_MS);
        } else if (message) {
            void notify(message);
        }

        if (latest.current === req) {
            reset();
            onClose();
        }
    });

    useEffect(() => {
        latest.current = request;

        if (request && instant && handled.current !== request) {
            handled.current = request;
            void rollInstantly(request);
        }
    }, [request, instant]);

    useEffect(() => () => clearTimeout(flashTimer.current), []);

    return (
        <>
            <DiceStage ref={stage} overlay />
            {flash &&
                createPortal(
                    <div
                        role="status"
                        className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center px-4 pb-[22vh]"
                    >
                        <div className="ds-panel motion-rise flex items-center gap-4 rounded-xl px-6 py-4 shadow-lg">
                            <b
                                className={cn(
                                    'hud-num text-5xl leading-none tabular-nums',
                                    flash.tone === 'crit' &&
                                        'text-hud-accent-fg',
                                    flash.tone === 'fumble' &&
                                        'text-hud-danger',
                                    !flash.tone && 'text-hud-ink'
                                )}
                            >
                                {flash.total}
                            </b>
                            <div className="grid">
                                <span className="text-base font-bold text-hud-ink">
                                    {flash.label}
                                </span>
                                <span className="text-sm text-hud-muted tabular-nums">
                                    {flash.detail}
                                </span>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
            <ResponsiveDialog
                hud
                open={!!request && !instant}
                onOpenChange={(o) => !o && close()}
                title={request?.label ?? ''}
                footer={
                    <Button
                        type="button"
                        disabled={roll.isPending || rolling}
                        onClick={() => void throwDice()}
                    >
                        {t('sheetRoll.roll')}
                    </Button>
                }
            >
                {Ui.rerollToken &&
                    hasRerollToken &&
                    !result &&
                    request?.subject.kind !== 'test' &&
                    request?.subject.kind !== 'damage' && (
                        <Ui.rerollToken.SheetOption
                            checked={useInspiration}
                            onChange={setUseInspiration}
                        />
                    )}
                {request && (
                    <Ui.RollDialogBody
                        request={request}
                        result={result}
                        difficulty={difficulty}
                        setDifficulty={setDifficulty}
                        extra={extra}
                        setExtra={setExtra}
                    />
                )}
                {error && <FormAlert>{error}</FormAlert>}
            </ResponsiveDialog>
        </>
    );
}
