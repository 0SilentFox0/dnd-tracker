'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { ChoiceHeaderRow } from './ChoiceHeaderRow';
import {
    AbilityScoreChoiceFields,
    OptionChoiceFields,
    SkillChoiceFields,
    SpellChoiceFields,
} from './ChoiceKindFields';

import { MarkdownLite } from '@/components/common/entity/MarkdownLite';
import { HUD_SELECT_TRIGGER_CLASS } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Disclosure } from '@/components/ui/disclosure';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Textarea } from '@/components/ui/textarea';
import { ABILITY_SCORE_CAP } from '@/lib/constants/abilities';
import { CHOICE_KINDS, CHOICE_LIMITS } from '@/lib/constants/choices';
import { useErrorTotals, useRowKeys } from '@/lib/hooks/common';
import { choiceSlug } from '@/lib/utils/characters/choices/slug';
import { hasMarkdownTable } from '@/lib/utils/text/markdown-lite';
import type { Choice, ChoiceKind, ChoiceOwner } from '@/types/choices';
import type { ClassColumn } from '@/types/classes';

interface ChoiceListEditorProps {
    campaignId: string;
    owner: ChoiceOwner;
    value: Choice[];
    onChange: (next: Choice[]) => void;
    classColumns?: readonly ClassColumn[];
    onValidityChange?: (ok: boolean, errorCount: number) => void;
}

const KIND_DEFAULTS: Record<ChoiceKind, Partial<Choice>> = {
    option: { options: [] },
    feat: { featTypes: ['general'] },
    skill: {},
    expertise: {},
    abilityScore: { points: 2, max: ABILITY_SCORE_CAP },
    spell: { spells: { lists: [], minLevel: 0, maxLevel: 0 } },
};

