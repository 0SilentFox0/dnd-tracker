import { useTranslations } from 'next-intl';

import { HudChipTabs } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import type { usePlayerDraftForm } from '@/lib/hooks/characters';
import { cn } from '@/lib/utils';
import {
    type AbilityMethod,
    POINT_BUY_BUDGET,
    STANDARD_ARRAY,
} from '@/lib/utils/characters/generate';

type DraftForm = ReturnType<typeof usePlayerDraftForm>;

interface AbilityScoresPickerProps {
    form: DraftForm['form'];
    scoreStatus: DraftForm['scoreStatus'];
    reveal: DraftForm['reveal'];
}

const MIN_SCORE = 8;

const MAX_SCORE = 15;

const CELL =
    'hud-roll-field flex items-center justify-between gap-2 rounded-lg border border-hud-rule px-3 py-2';

export function AbilityScoresPicker({
    form,
    scoreStatus,
    reveal,
}: AbilityScoresPickerProps) {
    const t = useTranslations('characters.draft.scores');

    const tg = useTranslations('gameTerms');

    const { values, setScore, method, setMethod } = form;

    const methods: Array<{ key: AbilityMethod; label: string }> = [
        { key: 'standard', label: t('standard') },
        { key: 'pointBuy', label: t('pointBuy', { budget: POINT_BUY_BUDGET }) },
    ];

    const shown = (key: AbilityKey) =>
        reveal.rolling && !reveal.settled.has(key) && key in reveal.display
            ? reveal.display[key]
            : values[key];

    return (
        <div className="flex flex-col gap-3">
            <HudChipTabs
                ariaLabel={t('method')}
                items={methods.map((m) => ({
                    key: m.key,
                    label: m.label,
                    active: method === m.key,
                    onSelect: () => setMethod(m.key),
                }))}
            />

            {method === 'pointBuy' && (
                <p
                    className={cn(
                        'text-sm tabular-nums',
                        scoreStatus.valid ? 'text-hud-muted' : 'text-[#f0b4a6]'
                    )}
                >
                    {t('spent', {
                        spent: scoreStatus.spent ?? 0,
                        budget: POINT_BUY_BUDGET,
                    })}
                </p>
            )}
            {method === 'standard' && !scoreStatus.valid && (
                <p className="text-sm text-[#f0b4a6]">{t('uniqueArray')}</p>
            )}

            <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 sm:grid-cols-3">
                {ABILITY_KEYS.map((key) => {
                    const spinning =
                        reveal.rolling &&
                        !reveal.settled.has(key) &&
                        key in reveal.display;

                    return (
                        <div
                            key={key}
                            data-settled={reveal.settled.has(key)}
                            data-rolling={spinning}
                            className={CELL}
                        >
                            <Label
                                variant="plain"
                                htmlFor={`score-${key}`}
                                className="text-sm"
                            >
                                {tg(`abilities.${key}.label`)}
                            </Label>
                            {spinning ? (
                                <span
                                    aria-hidden
                                    className="hud-roll-display w-10 text-center text-base font-semibold tabular-nums"
                                >
                                    {shown(key)}
                                </span>
                            ) : method === 'standard' ? (
                                <SelectField
                                    id={`score-${key}`}
                                    value={String(values[key])}
                                    onValueChange={(v) =>
                                        setScore(key, Number(v))
                                    }
                                    triggerClassName="w-20 tabular-nums"
                                    options={STANDARD_ARRAY.map((n) => ({
                                        value: String(n),
                                        label: String(n),
                                    }))}
                                />
                            ) : (
                                <div className="flex items-center gap-1">
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="outline"
                                        aria-label={t('lessAria', {
                                            ability: tg(
                                                `abilities.${key}.label`
                                            ),
                                        })}
                                        disabled={values[key] <= MIN_SCORE}
                                        onClick={() =>
                                            setScore(key, values[key] - 1)
                                        }
                                    >
                                        -
                                    </Button>
                                    <output
                                        id={`score-${key}`}
                                        className="w-7 text-center text-base font-semibold tabular-nums"
                                    >
                                        {values[key]}
                                    </output>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="outline"
                                        aria-label={t('moreAria', {
                                            ability: tg(
                                                `abilities.${key}.label`
                                            ),
                                        })}
                                        disabled={values[key] >= MAX_SCORE}
                                        onClick={() =>
                                            setScore(key, values[key] + 1)
                                        }
                                    >
                                        +
                                    </Button>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
