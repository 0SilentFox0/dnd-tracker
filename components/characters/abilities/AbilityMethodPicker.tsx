import { useTranslations } from 'next-intl';

import { HudChipTabs } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import type { AbilityMethodModel } from '@/lib/hooks/characters';
import { useEscape } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import {
    type AbilityMethod,
    type AbilityScores,
    POINT_BUY_BUDGET,
    STANDARD_ARRAY,
} from '@/lib/utils/characters/generate';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import { signed } from '@/lib/utils/common/format';

interface RevealView {
    rolling: boolean;
    settled: ReadonlySet<string>;
    display: Partial<Record<string, string | number>>;
    skip?: () => void;
}

interface AbilityMethodPickerProps {
    scores: AbilityScores;
    model: AbilityMethodModel;
    reveal?: RevealView;
    showCells?: boolean;
}

const MIN_SCORE = 8;

const MAX_SCORE = 15;

const IDLE: RevealView = { rolling: false, settled: new Set(), display: {} };

const CELL =
    'hud-roll-field flex items-center justify-between gap-2 rounded-lg border border-hud-rule px-3 py-2';

export function AbilityMethodPicker({
    scores,
    model,
    reveal = IDLE,
    showCells = true,
}: AbilityMethodPickerProps) {
    const t = useTranslations('characters.draft.scores');

    const tg = useTranslations('gameTerms');

    const {
        method,
        setMethod,
        setScore,
        rolls,
        roll,
        rollLocked,
        status: scoreStatus,
    } = model;

    const methods: Array<{ key: AbilityMethod; label: string }> = [
        { key: 'standard', label: t('standard') },
        { key: 'pointBuy', label: t('pointBuy', { budget: POINT_BUY_BUDGET }) },
        { key: 'rolled', label: t('rolled') },
    ];

    useEscape(reveal.rolling && !!reveal.skip, () => reveal.skip?.());

    const rolledOptions = [
        ...new Set(rolls
            ? rolls.map((r) => r.total)
            : ABILITY_KEYS.map((k) => scores[k])),
    ].sort((a, b) => b - a);

    const shown = (key: AbilityKey) =>
        reveal.rolling && !reveal.settled.has(key) && key in reveal.display
            ? reveal.display[key]
            : scores[key];

    return (
        <div data-slot="ability-picker" className="flex flex-col gap-3">
            <HudChipTabs
                ariaLabel={t('method')}
                items={methods.map((m) => ({
                    key: m.key,
                    label: (
                        <>
                            {m.label}
                            <span
                                data-slot="method-hint"
                                data-hint={t(`hint.${m.key}`)}
                            />
                        </>
                    ),
                    active: method === m.key,
                    onSelect: () => setMethod(m.key),
                }))}
            />

            <div data-slot="method-status" className="empty:hidden">
                {method === 'pointBuy' && (
                    <p
                        data-invalid={!scoreStatus.valid || undefined}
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
                    <p data-invalid className="text-sm text-[#f0b4a6]">{t('uniqueArray')}</p>
                )}
                {method === 'rolled' && (
                    <div className="flex flex-wrap items-center gap-3">
                        {!rollLocked && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={roll}
                            >
                                {rolls ? t('rerolled') : t('roll')}
                            </Button>
                        )}
                        {!showCells && (
                            <span className="text-sm text-hud-muted tabular-nums">
                                {rolledOptions.join(' · ')}
                            </span>
                        )}
                    </div>
                )}
            </div>

            {showCells && (
                <div
                    data-slot="ability-grid"
                    className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-2"
                >
                    {ABILITY_KEYS.map((key) => {
                        const spinning =
                            reveal.rolling &&
                            !reveal.settled.has(key) &&
                            key in reveal.display;

                        return (
                            <div
                                key={key}
                                data-slot="ability-card"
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
                                ) : method === 'standard' ||
                                  method === 'rolled' ? (
                                    <SelectField
                                        id={`score-${key}`}
                                        value={String(scores[key])}
                                        onValueChange={(v) =>
                                            setScore(key, Number(v))
                                        }
                                        triggerClassName="w-20 tabular-nums"
                                        options={(method === 'rolled'
                                            ? rolledOptions
                                            : STANDARD_ARRAY
                                        ).map((n) => ({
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
                                            disabled={scores[key] <= MIN_SCORE}
                                            onClick={() =>
                                                setScore(key, scores[key] - 1)
                                            }
                                        >
                                            -
                                        </Button>
                                        <output
                                            id={`score-${key}`}
                                            className="w-7 text-center text-base font-semibold tabular-nums"
                                        >
                                            {scores[key]}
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
                                            disabled={scores[key] >= MAX_SCORE}
                                            onClick={() =>
                                                setScore(key, scores[key] + 1)
                                            }
                                        >
                                            +
                                        </Button>
                                    </div>
                                )}
                                <span
                                    data-slot="ability-mod"
                                    className="text-xs text-hud-muted tabular-nums"
                                >
                                    {spinning
                                        ? ''
                                        : signed(
                                              getAbilityModifier(scores[key])
                                          )}
                                </span>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
