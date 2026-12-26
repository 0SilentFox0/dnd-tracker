'use client';

import { useContext } from 'react';
import { useTranslations } from 'next-intl';

import type { AbilitySectionProps } from '../editor/AbilityPanel';
import { useAbilityEditor, useFieldErrors } from '../editor/editor-context';
import { FieldErrors } from '../editor/FieldErrors';
import { FieldRenderer } from '../fields/FieldRenderer';
import { ForeignSaveNote } from '../fields/ForeignSaveNote';
import { useScaleDefaults } from '../fields/scale-options';
import { SectionShell } from './SectionShell';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { MechanicScopeContext } from '@/lib/hooks/abilities';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { changeTriggerEvent } from '@/lib/utils/abilities/editor';
import { getAtPath, setAtPath } from '@/lib/utils/abilities/editor-paths';
import {
    TRIGGER_GROUPS,
    triggerDefinition,
    triggerOptions,
} from '@/lib/utils/abilities/registry/triggers';
import type { Trigger, TriggerEvent } from '@/lib/utils/abilities/schema';
import { eventAllowsCheck } from '@/lib/utils/abilities/schema/effects/check-triggers';
import { hasCheck } from '@/lib/utils/abilities/schema/effects/nested-effects';

export function TriggerSection({
    ability,
    path,
    onChange,
    state,
}: AbilitySectionProps) {
    const t = useTranslations('abilities.trigger');

    const tr = useTranslator('abilityRegistry');

    const te = useTranslator('abilityEditor');

    const { campaignId, grantContext } = useAbilityEditor();

    const { offers } = useAbilityComposition(campaignId);

    const withScale = useScaleDefaults();

    const checkOnly =
        useContext(MechanicScopeContext) && hasCheck(ability.effects);

    const groups = TRIGGER_GROUPS.map((group) => ({
        label: te(`triggerGroups.${group}`),
        options: triggerOptions(group, ability.trigger.event)
            .filter(
                (event) =>
                    event === ability.trigger.event ||
                    (offers(event) &&
                        (!checkOnly || eventAllowsCheck(event)) &&
                        (event !== 'effectExpired' || grantContext))
            )
            .map((event) => ({
                value: event,
                label: tr(`triggers.${event}.label`),
            })),
    })).filter((g) => g.options.length);

    const fields = triggerDefinition(ability.trigger.event)?.fields ?? [];

    const errors = useFieldErrors(`${path}.trigger`);

    return (
        <SectionShell path={path} part="when" title={t('title')} state={state}>
            <div className="space-y-1">
                <Label
                    htmlFor={`${path}.trigger.event`}
                    className="text-xs text-muted-foreground"
                >
                    {t('event')}
                </Label>
                <SelectField
                    id={`${path}.trigger.event`}
                    value={ability.trigger.event}
                    groups={groups}
                    onValueChange={(event) =>
                        onChange(
                            withScale(
                                changeTriggerEvent(
                                    ability,
                                    event as TriggerEvent
                                )
                            )
                        )
                    }
                />
            </div>
            <p className="text-xs text-muted-foreground">
                {tr(`triggers.${ability.trigger.event}.hint`)}
            </p>
            <div className="grid grid-cols-6 items-end gap-2 [&>*]:min-w-0">
                {fields.map((f) => (
                    <FieldRenderer
                        key={f.name}
                        meta={f}
                        owner={`triggers.${ability.trigger.event}`}
                        path={`${path}.trigger.${f.name}`}
                        value={getAtPath(ability.trigger, f.name)}
                        onChange={(v) =>
                            onChange({
                                ...ability,
                                trigger: setAtPath(
                                    ability.trigger,
                                    f.name,
                                    v
                                ) as Trigger,
                            })
                        }
                    />
                ))}
            </div>
            <ForeignSaveNote value={ability.trigger} />
            <FieldErrors errors={errors} />
        </SectionShell>
    );
}
