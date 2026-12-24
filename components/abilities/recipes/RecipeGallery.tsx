'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useAbilityEditor } from '../editor/editor-context';
import { AbilityCopySourcePicker } from './AbilityCopySourcePicker';
import { RECIPE_FORM_ID, RecipeParamsStep } from './RecipeParamsStep';
import { RecipePreview } from './RecipePreview';

import { HudChipTabs } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useRecipeText } from '@/lib/hooks/abilities';
import {
    ALL_RECIPES,
    useRecipeCatalog,
} from '@/lib/hooks/abilities/useRecipeCatalog';
import { useRecipeValues } from '@/lib/hooks/abilities/useRecipeValues';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { Ability } from '@/lib/utils/abilities/schema';
import {
    buildRecipe,
    buildScratchAbility,
    type Recipe,
    type RecipeContext,
    type RecipeResult,
} from '@/lib/utils/abilities/templates';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';

type SpellPick = { effects: SpellEffect[]; concentration?: boolean };

type RecipeGalleryProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
} & (
    | { scope: 'ability'; onPick: (abilities: Ability[]) => void }
    | { scope: 'spell'; onPick: (r: SpellPick) => void }
);

const titleKey = (scope: RecipeGalleryProps['scope']) =>
    scope === 'spell' ? 'addSpellTitle' : 'addTitle';

function RecipeCards({
    scope,
    catalog,
    contextOf,
    actions,
}: {
    scope: RecipeGalleryProps['scope'];
    catalog: ReturnType<typeof useRecipeCatalog>;
    contextOf: (recipe: Recipe) => RecipeContext;
    actions: {
        choose: (recipe: Recipe) => void;
        scratch: () => void;
        copy: () => void;
    };
}) {
    const t = useTranslations('abilities.templates');

    const tr = useTranslator('abilityEditor');

    const text = useRecipeText();

    return (
        <div className="space-y-3">
            <HudChipTabs
                ariaLabel={t(titleKey(scope))}
                items={catalog.categories.map((c) => ({
                    key: c,
                    label:
                        c === ALL_RECIPES
                            ? t('allCategories')
                            : tr(`templates.categories.${c}`),
                    active: catalog.category === c,
                    onSelect: () => catalog.setCategory(c),
                }))}
            />
            <div className="space-y-2">
                {catalog.recipes.map((r) => {
                    const built = buildRecipe(r, {}, contextOf(r));

                    return (
                        <Button
                            key={r.id}
                            type="button"
                            variant="outline"
                            className="h-auto w-full flex-col items-start gap-1 py-2 text-left whitespace-normal"
                            onClick={() => actions.choose(r)}
                        >
                            <span className="font-medium">
                                {text(r, 'label')}
                            </span>
                            <span className="text-xs font-normal text-muted-foreground">
                                {text(r, 'hint')}
                            </span>
                            {built.ok && (
                                <RecipePreview result={built.result} />
                            )}
                        </Button>
                    );
                })}
                {scope === 'ability' && (
                    <>
                        <Button
                            type="button"
                            variant="outline"
                            className="h-auto w-full flex-col items-start py-2 text-left whitespace-normal"
                            onClick={actions.scratch}
                        >
                            <span className="font-medium">{t('scratch')}</span>
                            <span className="text-xs font-normal text-muted-foreground">
                                {t('scratchHint')}
                            </span>
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            className="w-full"
                            onClick={actions.copy}
                        >
                            {t('copyFrom')}
                        </Button>
                    </>
                )}
            </div>
        </div>
    );
}

export function RecipeGallery(props: RecipeGalleryProps) {
    const { open, onOpenChange, scope } = props;

    const t = useTranslations('abilities.templates');

    const tr = useTranslator('abilityEditor');

    const { campaignId } = useAbilityEditor();

    const text = useRecipeText();

    const catalog = useRecipeCatalog(scope, campaignId);

    const [selected, setSelected] = useState<Recipe | null>(null);

    const [copying, setCopying] = useState(false);

    const [name, setName] = useState('');

    const note = tr('templates.custom.note');

    const ctx = useMemo(() => ({ scope, name, note }), [scope, name, note]);

    const form = useRecipeValues(selected, ctx);

    const contextOf = (r: Recipe) => ({
        scope,
        name: text(r, 'defaultName'),
        note,
    });

    const close = () => {
        catalog.setCategory(ALL_RECIPES);
        setSelected(null);
        setCopying(false);
        form.reset();
        onOpenChange(false);
    };

    const deliver = (result: RecipeResult) => {
        if ('ability' in result) {
            if (props.scope === 'ability')
                props.onPick([{ id: '', ...result.ability }]);
        } else if (props.scope === 'spell') {
            props.onPick({
                effects: result.spell,
                ...(result.concentration ? { concentration: true } : {}),
            });
        }

        close();
    };

    const pickAbilities = (abilities: Ability[]) => {
        if (props.scope === 'ability') props.onPick(abilities);

        close();
    };

    const choose = (recipe: Recipe) => {
        if (recipe.params.length > 0) {
            setName(text(recipe, 'defaultName'));
            setSelected(recipe);

            return;
        }

        const built = buildRecipe(recipe, {}, contextOf(recipe));

        if (built.ok) deliver(built.result);
    };

    const back = () => {
        form.reset();
        setSelected(null);
    };

    const submit = () => {
        if (form.built?.ok) deliver(form.built.result);
    };

    const scratch = () =>
        pickAbilities([
            {
                id: '',
                ...buildScratchAbility({
                    name: tr('templates.custom.defaultName'),
                    note,
                }),
            },
        ]);

    const title = copying
        ? t('copyTitle')
        : selected
          ? text(selected, 'label')
          : t(titleKey(scope));

    const footer = selected ? (
        <>
            <Button type="button" variant="outline" onClick={back}>
                {t('back')}
            </Button>
            <Button
                type="submit"
                form={RECIPE_FORM_ID}
                disabled={!form.built?.ok}
            >
                {t('create')}
            </Button>
        </>
    ) : copying ? (
        <Button
            type="button"
            variant="outline"
            onClick={() => setCopying(false)}
        >
            {t('back')}
        </Button>
    ) : undefined;

    return (
        <ResponsiveDialog
            hud
            open={open}
            onOpenChange={(o) => (o ? onOpenChange(true) : close())}
            title={title}
            footer={footer}
        >
            {copying ? (
                <AbilityCopySourcePicker
                    campaignId={campaignId}
                    onPick={pickAbilities}
                />
            ) : selected ? (
                <RecipeParamsStep
                    recipe={selected}
                    form={form}
                    name={
                        scope === 'ability'
                            ? { value: name, onChange: setName }
                            : undefined
                    }
                    onSubmit={submit}
                />
            ) : (
                <RecipeCards
                    scope={scope}
                    catalog={catalog}
                    contextOf={contextOf}
                    actions={{ choose, scratch, copy: () => setCopying(true) }}
                />
            )}
        </ResponsiveDialog>
    );
}
