'use client';

import { useTranslations } from 'next-intl';
import { Minus, Plus } from 'lucide-react';

import { HudButton } from '@/components/hud';
import type { AbilityKey } from '@/lib/constants/abilities';
import { useTranslator } from '@/lib/hooks/systems-kit';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import { signed } from '@/lib/utils/common/format/format';
import {
    type AbilityRaise,
    abilityRaise,
    type AbilityRow,
    type PickerContext,
    pointSplits,
    withoutLastPick,
} from '@/systems/d20/rules/choices/options/pick-rows';
import type { Choice } from '@/systems/d20/types/choices';
import type { ChoicePick } from '@/types/characters/picks';

const modifier = (score: number) => signed(getAbilityModifier(score));

// more ways than this read as noise; the limits below say the same
const SPLITS_MAX = 3;

function PointsLeft({ raise }: { raise: AbilityRaise }) {
    const t = useTranslations('characterQuiz.board.points');

    const { points, left, max, maxPerAbility, rows } = raise;

    const splits = pointSplits(points, {
        most: maxPerAbility ?? points,
        abilities: rows.length,
    });

    const rules = [
        points > 1 &&
            splits.length > 0 &&
            splits.length <= SPLITS_MAX &&
            `${t('split', {
                options: splits
                    .map((parts) => parts.map((n) => `+${n}`).join(' '))
                    .join(` ${t('or')} `),
            })}.`,
        maxPerAbility !== undefined &&
            maxPerAbility < points &&
            t('most', { count: maxPerAbility }),
        t('max', { max }),
    ].filter(Boolean);

    return (
        <div className="quiz-points">
            <p className="quiz-points-left">
                <span className="quiz-points-pips" aria-hidden>
                    {Array.from({ length: points }, (_, i) => (
                        <i key={i} data-spent={i < points - left || undefined} />
                    ))}
                </span>
                <span role="status">{t('left', { left, total: points })}</span>
            </p>
            <p className="quiz-panel-note">{rules.join(' ')}</p>
        </div>
    );
}

function AbilityTile({
    row: { ability, added, before, after, canAdd },
    onAdd,
    onRemove,
}: {
    row: AbilityRow;
    onAdd: () => void;
    onRemove: () => void;
}) {
    const t = useTranslations('characterQuiz.board.points');

    const tg = useTranslator('gameTerms');

    const name = tg(`abilities.${ability}.label`);

    return (
        <li className="quiz-raise" data-raised={added > 0 || undefined}>
            <span className="quiz-raise-name hud-sc">{name}</span>
            <output className="sr-only">
                {t('value', {
                    ability: name,
                    score: after,
                    modifier: modifier(after),
                })}
            </output>
            <span className="quiz-raise-score" aria-hidden>
                {added > 0 && (
                    <>
                        <s>{before}</s>
                        <span>→</span>
                    </>
                )}
                <b>{after}</b>
            </span>
            <span className="quiz-raise-mod" aria-hidden>
                <span className="quiz-raise-word">{`${t('modifier')} `}</span>
                {modifier(before) !== modifier(after) && (
                    <span className="quiz-raise-was">
                        {`${modifier(before)} → `}
                    </span>
                )}
                <b>{modifier(after)}</b>
            </span>
            <span className="quiz-raise-actions">
                <HudButton
                    className="quiz-raise-btn"
                    aria-label={`−1 ${name}`}
                    aria-disabled={added === 0 || undefined}
                    onClick={() => added > 0 && onRemove()}
                >
                    <Minus aria-hidden />
                </HudButton>
                <span className="quiz-raise-added" aria-hidden>
                    {added > 0 && `+${added}`}
                </span>
                <HudButton
                    className="quiz-raise-btn"
                    aria-label={`+1 ${name}`}
                    aria-disabled={!canAdd || undefined}
                    onClick={() => canAdd && onAdd()}
                >
                    <Plus aria-hidden />
                </HudButton>
            </span>
        </li>
    );
}

export function AbilityRaises({
    choice,
    value,
    onChange,
    ctx,
}: {
    choice: Choice;
    value: ChoicePick[];
    onChange: (next: ChoicePick[]) => void;
    ctx: PickerContext;
}) {
    const raise = abilityRaise(choice, value, ctx);

    const add = (ability: AbilityKey) => onChange([...value, { id: ability }]);

    return (
        <>
            <PointsLeft raise={raise} />
            <ul
                className="quiz-raises"
                aria-label={choice.label}
                data-count={raise.rows.length}
            >
                {raise.rows.map((row) => (
                    <AbilityTile
                        key={row.ability}
                        row={row}
                        onAdd={() => add(row.ability)}
                        onRemove={() =>
                            onChange(withoutLastPick(value, row.ability))
                        }
                    />
                ))}
            </ul>
        </>
    );
}
