'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { AbilityChips, pickAfterRemove } from '../flow/AbilityChips';
import { LazyRecipeGallery } from '../recipes/LazyRecipeGallery';
import { AbilityPanel } from './AbilityPanel';
import { AbilityEditorProvider } from './editor-context';
import { StoredIssues } from './StoredIssues';

import { HudSection } from '@/components/hud/form';
import { MechanicScopeContext } from '@/lib/hooks/abilities';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { withFreshIds } from '@/lib/utils/abilities/editor';
import { validateAbilities } from '@/lib/utils/abilities/editor-validation';
import type { ConversionIssue } from '@/lib/utils/abilities/schema';
import type { Ability } from '@/lib/utils/abilities/schema';
import type { OwnerColumn } from '@/types/characters/hero-classes';

interface AbilityListEditorProps {
    classColumns?: readonly OwnerColumn[];
    itemCharges?: boolean;
    /** `unnamed`: the owner of the single ability edits its name */
    display?: {
        withIcon?: boolean;
        single?: boolean;
        unnamed?: boolean;
        mechanic?: boolean;
    };
    performChoices?: {
        attacks: readonly { name: string }[];
        spells: readonly { id: string; name: string }[];
    };
    campaignId: string;
    value: Ability[];
    onChange: (next: Ability[]) => void;
    issues?: ConversionIssue[];
    onValidityChange?: (ok: boolean, errorCount: number) => void;
}

type ListContext = Pick<
    AbilityListEditorProps,
    'classColumns' | 'itemCharges' | 'performChoices'
> & { limits: NonNullable<Parameters<typeof validateAbilities>[1]>['limits'] };

function checkList(
    value: Ability[],
    { performChoices, ...context }: ListContext
) {
    const checked = validateAbilities(value, {
        ...context,
        attacks: performChoices?.attacks,
        spellIds: performChoices?.spells.map((s) => s.id),
    });

    const invalidIds = new Set<string>();

    for (const key of Object.keys(checked.errorsByPath)) {
        const id = value[Number(key.split('.')[0])]?.id;

        if (id) invalidIds.add(id);
    }

    return { ...checked, invalidIds };
}

export function AbilityListEditor({
    campaignId,
    value,
    onChange,
    issues = [],
    onValidityChange,
    classColumns,
    itemCharges,
    performChoices,
    display,
}: AbilityListEditorProps) {
    const { withIcon, single, unnamed, mechanic = false } = display ?? {};

    const t = useTranslations('abilities.editor');

    const [pickerOpen, setPickerOpen] = useState(false);

    const [selectedId, setSelectedId] = useState<string | null>(
        value[0]?.id ?? null
    );

    const rules = useCampaignRules(campaignId).data;

    const [stored] = useState(value);

    const validation = useMemo(
        () =>
            checkList(value, {
                limits: { rules, stored },
                classColumns,
                itemCharges,
                performChoices,
            }),
        [value, classColumns, itemCharges, performChoices, rules, stored]
    );

    const errorCount = Object.keys(validation.errorsByPath).length;

    const current = value.find((a) => a.id === selectedId) ?? value[0] ?? null;

    const index = current ? value.indexOf(current) : -1;

    useEffect(() => {
        onValidityChange?.(validation.ok, errorCount);
    }, [validation.ok, errorCount, onValidityChange]);

    const add = (items: Ability[]) => {
        const fresh = withFreshIds(
            items,
            value.map((a) => a.id)
        );

        onChange([...value, ...fresh]);
        setSelectedId(fresh[0]?.id ?? selectedId);
    };

    const remove = () => {
        setSelectedId(
            pickAfterRemove(
                value.map((a) => a.id),
                index
            )
        );
        onChange(value.filter((_, i) => i !== index));
    };

    return (
        <MechanicScopeContext.Provider value={mechanic}>
        <AbilityEditorProvider
            value={{
                campaignId,
                errorsByPath: validation.errorsByPath,
                classColumns,
                itemCharges,
                performChoices,
                grantContext: single && !mechanic,
            }}
        >
            <HudSection
                title={
                    <>
                        {t('title', { count: value.length })}
                        {errorCount > 0 && (
                            <span className="ml-2 text-hud-danger">
                                {t('errorsCount', { count: errorCount })}
                            </span>
                        )}
                    </>
                }
            >
                <StoredIssues issues={issues} />
                <AbilityChips
                    abilities={value}
                    selectedId={current?.id ?? null}
                    invalidIds={validation.invalidIds}
                    onSelect={setSelectedId}
                    onAdd={single ? undefined : () => setPickerOpen(true)}
                />
                {current ? (
                    <AbilityPanel
                        key={current.id}
                        ability={current}
                        path={String(index)}
                        withIcon={withIcon}
                        unnamed={unnamed}
                        actions={{
                            onChange: (next) =>
                                onChange(
                                    value.map((a, i) =>
                                        i === index ? next : a
                                    )
                                ),
                            onRemove: single ? undefined : remove,
                        }}
                    />
                ) : (
                    <p className="py-2 text-sm text-hud-muted">{t('empty')}</p>
                )}
            </HudSection>
            <LazyRecipeGallery
                open={pickerOpen}
                onOpenChange={setPickerOpen}
                scope="ability"
                onPick={add}
            />
        </AbilityEditorProvider>
        </MechanicScopeContext.Provider>
    );
}
