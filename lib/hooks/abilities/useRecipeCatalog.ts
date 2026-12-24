'use client';

import { useMemo, useState } from 'react';

import { useAbilityComposition } from './useAbilityComposition';

import { useRuleSystem } from '@/lib/hooks/systems';
import {
    RECIPE_CATEGORIES,
    type RecipeCategory,
    RECIPES,
    type RecipeScope,
    recipesOf,
} from '@/lib/utils/abilities/templates';

export const ALL_RECIPES = 'all';

export type RecipeFilter = RecipeCategory | typeof ALL_RECIPES;

/** Recipes the campaign's systems offer for `scope`, and the category filter over them */
export function useRecipeCatalog(scope: RecipeScope, campaignId: string) {
    const rule = useRuleSystem({ campaignId });

    const { composition } = useAbilityComposition(campaignId);

    const traitRecipes = useMemo(
        () => (rule.ready ? (rule.system.traits?.recipes ?? []) : []),
        [rule]
    );

    const [category, setCategory] = useState<RecipeFilter>(ALL_RECIPES);

    const baseRecipes = useMemo(
        () => (composition ? recipesOf(composition) : RECIPES),
        [composition]
    );

    const recipes = useMemo(
        () =>
            [...baseRecipes, ...traitRecipes].filter(
                (r) =>
                    r.scopes.includes(scope) &&
                    (category === ALL_RECIPES || r.category === category)
            ),
        [scope, category, baseRecipes, traitRecipes]
    );

    const categories: RecipeFilter[] = [
        ALL_RECIPES,
        ...RECIPE_CATEGORIES,
        ...(traitRecipes.some((r) => r.scopes.includes(scope))
            ? (['traits'] as const)
            : []),
    ];

    return { recipes, categories, category, setCategory };
}
