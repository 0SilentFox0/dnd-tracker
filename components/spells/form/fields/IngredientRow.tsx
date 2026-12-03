'use client';

import { useTranslations } from 'next-intl';

import { FieldErrors } from '@/components/abilities/editor/FieldErrors';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { LabeledInput } from '@/components/ui/labeled-input';
import {
    INGREDIENT_MIN_GP_MAX,
    INGREDIENT_NAME_MAX,
    INGREDIENT_QTY_MAX,
} from '@/lib/constants/spell-ingredients';
import type { SpellIngredient } from '@/lib/utils/spells/ingredients/types';

export interface IngredientRowProps {
    index: number;
    ingredient: SpellIngredient;
    duplicate: boolean;
    onChange: (patch: Partial<SpellIngredient>) => void;
    onRemove: () => void;
}

export function IngredientRow({
    index,
    ingredient,
    duplicate,
    onChange,
    onRemove,
}: IngredientRowProps) {
    const t = useTranslations('spells.ingredients');

    const id = `ingredient-${index}`;

    return (
        <div
            className="space-y-3 rounded-lg border border-hud-line p-3"
            data-testid="ingredient-row"
        >
            <LabeledInput
                id={`${id}-name`}
                className="min-h-11"
                label={t('name')}
                value={ingredient.name}
                maxLength={INGREDIENT_NAME_MAX}
                onChange={(e) => onChange({ name: e.target.value })}
                aria-invalid={duplicate}
            />
            <FieldErrors
                errors={duplicate ? ['spells.ingredients.duplicate'] : []}
            />
            <div className="ds-fields ds-fields--num">
                <LabeledInput
                    id={`${id}-qty`}
                    className="min-h-11"
                    label={t('qty')}
                    type="number"
                    min={1}
                    max={INGREDIENT_QTY_MAX}
                    value={ingredient.qty}
                    onChange={(e) =>
                        onChange({
                            qty: Math.max(
                                1,
                                Math.min(
                                    INGREDIENT_QTY_MAX,
                                    Math.trunc(Number(e.target.value)) || 1
                                )
                            ),
                        })
                    }
                />
                <LabeledInput
                    id={`${id}-min-gp`}
                    className="min-h-11"
                    label={t('minGp')}
                    type="number"
                    min={0}
                    max={INGREDIENT_MIN_GP_MAX}
                    value={ingredient.minGp ?? ''}
                    onChange={(e) =>
                        onChange({
                            minGp:
                                e.target.value === ''
                                    ? undefined
                                    : Math.max(0, Number(e.target.value)),
                        })
                    }
                />
            </div>
            <Label
                variant="plain"
                className="flex min-h-11 items-center gap-2 text-sm"
            >
                <Checkbox
                    checked={ingredient.consumed}
                    onCheckedChange={(on) =>
                        onChange({ consumed: on === true })
                    }
                />
                {t('consumed')}
            </Label>
            <Label
                variant="plain"
                className="flex min-h-11 items-center gap-2 text-sm"
            >
                <Checkbox
                    checked={ingredient.focus}
                    onCheckedChange={(on) => onChange({ focus: on === true })}
                />
                {t('focus')}
            </Label>
            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRemove}
            >
                {t('remove')}
            </Button>
        </div>
    );
}
