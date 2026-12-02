'use client';

import { useTranslations } from 'next-intl';

import { RollResultView } from '@/components/character-profile/combat/RollResultView';
import type { RollDialogBodyProps } from '@/components/systems/types';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useSheetFortune } from '@/systems/wfrp/hooks';
import {
    DIFFICULTY_KEYS,
    type DifficultyKey,
} from '@/systems/wfrp/rules/percentile/difficulty';
import type { SheetPercentileRollResult } from '@/systems/wfrp/rules/sheet-test/types';
import { FortunePicker } from '@/systems/wfrp/ui/battle/FortunePicker';

export function RollDialogBody({
    result,
    difficulty,
    setDifficulty,
    extra,
    setExtra,
}: RollDialogBodyProps) {
    const t = useTranslations('rest.sheetRoll');

    const tg = useTranslations('gameTerms');

    const fortune = useSheetFortune({ extra, setExtra });

    const shown =
        result?.kind === 'system'
            ? (result.data as unknown as SheetPercentileRollResult)
            : null;

    return (
        <>
            <div className="space-y-1">
                <Label htmlFor="sheet-roll-difficulty">{t('difficulty')}</Label>
                <SelectField
                    id="sheet-roll-difficulty"
                    value={difficulty}
                    onValueChange={(v) => setDifficulty(v)}
                    options={DIFFICULTY_KEYS.map((key) => ({
                        value: key,
                        label: tg(`difficulty.${key}`),
                    }))}
                    triggerClassName="w-full"
                />
            </div>
            {fortune && !result && <FortunePicker {...fortune} />}
            {shown && (
                <RollResultView
                    total={shown.roll}
                    detail={
                        <>
                            {t('target', { target: shown.target })}
                            {shown.reversed && (
                                <span title={t('reversed')}> ↔</span>
                            )}
                            {shown.auto && (
                                <span> · {t(`auto.${shown.auto}`)}</span>
                            )}
                        </>
                    }
                >
                    <div className="mt-1 text-sm">
                        {tg(`testOutcome.${shown.outcome}`)} ·{' '}
                        {t('sl', { sl: shown.sl })}
                    </div>
                    <div className="text-xs text-hud-muted">
                        {tg(`difficulty.${shown.difficulty as DifficultyKey}`)}
                    </div>
                    {shown.fortune && (
                        <div className="text-xs text-hud-muted">
                            {t(
                                shown.fortune.kind === 'notFail'
                                    ? 'fortune.usedNotFail'
                                    : 'fortune.used'
                            )}
                        </div>
                    )}
                </RollResultView>
            )}
        </>
    );
}
