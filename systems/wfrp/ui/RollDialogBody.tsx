'use client';

import { useTranslations } from 'next-intl';

import { RollResultView } from '@/components/character-profile/combat/RollResultView';
import type { RollDialogBodyProps } from '@/components/systems/types';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/use-translator';
import {
    useSheetFortune,
    useSheetSessionPowers,
    useSheetSituations,
} from '@/systems/wfrp/hooks';
import {
    DIFFICULTY_KEYS,
    type DifficultyKey,
} from '@/systems/wfrp/rules/percentile/difficulty';
import type { SheetPercentileRollResult } from '@/systems/wfrp/rules/sheet-test/types';
import { FortunePicker } from '@/systems/wfrp/ui/battle/FortunePicker';
import { SessionPowerPicker } from '@/systems/wfrp/ui/sheet-roll/SessionPowerPicker';
import { SituationPicker } from '@/systems/wfrp/ui/sheet-roll/SituationPicker';

export function RollDialogBody({
    request,
    result,
    difficulty,
    setDifficulty,
    extra,
    setExtra,
}: RollDialogBodyProps) {
    const t = useTranslations('rest.sheetRoll');

    const tg = useTranslations('gameTerms');

    const tw = useTranslator('abilityRegistry');

    const tr = useTranslations('wfrpAdvancement.sheetRoll');

    const fortune = useSheetFortune({ extra, setExtra });

    const situations = useSheetSituations({ request, extra, setExtra });

    const powers = useSheetSessionPowers({ request, extra, setExtra });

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
            {situations && !result && <SituationPicker {...situations} />}
            {powers && !result && <SessionPowerPicker {...powers} />}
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
                    {shown.unitsUsed && (
                        <div className="text-xs text-hud-muted">
                            {tr('unitsUsed')}
                        </div>
                    )}
                    {shown.situations && (
                        <div className="text-xs text-hud-muted">
                            {tr('situations.used', {
                                list: shown.situations
                                    .map((s) => tw(`summary.effects.wfrpSituations.${s}`))
                                    .join(', '),
                            })}
                        </div>
                    )}
                    {shown.power && (
                        <div className="text-xs text-hud-muted">
                            {tr('powers.used', {
                                power: tr(`powers.kind.${shown.power}`),
                            })}
                        </div>
                    )}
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