export function ChoiceListEditor({
    campaignId,
    owner,
    value,
    onChange,
    classColumns = [],
    onValidityChange,
}: ChoiceListEditorProps) {
    const t = useTranslations('choices');

    const { report, drop } = useErrorTotals(onValidityChange);

    const { keys, removeAt } = useRowKeys(value.length);

    const kinds = CHOICE_KINDS.filter((k) => owner !== 'feat' || k !== 'feat');

    const update = (i: number, patch: Partial<Choice>) =>
        onChange(value.map((c, k) => (k === i ? { ...c, ...patch } : c)));

    const switchKind = (i: number, kind: ChoiceKind) => {
        const { id, label, level, count, description, lineage } = value[i];

        onChange(
            value.map((c, k) =>
                k === i
                    ? {
                          id,
                          label,
                          level,
                          count,
                          ...(description && { description }),
                          ...(lineage && { lineage }),
                          kind,
                          ...KIND_DEFAULTS[kind],
                      }
                    : c
            )
        );
    };

    const [fresh, setFresh] = useState<number | null>(null);

    const add = () => {
        setFresh(value.length);
        onChange([
            ...value,
            {
                id: choiceSlug(
                    'choice',
                    value.map((c) => c.id)
                ),
                label: t('list.newChoice'),
                level: 1,
                count: 1,
                kind: 'skill',
            },
        ]);
    };

    const remove = (i: number) => {
        drop(`c${keys[i]}`);
        removeAt(i);
        onChange(value.filter((_, k) => k !== i));
    };

    return (
        <div className="ds-list-grid">
            {value.map((choice, i) => {
                const onPatch = (patch: Partial<Choice>) => update(i, patch);

                return (
                    <Disclosure
                        key={keys[i]}
                        className="rounded-lg border border-hud-line/60"
                        triggerClassName="flex flex-wrap items-center gap-2 px-3 py-2 text-sm"
                        defaultOpen={fresh === i || value.length === 1}
                        summary={
                            <>
                                <span className="hud-sc">
                                    {choice.label || t('list.newChoice')}
                                </span>
                                <span className="text-xs text-hud-muted">
                                    {[
                                        t(`kinds.${choice.kind}`),
                                        typeof choice.count === 'number'
                                            ? `×${choice.count}`
                                            : null,
                                        choice.lineage
                                            ? t('list.lineageTag')
                                            : null,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </span>
                            </>
                        }
                    >
                        <div className="space-y-3 p-3 pt-1">
                            <ChoiceHeaderRow
                                index={i}
                                choice={choice}
                                owner={owner}
                                kinds={kinds}
                                actions={{
                                    onPatch,
                                    onSwitchKind: (kind) => switchKind(i, kind),
                                    onRemove: () => remove(i),
                                }}
                            />

                            <div className="flex flex-wrap items-end gap-3">
                                {choice.kind !== 'abilityScore' && (
                                    <div className="w-24 space-y-1">
                                        <Label htmlFor={`choice-${i}-count`}>
                                            {t('list.count')}
                                        </Label>
                                        <Input
                                            id={`choice-${i}-count`}
                                            type="number"
                                            min={1}
                                            max={CHOICE_LIMITS.count}
                                            disabled={
                                                typeof choice.count !== 'number'
                                            }
                                            value={
                                                typeof choice.count === 'number'
                                                    ? choice.count
                                                    : ''
                                            }
                                            onChange={(e) =>
                                                onPatch({
                                                    count:
                                                        Number(
                                                            e.target.value
                                                        ) || 1,
                                                })
                                            }
                                        />
                                    </div>
                                )}
                                {owner === 'class' &&
                                    choice.kind !== 'abilityScore' && (
                                        <div className="space-y-1">
                                            <Label
                                                htmlFor={`choice-${i}-scale`}
                                            >
                                                {t('list.scale')}
                                            </Label>
                                            <SelectField
                                                id={`choice-${i}-scale`}
                                                triggerClassName={`${HUD_SELECT_TRIGGER_CLASS} w-auto`}
                                                value={
                                                    typeof choice.count ===
                                                    'number'
                                                        ? ''
                                                        : choice.count.scale
                                                }
                                                onValueChange={(scale) =>
                                                    onPatch({
                                                        count: scale
                                                            ? { scale }
                                                            : 1,
                                                    })
                                                }
                                                allowNone
                                                noneLabel={t(
                                                    'list.scaleNumber'
                                                )}
                                                options={classColumns.map(
                                                    (c) => ({
                                                        value: c.key,
                                                        label: c.label,
                                                    })
                                                )}
                                            />
                                        </div>
                                    )}
                                {owner === 'race' &&
                                    choice.kind === 'option' && (
                                        <Label
                                            variant="plain"
                                            className="flex items-center gap-2 text-sm"
                                        >
                                            <Checkbox
                                                checked={!!choice.lineage}
                                                onCheckedChange={(on) =>
                                                    onPatch({
                                                        lineage: on
                                                            ? true
                                                            : undefined,
                                                    })
                                                }
                                            />
                                            {t('list.lineage')}
                                        </Label>
                                    )}
                            </div>

                            <div className="space-y-1">
                                <Label htmlFor={`choice-${i}-description`}>
                                    {t('list.description')}
                                </Label>
                                <Textarea
                                    id={`choice-${i}-description`}
                                    rows={3}
                                    value={choice.description ?? ''}
                                    onChange={(e) =>
                                        onPatch({
                                            description:
                                                e.target.value || undefined,
                                        })
                                    }
                                />
                                <p className="text-xs text-hud-muted">
                                    {t('list.descriptionHint')}
                                </p>
                                {choice.description &&
                                    hasMarkdownTable(choice.description) && (
                                        <div className="rounded-lg border border-hud-line/40 p-2">
                                            <p className="text-xs text-hud-muted">
                                                {t('list.preview')}
                                            </p>
                                            <MarkdownLite
                                                className="space-y-2 text-sm"
                                                text={choice.description}
                                            />
                                        </div>
                                    )}
                            </div>

                            {(choice.kind === 'skill' ||
                                choice.kind === 'expertise') && (
                                <SkillChoiceFields
                                    choice={choice}
                                    onPatch={onPatch}
                                />
                            )}
                            {choice.kind === 'abilityScore' && (
                                <AbilityScoreChoiceFields
                                    choice={choice}
                                    onPatch={onPatch}
                                />
                            )}
                            {choice.kind === 'spell' && (
                                <SpellChoiceFields
                                    choice={choice}
                                    owner={owner}
                                    onPatch={onPatch}
                                />
                            )}
                            {(choice.kind === 'option' ||
                                choice.kind === 'feat') && (
                                <OptionChoiceFields
                                    choice={choice}
                                    owner={owner}
                                    campaignId={campaignId}
                                    classColumns={classColumns}
                                    onPatch={onPatch}
                                    errors={{
                                        report,
                                        drop,
                                        prefix: `c${keys[i]}`,
                                    }}
                                />
                            )}
                            <Disclosure
                                className="rounded-lg border border-hud-line/30 px-3 py-2 text-sm"
                                triggerClassName="text-hud-muted"
                                summary={t('header.technical')}
                            >
                                <div className="mt-2 w-56 space-y-1">
                                    <Label htmlFor={`choice-${i}-id`}>
                                        {t('header.id')}
                                    </Label>
                                    <Input
                                        id={`choice-${i}-id`}
                                        value={choice.id}
                                        onChange={(e) =>
                                            onPatch({ id: e.target.value })
                                        }
                                    />
                                    <p className="text-xs text-hud-muted">
                                        {t('header.idHint')}
                                    </p>
                                </div>
                            </Disclosure>
                        </div>
                    </Disclosure>
                );
            })}
            <Button type="button" variant="outline" size="sm" onClick={add}>
                <Plus className="h-4 w-4" />
                {t('list.add')}
            </Button>
        </div>
    );
}
