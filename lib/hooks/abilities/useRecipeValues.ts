'use client';

import { useCallback, useMemo, useState } from 'react';

import { useAbilityComposition } from './useAbilityComposition';

import { useRuleSystem } from '@/lib/hooks/systems';
import {
    buildRecipe,
    type Recipe,
    RECIPE_CATEGORIES,
    type RecipeCategory,
    type RecipeContext,
    RECIPES,
    type RecipeScope,
    recipesOf,
    type RecipeValues,
} from '@/lib/utils/abilities/templates';

const defaultsOf = (recipe: Recipe | null): RecipeValues =>
    Object.fromEntries((recipe?.params ?? []).map((p) => [p.key, p.default]));

export function useRecipeValues(recipe: Recipe | null, ctx: RecipeContext) {
    const [edits, setEdits] = useState<{
        id: string | null;
        values: RecipeValues;
    }>({ id: null, values: {} });

    const id = recipe?.id ?? null;

    const values = useMemo(
        () => ({
            ...defaultsOf(recipe),
            ...(edits.id === id ? edits.values : {}),
        }),
        [recipe, id, edits]
    );

    const set = useCallback(
        (key: string, v: string | number) =>
            setEdits((prev) => ({
                id,
                values: { ...(prev.id === id ? prev.values : {}), [key]: v },
            })),
        [id]
    );

    const reset = useCallback(() => setEdits({ id: null, values: {} }), []);

    const built = useMemo(
        () => (recipe ? buildRecipe(recipe, values, ctx) : null),
        [recipe, values, ctx]
    );

    return { values, set, built, reset };
}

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
