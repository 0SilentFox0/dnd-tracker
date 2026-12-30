'use client';

import { useTranslations } from 'next-intl';

import { FieldErrors } from '../editor/FieldErrors';
import { optionSetKey } from '../fields/registry-labels';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useRecipeText } from '@/lib/hooks/abilities';
import { useDamageTypeOptions } from '@/lib/hooks/systems';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type {
    ParamDef,
    Recipe,
    RecipeValues,
} from '@/lib/utils/abilities/templates';
import { moduleVocab } from '@/lib/utils/rules/systems/vocab';

interface RecipeFormProps {
    recipe: Recipe;
    values: RecipeValues;
    onChange: (key: string, v: string | number) => void;
    issues: string[];
    name?: { value: string; onChange: (v: string) => void };
}

const DICE_ISSUE = 'abilities.validation.diceFormat';

const SET_FIELD: Record<string, string> = {
    stat: 'stat',
    damageType: 'damageType',
    filter: 'filter.kind',
    condition: 'condition',
};

export const recipeOptionKey = (p: ParamDef, value: string) => {
    const field = SET_FIELD[p.key] ?? SET_FIELD[p.kind];

    if (!field) return null;

    return `${field === 'damageType' ? 'damageTypes' : optionSetKey(field)}.${value}`;
};

type Translate = ReturnType<typeof useTranslator>;

function optionLabel(
    p: ParamDef,
    value: string,
    {
        recipe,
        root,
        tr,
    }: { recipe: Recipe; root: Translate; tr: Translate }
) {
    if (recipe.textKey)
        return root(`${recipe.textKey}.options.${p.key}.${value}`);

    if (p.kind === 'damageType') {
        const type = moduleVocab('damageTypes').find((t) => t.id === value);

        // a type named elsewhere has no word in the registry texts
        if (type && type.label !== `gameTerms.damageTypes.${value}`)
            return root(type.label);
    }

    const key = recipeOptionKey(p, value);

    if (!key)
        return p.key === 'delta' && Number(value) > 0 ? `+${value}` : value;

    return tr(key);
}

export function RecipeForm({
    recipe,
    values,
    onChange,
    issues,
    name,
}: RecipeFormProps) {
    const t = useTranslations('abilities.templates');

    const tr = useTranslator('abilityRegistry');

    const root = useTranslator();

    const text = useRecipeText();

    const damageTypes = useDamageTypeOptions();

    const diceIssues = issues.filter((i) => i === DICE_ISSUE);

    const diceErrorsId = `recipe-${recipe.id}-dice-errors`;

    const control = (p: ParamDef) => {
        const id = `recipe-${recipe.id}-${p.key}`;

        const value = String(values[p.key] ?? '');

        const options =
            p.kind === 'damageType'
                ? damageTypes.map((o) => o.value)
                : p.options;

        if (options) {
            return (
                <SelectField
                    id={id}
                    value={value}
                    onValueChange={(v) => onChange(p.key, v)}
                    options={options.map((o) => ({
                        value: o,
                        label: optionLabel(p, o, { recipe, root, tr }),
                    }))}
                />
            );
        }

        if (p.kind === 'dice')
            return (
                <Input
                    id={id}
                    value={value}
                    onChange={(e) => onChange(p.key, e.target.value)}
                    aria-invalid={diceIssues.length > 0 || undefined}
                    aria-describedby={
                        diceIssues.length > 0 ? diceErrorsId : undefined
                    }
                />
            );

        const clamp = () => {
            const n = Number(value);

            if (value !== '' && Number.isFinite(n))
                onChange(
                    p.key,
                    Math.min(p.max ?? Infinity, Math.max(p.min ?? -Infinity, n))
                );
        };

        return (
            <Input
                id={id}
                type="number"
                inputMode="numeric"
                min={p.min}
                max={p.max}
                value={value}
                onChange={(e) => onChange(p.key, e.target.value)}
                onBlur={clamp}
            />
        );
    };

    const otherIssues = issues.filter((i) => i !== DICE_ISSUE);

    return (
        <div className="space-y-3">
            <FieldErrors errors={otherIssues} testId="recipe-form-errors" />
            {name && (
                <div className="space-y-1">
                    <Label htmlFor="recipe-name">{t('nameLabel')}</Label>
                    <Input
                        id="recipe-name"
                        value={name.value}
                        onChange={(e) => name.onChange(e.target.value)}
                    />
                </div>
            )}
            {recipe.params.map((p) => (
                <div key={p.key} className="space-y-1">
                    <Label htmlFor={`recipe-${recipe.id}-${p.key}`}>
                        {text(recipe, `params.${p.key}`)}
                    </Label>
                    {control(p)}
                    {p.kind === 'dice' && (
                        <FieldErrors
                            errors={diceIssues}
                            testId="recipe-errors"
                            id={diceErrorsId}
                        />
                    )}
                </div>
            ))}
        </div>
    );
}
