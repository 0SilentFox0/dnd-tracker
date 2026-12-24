'use client';

import { useEffect, useRef } from 'react';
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
import {
    useInstantSheetRoll,
    useSheetRoll,
    useSheetRollThrow,
} from '@/lib/hooks/characters';
import { useCampaignSystem } from '@/lib/hooks/systems';
import { cn } from '@/lib/utils';
import type { SheetRollFlash } from '@/lib/utils/characters/sheet/roll-dialog';

export type { SheetRollRequest };

function RollFlash({
    flash: { label, total, detail, tone },
}: {
    flash: SheetRollFlash;
}) {
    return createPortal(
        <div
            role="status"
            className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center px-4 pb-[22vh]"
        >
            <div className="ds-panel motion-rise flex items-center gap-4 rounded-xl px-6 py-4 shadow-lg">
                <b
                    className={cn(
                        'hud-num text-5xl leading-none tabular-nums',
                        tone === 'crit' && 'text-hud-accent-fg',
                        tone === 'fumble' && 'text-hud-danger',
                        !tone && 'text-hud-ink'
                    )}
                >
                    {total}
                </b>
                <div className="grid">
                    <span className="text-base font-bold text-hud-ink">
                        {label}
                    </span>
                    <span className="text-sm text-hud-muted tabular-nums">
                        {detail}
                    </span>
                </div>
            </div>
        </div>,
        document.body
    );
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

    const hasRerollToken = !!(Ui.rerollToken && sheet.rest?.inspiration);

    const instant =
        !!request &&
        request.subject.kind !== 'test' &&
        (request.subject.kind === 'damage' || !hasRerollToken);

    const thrown = useSheetRollThrow(request, roll.mutateAsync, {
        stage,
        style: diceStyle,
    });

    const { result, error } = thrown;

    const finish = () => {
        thrown.reset();
        onClose();
    };

    const flash = useInstantSheetRoll(request, instant, {
        throwDice: thrown.throwDice,
        finish,
    });

    const close = () => {
        thrown.cancel();
        finish();
    };

    return (
        <>
            <DiceStage ref={stage} overlay />
            {flash && <RollFlash flash={flash} />}
            <ResponsiveDialog
                hud
                open={!!request && !instant}
                onOpenChange={(o) => !o && close()}
                title={request?.label ?? ''}
                footer={
                    <Button
                        type="button"
                        disabled={roll.isPending || thrown.rolling}
                        onClick={() => void thrown.throwDice()}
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
                            checked={thrown.inspiration.value}
                            onChange={thrown.inspiration.set}
                        />
                    )}
                {request && (
                    <Ui.RollDialogBody
                        request={request}
                        result={result}
                        difficulty={thrown.difficulty.value}
                        setDifficulty={thrown.difficulty.set}
                        extra={thrown.extra.value}
                        setExtra={thrown.extra.set}
                    />
                )}
                {error && <FormAlert>{error}</FormAlert>}
            </ResponsiveDialog>
        </>
    );
}
