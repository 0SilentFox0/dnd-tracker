'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { FieldRenderer } from '../fields/FieldRenderer';
import { ForeignSaveNote } from '../fields/ForeignSaveNote';
import { useScaleDefaults } from '../fields/scale-options';
import { useAbilityEditor } from './editor-context';

import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { AttackType } from '@/lib/constants/battle';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { getAtPath, setAtPath } from '@/lib/utils/abilities/editor-paths';
import { CONDITION_REGISTRY } from '@/lib/utils/abilities/registry/condition-fields';
import type { Condition } from '@/lib/utils/abilities/schema';

export const DEFAULT_CONDITION: Condition = {
    type: 'hpBelow',
    who: 'self',
    percent: 50,
};

function defaultFor(type: Condition['type']): Condition {
    switch (type) {
        case 'hpBelow':
        case 'hpAbove':
            return { type, who: 'self', percent: 50 };
        case 'hpAtMost':
            return { type, who: 'eventTarget', amount: 20 };
        case 'attackKind':
            return { type, kind: AttackType.MELEE };
        case 'targetHasCondition':
            return { type, condition: 'no_reaction' };
        case 'targetCreatureType':
            return { type, types: ['humanoid'] };
        case 'weaponTrait':
            return { type, traits: ['finesse'] };
        case 'targetRace':
            return { type, races: [''] };
        case 'targetSize':
            return { type, who: 'eventTarget', max: 'medium' };
        case 'targetHasTag':
            return { type, who: 'eventTarget', tags: ['undead'] };
        case 'saveResult':
            return { type, result: 'fail' };
        case 'onTerrain':
            return { type, who: 'eventTarget', kind: 'difficult' };
        case 'inLight':
            return { type, who: 'eventTarget', level: 'darkness' };
        case 'targetDead':
        case 'actorIsEnemy':
        case 'actorIsGrantSource':
        case 'allyAdjacent':
        case 'notMoved':
        case 'withThisItem':
        case 'critical':
        case 'freeTurn':
            return { type };
        case 'scaleAtLeast':
            return { type, who: 'self', scale: 'fatigue', value: 1 };
        case 'attackRollMode':
            return { type, mode: 'advantage' };
        case 'hasMark':
            return { type, who: 'eventActor', markId: 'mark' };
        case 'armorWorn':
            return { type, categories: ['none'] };
        case 'not':
            return { type, condition: DEFAULT_CONDITION };
        case 'all':
        case 'any':
            return { type, conditions: [DEFAULT_CONDITION] };
    }
}

type Group = Extract<Condition, { type: 'all' | 'any' }>;

function ConditionGroup({
    condition,
    path,
    actions,
}: {
    condition: Group;
    path: string;
    actions: { onChange: (c: Condition) => void; onRemove: () => void };
}) {
    const t = useTranslations('abilities.condition');

    return (
        <div className="space-y-2 pl-2">
            {condition.conditions.map((c, i) => (
                <ConditionEditor
                    key={i}
                    condition={c}
                    path={`${path}.conditions.${i}`}
                    actions={{
                        onChange: (next) =>
                            actions.onChange({
                                ...condition,
                                conditions: condition.conditions.map((x, j) =>
                                    j === i ? next : x
                                ),
                            }),
                        onRemove: () =>
                            condition.conditions.length > 1
                                ? actions.onChange({
                                      ...condition,
                                      conditions: condition.conditions.filter(
                                          (_, j) => j !== i
                                      ),
                                  })
                                : actions.onRemove(),
                    }}
                />
            ))}
            <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                    actions.onChange({
                        ...condition,
                        conditions: [
                            ...condition.conditions,
                            DEFAULT_CONDITION,
                        ],
                    })
                }
            >
                {t('add')}
            </Button>
        </div>
    );
}

export function ConditionEditor({
    condition,
    path,
    actions,
}: {
    condition: Condition;
    path: string;
    actions: { onChange: (c: Condition) => void; onRemove: () => void };
}) {
    const t = useTranslations('abilities.condition');

    const tr = useTranslator('abilityRegistry');

    const { offers, degrees } = useAbilityComposition(
        useAbilityEditor().campaignId
    );

    const withScale = useScaleDefaults();

    const typeOptions = Object.keys(CONDITION_REGISTRY)
        .filter((value) => offers(value) || value === condition.type)
        .map((value) => ({
            value,
            label: tr(`conditionTypes.${value}.label`),
        }));

    const isGroup = condition.type === 'all' || condition.type === 'any';

    return (
        <div className="space-y-2 rounded-lg border border-dashed p-2">
            <div className="flex items-start gap-2">
                <div className="flex-1">
                    <SelectField
                        aria-label={t('title')}
                        value={condition.type}
                        options={typeOptions}
                        onValueChange={(t) =>
                            actions.onChange(
                                withScale(defaultFor(t as Condition['type']))
                            )
                        }
                    />
                </div>
                <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={t('delete')}
                    onClick={actions.onRemove}
                >
                    <X className="h-4 w-4" />
                </Button>
            </div>
            {condition.type === 'not' ? (
                <div className="pl-2">
                    <ConditionEditor
                        condition={condition.condition}
                        path={`${path}.condition`}
                        actions={{
                            onChange: (next) =>
                                actions.onChange({
                                    ...condition,
                                    condition: next,
                                }),
                            onRemove: actions.onRemove,
                        }}
                    />
                </div>
            ) : isGroup ? (
                <ConditionGroup
                    condition={condition}
                    path={path}
                    actions={actions}
                />
            ) : (
                <div className="grid grid-cols-6 items-end gap-2 [&>*]:min-w-0">
                    {CONDITION_REGISTRY[condition.type].fields.filter(
                        (f) =>
                            !f.needsDegrees ||
                            degrees ||
                            getAtPath(condition, f.name) !== undefined
                    ).map((f) => (
                        <FieldRenderer
                            key={f.name}
                            meta={f}
                            owner={`conditionTypes.${condition.type}`}
                            path={`${path}.${f.name}`}
                            value={getAtPath(condition, f.name)}
                            onChange={(v) =>
                                actions.onChange(
                                    setAtPath(condition, f.name, v)
                                )
                            }
                        />
                    ))}
                    <ForeignSaveNote value={condition} />
                </div>
            )}
        </div>
    );
}
