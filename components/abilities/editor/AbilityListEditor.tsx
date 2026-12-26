'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { AbilityChips, pickAfterRemove } from '../flow/AbilityChips';
import { LazyRecipeGallery } from '../recipes/LazyRecipeGallery';
import { AbilityPanel } from './AbilityPanel';
import { AbilityEditorProvider } from './editor-context';

import { HudSection } from '@/components/hud/form';
import { useText } from '@/lib/i18n/use-text';
import { withFreshIds } from '@/lib/utils/abilities/editor';
import { validateAbilities } from '@/lib/utils/abilities/editor-validation';
import type { ConversionIssue } from '@/lib/utils/abilities/schema';
import type { Ability } from '@/lib/utils/abilities/schema';
import type { ClassColumn } from '@/types/classes';

interface AbilityListEditorProps {
    classColumns?: readonly ClassColumn[];
    itemCharges?: boolean;
    /** `unnamed`: the owner of the single ability edits its name */
    display?: { withIcon?: boolean; single?: boolean; unnamed?: boolean };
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
    const { withIcon, single, unnamed } = display ?? {};

    const t = useTranslations('abilities.editor');

    const text = useText();

    const [pickerOpen, setPickerOpen] = useState(false);

    const [selectedId, setSelectedId] = useState<string | null>(
        value[0]?.id ?? null
    );

    const validation = useMemo(
        () =>
            validateAbilities(value, {
                classColumns,
                itemCharges,
                attacks: performChoices?.attacks,
                spellIds: performChoices?.spells.map((s) => s.id),
            }),
        [value, classColumns, itemCharges, performChoices]
    );

    const errorCount = Object.keys(validation.errorsByPath).length;

    const invalidIds = useMemo(() => {
        const ids = new Set<string>();

        for (const key of Object.keys(validation.errorsByPath)) {
            const id = value[Number(key.split('.')[0])]?.id;

            if (id) ids.add(id);
        }

        return ids;
    }, [validation.errorsByPath, value]);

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
        <AbilityEditorProvider
            value={{
                campaignId,
                errorsByPath: validation.errorsByPath,
                classColumns,
                itemCharges,
                performChoices,
                grantContext: single,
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
                {issues.length > 0 && (
                    <div className="mb-2 rounded-lg border border-[#c9a04a]/50 bg-[#c9a04a]/10 p-2 text-xs text-hud-ink">
                        <p className="font-medium">{t('storedInvalid')}</p>
                        <ul className="list-disc pl-4">
                            {issues.map((i, idx) => (
                                <li key={idx}>{text(i.message)}</li>
                            ))}
                        </ul>
                    </div>
                )}
                <AbilityChips
                    abilities={value}
                    selectedId={current?.id ?? null}
                    invalidIds={invalidIds}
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
    );
}
