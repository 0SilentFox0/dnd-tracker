'use client';

import { useTranslations } from 'next-intl';

import { MarkdownLite } from '@/components/common/entity/MarkdownLite';
import { HUD_SELECT_TRIGGER_CLASS } from '@/components/hud/form';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Textarea } from '@/components/ui/textarea';
import { CHOICE_LIMITS } from '@/lib/constants/choices';
import { hasMarkdownTable } from '@/lib/utils/text/markdown-lite';
import type { Choice, ChoiceOwner } from '@/types/choices';
import type { ClassColumn } from '@/types/classes';

interface ChoiceFieldProps {
    index: number;
    choice: Choice;
    onPatch: (patch: Partial<Choice>) => void;
}

/** How many picks the choice gives: a number or a column of the class table; for a race also whether it is the lineage */
export function ChoiceCountFields({
    index,
    choice,
    owner,
    classColumns,
    onPatch,
}: ChoiceFieldProps & {
    owner: ChoiceOwner;
    classColumns: readonly ClassColumn[];
}) {
    const t = useTranslations('choices');

    const { kind, count } = choice;

    const counted = kind !== 'abilityScore';

    return (
        <div className="flex flex-wrap items-end gap-3">
            {counted && (
                <div className="w-24 space-y-1">
                    <Label htmlFor={`choice-${index}-count`}>
                        {t('list.count')}
                    </Label>
                    <Input
                        id={`choice-${index}-count`}
                        type="number"
                        min={1}
                        max={CHOICE_LIMITS.count}
                        disabled={typeof count !== 'number'}
                        value={typeof count === 'number' ? count : ''}
                        onChange={(e) =>
                            onPatch({ count: Number(e.target.value) || 1 })
                        }
                    />
                </div>
            )}
            {owner === 'class' && counted && (
                <div className="space-y-1">
                    <Label htmlFor={`choice-${index}-scale`}>
                        {t('list.scale')}
                    </Label>
                    <SelectField
                        id={`choice-${index}-scale`}
                        triggerClassName={`${HUD_SELECT_TRIGGER_CLASS} w-auto`}
                        value={typeof count === 'number' ? '' : count.scale}
                        onValueChange={(scale) =>
                            onPatch({ count: scale ? { scale } : 1 })
                        }
                        allowNone
                        noneLabel={t('list.scaleNumber')}
                        options={classColumns.map((c) => ({
                            value: c.key,
                            label: c.label,
                        }))}
                    />
                </div>
            )}
            {owner === 'race' && kind === 'option' && (
                <Label
                    variant="plain"
                    className="flex items-center gap-2 text-sm"
                >
                    <Checkbox
                        checked={!!choice.lineage}
                        onCheckedChange={(on) =>
                            onPatch({ lineage: on ? true : undefined })
                        }
                    />
                    {t('list.lineage')}
                </Label>
            )}
        </div>
    );
}

export function ChoiceDescriptionField({
    index,
    choice: { description },
    onPatch,
}: ChoiceFieldProps) {
    const t = useTranslations('choices');

    return (
        <div className="space-y-1">
            <Label htmlFor={`choice-${index}-description`}>
                {t('list.description')}
            </Label>
            <Textarea
                id={`choice-${index}-description`}
                rows={3}
                value={description ?? ''}
                onChange={(e) =>
                    onPatch({ description: e.target.value || undefined })
                }
            />
            <p className="text-xs text-hud-muted">
                {t('list.descriptionHint')}
            </p>
            {description && hasMarkdownTable(description) && (
                <div className="rounded-lg border border-hud-line/40 p-2">
                    <p className="text-xs text-hud-muted">
                        {t('list.preview')}
                    </p>
                    <MarkdownLite
                        className="space-y-2 text-sm"
                        text={description}
                    />
                </div>
            )}
        </div>
    );
}
