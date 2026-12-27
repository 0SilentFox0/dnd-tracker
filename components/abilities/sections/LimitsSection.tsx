'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import type { AbilitySectionProps } from '../editor/AbilityPanel';
import { useAbilityEditor } from '../editor/editor-context';
import { FieldRenderer } from '../fields/FieldRenderer';
import { FlatField } from '../fields/FlatField';
import { LimitPoolFields } from './LimitPoolFields';
import { SectionShell } from './SectionShell';

import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    type RestLimitPatch,
    setLimit,
    setRestLimit,
    setStackField,
} from '@/lib/utils/abilities/editor-limits';
import type { LocalizedFieldMeta } from '@/lib/utils/abilities/registry/fields';
import type { Ability, Limits } from '@/lib/utils/abilities/schema';
import { actionAmountShown } from '@/lib/utils/rules/action-budgets/amount-shown';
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

/** A limit stored before the rules changed stays on screen until it is removed */
function useOfferedLimits({ limits }: Ability) {
    const { foreignLimits, offers } = useAbilityComposition(
        useAbilityEditor().campaignId
    );

    const isStored = (name: string) =>
        limits?.[name as keyof Limits] !== undefined;

    return {
        isOffered: (name: string) =>
            (!foreignLimits.has(name) && offers(name)) || isStored(name),
        hasLeftover: [...foreignLimits].some(isStored),
    };
}

function LeftoverNote({ ability }: Pick<LimitFieldsProps, 'ability'>) {
    const t = useTranslator('abilityEditor');

    const { hasLeftover } = useOfferedLimits(ability);

    return hasLeftover ? (
        <p className="text-xs text-muted-foreground">{t('fields.foreignLimit')}</p>
    ) : null;
}

function RestFields({ ability, path, onChange }: LimitFieldsProps) {
    const t = useTranslations('abilities.limits');

    const { classColumns } = useAbilityEditor();

    const restOptions = [
        { value: 'short', label: t('restShort') },
        { value: 'long', label: t('restLong') },
    ];

    const stored = ability.limits?.perRest?.rest;

    // emptied uses remove the limit; the picked rest is kept for the number typed next
    const [kept, setKept] = useState(stored);

    if (stored && stored !== kept) setKept(stored);

    const setRest = (patch: RestLimitPatch) =>
        onChange(setRestLimit(ability, patch));

    const setUses = (uses: RestLimitPatch['uses']) =>
        setRest(stored || !kept ? { uses } : { uses, rest: kept });

    return (
        <>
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
                onChange={(v) => {
                    setKept(undefined);
                    setRest({ rest: v as string | undefined });
                }}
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
                        value={ability.limits?.perRest?.uses}
                        onChange={setUses}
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
                    onChange={(v) => setUses(v as number | undefined)}
                />
            )}
        </>
    );
}

function UsageFields({ ability, path, onChange }: LimitFieldsProps) {
    const t = useTranslations('abilities.limits');

    const { isOffered } = useOfferedLimits(ability);

    const limitFields: readonly LocalizedFieldMeta[] = LIMIT_FIELD_NAMES.filter(
        isOffered
    ).map((name) => ({
        name,
        label: t(name),
        input: 'number',
        optional: true,
    }));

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
            {isOffered('perRest') && (
                <RestFields ability={ability} path={path} onChange={onChange} />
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

    const { isOffered } = useOfferedLimits(ability);

    const rules = useCampaignRules(useAbilityEditor().campaignId).data;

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
            {isButton && actionAmountShown(rules, ability.actionAmount) && (
                <FieldRenderer
                    meta={{
                        name: 'actionAmount',
                        label: ts('actionAmount'),
                        input: 'number',
                        optional: true,
                    }}
                    path={`${path}.actionAmount`}
                    value={ability.actionAmount}
                    onChange={(v) => setTop('actionAmount', v)}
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
            {moduleVocab('abilityLimits')
                .filter(
                    ({ id, needsActionTrigger }) =>
                        isOffered(id) &&
                        (!needsActionTrigger ||
                            ability.trigger.event === 'action')
                )
                .map(({ id }) => (
                    <FieldRenderer
                        key={id}
                        meta={{
                            name: id,
                            label: t(id as Parameters<typeof t>[0]),
                            input: 'number',
                            optional: true,
                        }}
                        path={`${path}.limits.${id}`}
                        value={ability.limits?.[id as keyof Limits]}
                        onChange={(v) =>
                            onChange(setLimit(ability, id as keyof Limits, v))
                        }
                    />
                ))}
        </>
    );
}

function LimitFlag({
    id,
    ability,
    onChange,
}: LimitFieldsProps & { id: string }) {
    const t = useTranslations('abilities.limits');

    const label = t(id as Parameters<typeof t>[0]);

    return (
        <Label
            variant="plain"
            className="flex items-center gap-2 text-xs text-muted-foreground"
        >
            <Checkbox
                aria-label={label}
                checked={!!ability.limits?.[id as keyof Limits]}
                onCheckedChange={(on) =>
                    onChange(
                        setLimit(
                            ability,
                            id as keyof Limits,
                            on === true ? true : undefined
                        )
                    )
                }
            />
            {label}
        </Label>
    );
}

export function LimitsSection({
    ability,
    path,
    onChange,
    state,
}: AbilitySectionProps) {
    const t = useTranslations('abilities.limits');

    const { isOffered } = useOfferedLimits(ability);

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
                        isOffered(flag.id) &&
                        (!flag.needsActionTrigger ||
                            ability.trigger.event === 'action')
                )
                .map((flag) => (
                    <LimitFlag key={flag.id} id={flag.id} {...fields} />
                ))}
            {ability.limits?.perTurn !== undefined && (
                <LimitFlag id="untilOwnTurn" {...fields} />
            )}
            <div className="grid grid-cols-6 items-end gap-2 [&>*]:min-w-0">
                <StackAndTargetFields {...fields} />
            </div>
            <LeftoverNote ability={ability} />
        </SectionShell>
    );
}
