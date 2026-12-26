import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import type { AbilityKey } from '@/lib/constants/abilities';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import { signed } from '@/lib/utils/common/format/format';

const MIN_SCORE = 8;

const MAX_SCORE = 15;

const CELL =
    'hud-roll-field flex items-center justify-between gap-2 rounded-lg border border-hud-rule px-3 py-2';

interface AbilityScoreCellProps {
    ability: AbilityKey;
    score: number;
    onScore: (score: number) => void;
    /** Scores to choose from; without them the score is bought step by step */
    options?: readonly number[];
    settled: boolean;
    spinning?: { face: string | number | undefined };
}

export function AbilityScoreCell({
    ability,
    score,
    onScore,
    options,
    settled,
    spinning,
}: AbilityScoreCellProps) {
    const t = useTranslations('characters.draft.scores');

    const tg = useTranslations('gameTerms');

    const id = `score-${ability}`;

    const label = tg(`abilities.${ability}.label`);

    const step = (
        sign: string,
        aria: string,
        disabled: boolean,
        to: number
    ) => (
        <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label={aria}
            disabled={disabled}
            onClick={() => onScore(to)}
        >
            {sign}
        </Button>
    );

    const field = options ? (
        <SelectField
            id={id}
            value={String(score)}
            onValueChange={(v) => onScore(Number(v))}
            triggerClassName="w-20 tabular-nums"
            options={options.map((n) => ({
                value: String(n),
                label: String(n),
            }))}
        />
    ) : (
        <div className="flex items-center gap-1">
            {step(
                '-',
                t('lessAria', { ability: label }),
                score <= MIN_SCORE,
                score - 1
            )}
            <output
                id={id}
                className="w-7 text-center text-base font-semibold tabular-nums"
            >
                {score}
            </output>
            {step(
                '+',
                t('moreAria', { ability: label }),
                score >= MAX_SCORE,
                score + 1
            )}
        </div>
    );

    return (
        <div
            data-slot="ability-card"
            data-settled={settled}
            data-rolling={!!spinning}
            className={CELL}
        >
            <Label variant="plain" htmlFor={id} className="text-sm">
                {label}
            </Label>
            {spinning ? (
                <span
                    aria-hidden
                    className="hud-roll-display w-10 text-center text-base font-semibold tabular-nums"
                >
                    {spinning.face}
                </span>
            ) : (
                field
            )}
            <span
                data-slot="ability-mod"
                className="text-xs text-hud-muted tabular-nums"
            >
                {spinning ? '' : signed(getAbilityModifier(score))}
            </span>
        </div>
    );
}
