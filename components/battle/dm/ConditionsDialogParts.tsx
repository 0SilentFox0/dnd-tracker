'use client';

import { useTranslations } from 'next-intl';

import { OptionButton } from '@/components/hud/OptionButton';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { CONDITION_LIMITS } from '@/lib/constants/battle';
import { MAX_EXHAUSTION } from '@/lib/constants/exhaustion';
import type { useConditionsForm } from '@/lib/hooks/battle';
import { dynamicTextRef } from '@/lib/i18n/text-ref';
import { useFormatDuration } from '@/lib/i18n/use-duration';
import { useText } from '@/lib/i18n/use-text';
import { effectName } from '@/lib/utils/battle/common/terms';
import {
    conditionEffects,
    type ConditionKey,
} from '@/lib/utils/battle/conditions';
import type { Ruleset } from '@/lib/utils/rules';
import type { RuleSystemConditionSet } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

export type FormModel = ReturnType<typeof useConditionsForm>;

interface FieldsProps {
    values: FormModel['values'];
    set: FormModel['set'];
}

export function CurrentConditions({
    participant,
    pending,
    onRemove,
}: {
    participant: BattleParticipant;
    pending?: boolean;
    onRemove: (key: ConditionKey) => void;
}) {
    const t = useTranslations('battleDm.conditions');

    const formatDuration = useFormatDuration();

    const text = useText();

    const current = conditionEffects(participant);

    if (current.length === 0) return null;

    return (
        <div className="space-y-1 pb-2">
            <div className="text-xs text-[var(--hud-muted)]">
                {t('current')}
            </div>
            {current.map(({ key, effect }) => (
                <div
                    key={effect.id}
                    className="flex items-center justify-between gap-2 text-sm"
                >
                    <span>
                        {text(effectName(effect))}
                        {effect.permanent
                            ? ''
                            : t('roundsLeft', {
                                  duration: formatDuration(effect.duration),
                              })}
                    </span>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={pending}
                        onClick={() => onRemove(key)}
                    >
                        {t('remove')}
                    </Button>
                </div>
            ))}
        </div>
    );
}

export function ConditionPicker({
    standard,
    custom,
    selected,
    onSelect,
}: {
    standard: Pick<RuleSystemConditionSet, 'keys' | 'labelKey'>;
    custom: NonNullable<Ruleset['conditions']['custom']>;
    selected: string;
    onSelect: (key: ConditionKey) => void;
}) {
    const t = useTranslations('battleDm.conditions');

    const text = useText();

    return (
        <div
            className="grid grid-cols-1 gap-1 sm:grid-cols-2"
            role="radiogroup"
            aria-label={t('state')}
        >
            {standard.keys.map((key) => (
                <OptionButton
                    key={key}
                    role="radio"
                    checked={selected === key}
                    onClick={() => onSelect(key)}
                    text={{
                        title: text(
                            dynamicTextRef(`${standard.labelKey(key)}.label`)
                        ),
                        note: text(
                            dynamicTextRef(
                                `${standard.labelKey(key)}.description`
                            )
                        ),
                    }}
                />
            ))}
            {custom.map((c) => (
                <OptionButton
                    key={c.key}
                    role="radio"
                    checked={selected === c.key}
                    onClick={() => onSelect(c.key as ConditionKey)}
                    text={{ title: c.name, note: c.description }}
                />
            ))}
        </div>
    );
}

export function DurationFields({ values, set }: FieldsProps) {
    const t = useTranslations('battleDm.conditions');

    return (
        <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
                <Label htmlFor="condition-rounds">{t('rounds')}</Label>
                <Input
                    id="condition-rounds"
                    type="number"
                    min={1}
                    max={CONDITION_LIMITS.rounds}
                    value={values.rounds}
                    onChange={(e) => set.rounds(e.target.value)}
                />
            </div>
            {values.selected === 'exhaustion' && (
                <div className="space-y-1">
                    <Label htmlFor="condition-levels">{t('levels')}</Label>
                    <Input
                        id="condition-levels"
                        type="number"
                        min={1}
                        max={MAX_EXHAUSTION}
                        value={values.levels}
                        onChange={(e) => set.levels(e.target.value)}
                    />
                </div>
            )}
        </div>
    );
}

export function SaveEndsFields({ values, set }: FieldsProps) {
    const t = useTranslations('battleDm.conditions');

    const tAbility = useTranslations('gameTerms.abilities');

    const abilityOptions = ABILITY_KEYS.map((value) => ({
        value,
        label: tAbility(`${value}.label`),
    }));

    return (
        <div className="space-y-2">
            <Label variant="plain" className="flex items-center gap-2 text-sm">
                <Checkbox
                    checked={values.saveOn}
                    onCheckedChange={(on) => set.saveOn(on === true)}
                />
                {t('saveEnds')}
            </Label>
            {values.saveOn && (
                <div className="grid grid-cols-2 gap-3">
                    <SelectField
                        aria-label={t('ability')}
                        value={values.saveAbility}
                        options={abilityOptions}
                        onValueChange={(v) => set.saveAbility(v as AbilityKey)}
                    />
                    <Input
                        aria-label={t('dc')}
                        type="number"
                        min={1}
                        max={CONDITION_LIMITS.dc}
                        value={values.saveDc}
                        onChange={(e) => set.saveDc(e.target.value)}
                    />
                </div>
            )}
        </div>
    );
}
