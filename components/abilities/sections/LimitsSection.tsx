'use client';

import { useTranslations } from 'next-intl';

import type { AbilitySectionProps } from '../editor/AbilityPanel';
import { useAbilityEditor } from '../editor/editor-context';
import { FieldRenderer } from '../fields/FieldRenderer';
import { FlatField } from '../fields/FlatField';
import { LimitPoolFields } from './LimitPoolFields';
import { SectionShell } from './SectionShell';

import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
    type RestLimitPatch,
    setLimit,
    setRestLimit,
    setStackField,
} from '@/lib/utils/abilities/editor-limits';
import type { LocalizedFieldMeta } from '@/lib/utils/abilities/registry/fields';
import type { Ability, Limits } from '@/lib/utils/abilities/schema';
import { moduleVocab } from '@/lib/utils/rules/systems/vocab';

const LIMIT_FIELD_NAMES = [
    'perBattle',
    'perRound',
    'perTurn',
    'cooldownRounds',
    'chance',
] as const;

const TARGET_SIDES = ['enemy', 'ally', 'any', 'allyOrSelf'] as const;

const isButtonAbility = ({ trigger }: Ability) =>
    trigger.event === 'bonusAction' || trigger.event === 'action';

export type LimitFieldsProps = Pick<
    AbilitySectionProps,
    'ability' | 'path' | 'onChange'
>;

function UsageFields({ ability, path, onChange }: LimitFieldsProps) {
    const t = useTranslations('abilities.limits');

    const { classColumns } = useAbilityEditor();

    const limitFields: readonly LocalizedFieldMeta[] = LIMIT_FIELD_NAMES.map(
        (name) => ({ name, label: t(name), input: 'number', optional: true })
    );

    const restOptions = [
        { value: 'short', label: t('restShort') },
        { value: 'long', label: t('restLong') },
    ];

    const setRest = (patch: RestLimitPatch) =>
        onChange(setRestLimit(ability, patch));

    return (
        <>
            {limitFields.map((f) => (
                <FieldRenderer
                    key={f.name}
                    meta={f}
                    path={`${path}.limits.${f.name}`}
                    value={ability.limits?.[f.name as keyof Limits]}
                    onChange={(v) =>
                        onChange(setLimit(ability, f.name as keyof Limits, v))
                    }
                />
            ))}
            <FieldRenderer
                meta={{
                    name: 'perRestKind',
                    label: t('rest'),
                    input: 'select',
                    options: restOptions,
                    optional: true,
                }}
                path={`${path}.limits.perRest.rest`}
                value={ability.limits?.perRest?.rest}
                onChange={(v) => setRest({ rest: v as string | undefined })}
            />
            {classColumns ? (
                <div className="col-span-3 space-y-1">
                    <span className="text-xs text-muted-foreground">
                        {t('restUses')}
                    </span>
                    <FlatField
                        id={`${path}.limits.perRest.uses`}
                        meta={{
                            name: 'perRestUses',
                            label: t('uses'),
                            input: 'flat',
                            optional: true,
                        }}
                        value={ability.limits?.perRest?.uses as never}
                        onChange={(v) => setRest({ uses: v as never })}
                    />
                </div>
            ) : (
                <FieldRenderer
                    meta={{
                        name: 'perRestUses',
                        label: t('uses'),
                        input: 'number',
                        optional: true,
                    }}
                    path={`${path}.limits.perRest.uses`}
                    value={ability.limits?.perRest?.uses as number | undefined}
                    onChange={(v) => setRest({ uses: v as number | undefined })}
                />
            )}
        </>
    );
}

