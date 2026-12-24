'use client';

import { useTranslations } from 'next-intl';

import { RecipeForm } from './RecipeForm';
import { RecipePreview } from './RecipePreview';

import type { useRecipeValues } from '@/lib/hooks/abilities/useRecipeValues';
import type { Recipe } from '@/lib/utils/abilities/templates';

export const RECIPE_FORM_ID = 'recipe-form';

interface RecipeParamsStepProps {
    recipe: Recipe;
    form: ReturnType<typeof useRecipeValues>;
    name?: { value: string; onChange: (name: string) => void };
    onSubmit: () => void;
}

export function RecipeParamsStep({
    recipe,
    form: { values, set, built },
    name,
    onSubmit,
}: RecipeParamsStepProps) {
    const t = useTranslations('abilities.templates');

    return (
        <form
            id={RECIPE_FORM_ID}
            className="space-y-3"
            onSubmit={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onSubmit();
            }}
        >
            <RecipeForm
                recipe={recipe}
                values={values}
                onChange={set}
                issues={built && !built.ok ? built.issues : []}
                name={name}
            />
            {built?.ok && (
                <div className="space-y-1">
                    <p className="hud-sc text-xs text-hud-muted">
                        {t('previewTitle')}
                    </p>
                    <RecipePreview result={built.result} />
                </div>
            )}
        </form>
    );
}
