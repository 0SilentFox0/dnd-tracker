'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import type { SpellFormFieldsProps } from '../fields/SpellFormBasicFields';
import { RaceModifiersSection } from './sections/RaceModifiersSection';
import { StackingSection } from './sections/StackingSection';

import { AbilityEditorProvider } from '@/components/abilities/editor/editor-context';
import { NestedEffectsEditor } from '@/components/abilities/editor/NestedEffectsEditor';
import { LazyRecipeGallery } from '@/components/abilities/recipes/LazyRecipeGallery';
import { CollapsibleHeader } from '@/components/abilities/sections/CollapsibleHeader';
import { HudSection } from '@/components/hud/form';
import { SpellEffectCard } from '@/components/spells/form/effects/SpellEffectCard';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { useRevealOnError } from '@/lib/hooks/abilities';
import { useRaces } from '@/lib/hooks/races';
import { allowedEffectKinds, newEffect } from '@/lib/utils/abilities/editor';
import { spellEffectErrors } from '@/lib/utils/spells/editor/effect-errors';
import { SPELL_EFFECT_TRIGGER } from '@/lib/utils/spells/editor/spell-only';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';

const blankEffect = () =>
    newEffect(
        allowedEffectKinds(SPELL_EFFECT_TRIGGER)[0],
        SPELL_EFFECT_TRIGGER
    );

function AddEffectMenu({
    onRecipe,
    onEmpty,
}: {
    onRecipe: () => void;
    onEmpty: () => void;
}) {
    const t = useTranslations('spellEditor.effects');

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button type="button" size="sm" variant="outline">
                    {t('add')}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
                <DropdownMenuItem onSelect={onRecipe}>
                    {t('addFromRecipe')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={onEmpty}>
                    {t('addEmpty')}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function EffectListSection({
    campaignId,
    formData,
    setFormData,
}: SpellFormFieldsProps & { campaignId: string }) {
    const t = useTranslations('spellEditor.effects');

    const errorsByPath = spellEffectErrors(formData.spellEffects);

    const [open, setOpen] = useState(true);

    const [galleryOpen, setGalleryOpen] = useState(false);

    useRevealOnError(Object.keys(errorsByPath).join(','), () => setOpen(true));

    const effects = formData.spellEffects as SpellEffect[];

    const addEffects = (added: SpellEffect[], concentration?: boolean) => {
        setFormData({
            ...formData,
            spellEffects: [...effects, ...added],
            ...(concentration ? { concentration: true } : {}),
        });
        setOpen(true);
    };

    return (
        <HudSection
            header={
                <CollapsibleHeader
                    title={t('title')}
                    summary={
                        effects.length > 0
                            ? t('summary', { count: effects.length })
                            : null
                    }
                    open={open}
                    onToggle={() => setOpen((o) => !o)}
                    controlsId="spell-effects-body"
                />
            }
        >
            {open && (
                <div id="spell-effects-body">
                    <p className="mb-2 text-xs text-muted-foreground">
                        {t('hint')}
                    </p>
                    <AbilityEditorProvider value={{ campaignId, errorsByPath }}>
                        <NestedEffectsEditor
                            effects={effects}
                            path="effects"
                            className=""
                            limits={{ min: 0 }}
                            labels={{ add: t('add') }}
                            create={blankEffect}
                            onChange={(spellEffects) =>
                                setFormData({ ...formData, spellEffects })
                            }
                            renderCard={({ effect, path, actions }) => (
                                <SpellEffectCard
                                    effect={effect}
                                    path={path}
                                    actions={actions}
                                />
                            )}
                            renderAdd={() => (
                                <AddEffectMenu
                                    onRecipe={() => setGalleryOpen(true)}
                                    onEmpty={() => addEffects([blankEffect()])}
                                />
                            )}
                        />
                        <LazyRecipeGallery
                            scope="spell"
                            open={galleryOpen}
                            onOpenChange={setGalleryOpen}
                            onPick={({ effects: picked, concentration }) =>
                                addEffects(picked, concentration)
                            }
                        />
                    </AbilityEditorProvider>
                </div>
            )}
        </HudSection>
    );
}

function CastingRulesSection({ formData, setFormData }: SpellFormFieldsProps) {
    const t = useTranslations('spellEditor.effects');

    return (
        <HudSection title={t('concentrationTitle')}>
            <div className="flex items-center gap-3">
                <Checkbox
                    id="spell-concentration"
                    checked={!!formData.concentration}
                    onCheckedChange={(checked) =>
                        setFormData({
                            ...formData,
                            concentration: checked === true,
                        })
                    }
                />
                <Label
                    htmlFor="spell-concentration"
                    className="cursor-pointer font-medium"
                >
                    {t('concentration')}
                </Label>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
                {t('concentrationHint')}
            </p>
            <div className="mt-3 flex items-center gap-3">
                <Checkbox
                    id="spell-ritual"
                    checked={!!formData.ritual}
                    onCheckedChange={(checked) =>
                        setFormData({ ...formData, ritual: checked === true })
                    }
                />
                <Label
                    htmlFor="spell-ritual"
                    className="cursor-pointer font-medium"
                >
                    {t('ritual')}
                </Label>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
                {t('ritualHint')}
            </p>
        </HudSection>
    );
}

export function SpellFormEffects({
    campaignId,
    part,
    formData,
    setFormData,
}: SpellFormFieldsProps & {
    campaignId: string;
    part?: 'effects' | 'rules';
}) {
    const { data: races = [] } = useRaces(campaignId);

    return (
        <>
            {part !== 'rules' && (
                <EffectListSection
                    campaignId={campaignId}
                    formData={formData}
                    setFormData={setFormData}
                />
            )}
            {part !== 'effects' && (
                <>
                    <CastingRulesSection
                        formData={formData}
                        setFormData={setFormData}
                    />
                    <StackingSection
                        formData={formData}
                        setFormData={setFormData}
                    />
                    <RaceModifiersSection
                        formData={formData}
                        setFormData={setFormData}
                        races={races}
                    />
                </>
            )}
        </>
    );
}