function StackAndTargetFields({ ability, path, onChange }: LimitFieldsProps) {
    const t = useTranslations('abilities.limits');

    const ts = useTranslations('spellEditor');

    const sideLabel = (side: (typeof TARGET_SIDES)[number]) => {
        if (side === 'any') return ts('basic.reactionOn.any');

        if (side === 'allyOrSelf')
            return `${ts('basic.reactionOn.self')} / ${ts('power.sides.ally')}`;

        return ts(`power.sides.${side}`);
    };

    const setTop = (name: Parameters<typeof setStackField>[1], v: unknown) =>
        onChange(setStackField(ability, name, v));

    const isButton = isButtonAbility(ability);

    return (
        <>
            <FieldRenderer
                meta={{
                    name: 'stackable',
                    label: t('stackable'),
                    input: 'toggle',
                    optional: true,
                }}
                path={`${path}.stackable`}
                value={ability.stackable}
                onChange={(v) => setTop('stackable', v)}
            />
            {ability.stackable && (
                <FieldRenderer
                    meta={{
                        name: 'maxStacks',
                        label: t('maxStacks'),
                        input: 'number',
                        optional: true,
                    }}
                    path={`${path}.maxStacks`}
                    value={ability.maxStacks}
                    onChange={(v) => setTop('maxStacks', v)}
                />
            )}
            {isButton && (
                <FieldRenderer
                    meta={{
                        name: 'maxTargets',
                        label: t('maxTargets'),
                        input: 'number',
                        optional: true,
                    }}
                    path={`${path}.maxTargets`}
                    value={ability.maxTargets}
                    onChange={(v) => setTop('maxTargets', v)}
                />
            )}
            {isButton && (
                <FieldRenderer
                    meta={{
                        name: 'targetSide',
                        label: ts('power.side'),
                        input: 'select',
                        optional: true,
                        options: TARGET_SIDES.map((value) => ({
                            value,
                            label: sideLabel(value),
                        })),
                    }}
                    path={`${path}.targetSide`}
                    value={ability.targetSide}
                    onChange={(v) => setTop('targetSide', v)}
                />
            )}
            {ability.trigger.event === 'action' && (
                <FieldRenderer
                    meta={{
                        name: 'legendaryCost',
                        label: t('legendaryCost'),
                        input: 'number',
                        optional: true,
                    }}
                    path={`${path}.limits.legendaryCost`}
                    value={ability.limits?.legendaryCost}
                    onChange={(v) =>
                        onChange(setLimit(ability, 'legendaryCost', v))
                    }
                />
            )}
        </>
    );
}

export function LimitsSection({
    ability,
    path,
    onChange,
    state,
}: AbilitySectionProps) {
    const t = useTranslations('abilities.limits');

    if (ability.trigger.event === 'passive') {
        return (
            <SectionShell
                path={path}
                part="limits"
                title={t('title')}
                state={state}
                className="space-y-1"
            >
                <p className="text-xs text-muted-foreground">{t('passive')}</p>
            </SectionShell>
        );
    }

    const fields = { ability, path, onChange };

    return (
        <SectionShell
            path={path}
            part="limits"
            title={t('title')}
            state={state}
            add={{
                onClick:
                    !state.open && !state.summary ? state.onToggle : undefined,
                label: t('add'),
            }}
        >
            <div className="grid grid-cols-6 items-end gap-2 [&>*]:min-w-0">
                <UsageFields {...fields} />
                {isButtonAbility(ability) && <LimitPoolFields {...fields} />}
            </div>
            {moduleVocab('abilityLimitFlags')
                .filter(
                    (flag) =>
                        !flag.needsActionTrigger ||
                        ability.trigger.event === 'action'
                )
                .map((flag) => (
                    <Label
                        variant="plain"
                        key={flag.id}
                        className="flex items-center gap-2 text-xs text-muted-foreground"
                    >
                        <Checkbox
                            aria-label={t(flag.id as Parameters<typeof t>[0])}
                            checked={
                                !!ability.limits?.[flag.id as keyof Limits]
                            }
                            onCheckedChange={(on) =>
                                onChange(
                                    setLimit(
                                        ability,
                                        flag.id as keyof Limits,
                                        on === true ? true : undefined
                                    )
                                )
                            }
                        />
                        {t(flag.id as Parameters<typeof t>[0])}
                    </Label>
                ))}
            <div className="grid grid-cols-6 items-end gap-2 [&>*]:min-w-0">
                <StackAndTargetFields {...fields} />
            </div>
        </SectionShell>
    );
}
