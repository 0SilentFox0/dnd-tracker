'use client';

import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';

import { OptionSpellsEditor } from './OptionSpellsEditor';
import { TechnicalIdField } from './TechnicalIdField';

import { AbilityListEditor } from '@/components/abilities';
import { MarkdownLite } from '@/components/common/entity/MarkdownLite';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Disclosure } from '@/components/ui/disclosure';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { MAX_CLASS_LEVEL } from '@/lib/constants/characters/classes';
import { toggleItem } from '@/lib/utils/common/collections';
import { hasMarkdownTable } from '@/lib/utils/systems-kit/text';
import type { ChoiceOption, ChoiceOwner } from '@/systems/d20/types/choices';
import type { ClassColumn } from '@/systems/d20/types/classes';

interface OptionFieldProps {
    option: ChoiceOption;
    onPatch: (patch: Partial<ChoiceOption>) => void;
}

function OptionDescription({
    id,
    option: { description },
    onPatch,
}: OptionFieldProps & { id: string }) {
    const t = useTranslations('choices');

    return (
        <div className="space-y-1">
            <Label htmlFor={id}>{t('options.description')}</Label>
            <Textarea
                id={id}
                rows={2}
                value={description ?? ''}
                onChange={(e) =>
                    onPatch({ description: e.target.value || undefined })
                }
            />
            {description && hasMarkdownTable(description) && (
                <MarkdownLite
                    className="space-y-2 rounded-lg border border-hud-line/40 p-2 text-sm"
                    text={description}
                />
            )}
        </div>
    );
}

/** From which level the option is offered and which options it needs first */
function OptionRequirements({
    option,
    siblings,
    onPatch,
}: OptionFieldProps & { siblings: ChoiceOption[] }) {
    const t = useTranslations('choices');

    return (
        <div className="flex flex-wrap items-center gap-3 text-sm">
            <Label variant="plain" className="flex items-center gap-2">
                {t('options.minLevel')}
                <Input
                    type="number"
                    min={1}
                    max={MAX_CLASS_LEVEL}
                    className="w-20"
                    aria-label={t('options.minLevelAria')}
                    value={option.minLevel ?? ''}
                    onChange={(e) =>
                        onPatch({
                            minLevel: e.target.value
                                ? Number(e.target.value)
                                : undefined,
                        })
                    }
                />
            </Label>
            {siblings
                .filter((o) => o.id !== option.id)
                .map((o) => (
                    <Label
                        variant="plain"
                        key={o.id}
                        className="flex items-center gap-1"
                    >
                        <Checkbox
                            checked={option.requires?.includes(o.id) ?? false}
                            onCheckedChange={() => {
                                const next = toggleItem(option.requires, o.id);

                                onPatch({
                                    requires:
                                        next.length > 0 ? next : undefined,
                                });
                            }}
                        />
                        {t('options.requires', { name: o.name })}
                    </Label>
                ))}
        </div>
    );
}

/** One option of a choice; `fieldId` prefixes the ids of its inputs */
export function ChoiceOptionRow({
    fieldId,
    option,
    siblings,
    source: { campaignId, owner, classColumns },
    actions: { onPatch, onRename, onRemove, onAbilityErrors },
}: {
    fieldId: string;
    option: ChoiceOption;
    siblings: ChoiceOption[];
    source: {
        campaignId: string;
        owner: ChoiceOwner;
        classColumns?: readonly ClassColumn[];
    };
    actions: {
        onPatch: (patch: Partial<ChoiceOption>) => void;
        onRename: (name: string) => void;
        onRemove: () => void;
        onAbilityErrors: (count: number) => void;
    };
}) {
    const t = useTranslations('choices');

    return (
        <Disclosure
            className="rounded-lg border border-hud-line/40"
            triggerClassName="px-3 py-2 text-sm"
            defaultOpen={!option.name}
            summary={option.name || t('options.unnamed')}
        >
            <div className="space-y-2 p-3 pt-1">
                <div className="flex items-end gap-2">
                    <div className="flex-1 space-y-1">
                        <Label htmlFor={`${fieldId}-name`}>
                            {t('options.name')}
                        </Label>
                        <Input
                            id={`${fieldId}-name`}
                            value={option.name}
                            onChange={(e) => onRename(e.target.value)}
                        />
                    </div>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={t('options.remove', { name: option.name })}
                        onClick={onRemove}
                    >
                        <Trash2 className="h-4 w-4" />
                    </Button>
                </div>
                <OptionDescription
                    id={`${fieldId}-description`}
                    option={option}
                    onPatch={onPatch}
                />
                <OptionRequirements
                    option={option}
                    siblings={siblings}
                    onPatch={onPatch}
                />
                <AbilityListEditor
                    campaignId={campaignId}
                    value={option.abilities}
                    onChange={(abilities) => onPatch({ abilities })}
                    classColumns={owner === 'class' ? classColumns : undefined}
                    onValidityChange={(_, n) => onAbilityErrors(n)}
                />
                {owner === 'race' && (
                    <OptionSpellsEditor
                        campaignId={campaignId}
                        value={option.spells ?? []}
                        onChange={(spells) =>
                            onPatch({
                                spells: spells.length > 0 ? spells : undefined,
                            })
                        }
                    />
                )}
                <TechnicalIdField
                    id={`${fieldId}-id`}
                    value={option.id}
                    labels={{
                        name: t('options.id'),
                        hint: t('options.idHint'),
                    }}
                    onChange={(id) => onPatch({ id })}
                />
            </div>
        </Disclosure>
    );
}
