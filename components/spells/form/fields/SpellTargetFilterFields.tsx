'use client';

import { useErrorsUnder } from '@/components/abilities/editor/editor-context';
import { FieldErrors } from '@/components/abilities/editor/FieldErrors';
import { Button } from '@/components/ui/button';
import { CommaListInput } from '@/components/ui/comma-list-input';
import { Disclosure } from '@/components/ui/disclosure';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import { MONSTER_SIZES } from '@/lib/constants/content/monster';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { cn } from '@/lib/utils';
import { setFilterField } from '@/lib/utils/spells/editor/target-filter';
import {
    GRAPPLED_BY_CASTER,
    type SpellTargetFilter,
} from '@/lib/utils/spells/model/schema';

const FILTER_CONDITIONS = [
    GRAPPLED_BY_CASTER,
    'blinded',
    'charmed',
    'frightened',
    'grappled',
    'incapacitated',
    'paralyzed',
    'poisoned',
    'prone',
    'restrained',
    'stunned',
    'unconscious',
] as const;

const MAX_CR = { maxCr: 30, maxCrPerLevel: 5 } as const;

const MAX_CR_ID = { maxCr: 'max-cr', maxCrPerLevel: 'max-cr-level' } as const;

interface SpellTargetFilterFieldsProps {
    value: SpellTargetFilter | undefined;
    onChange: (next: SpellTargetFilter | undefined) => void;
    idPrefix?: string;
    listsOnly?: boolean;
}

const SWITCHES = [
    ['requiresLineOfSight', 'los'],
    ['unarmored', 'unarmored'],
] as const;

export function SpellTargetFilterFields({
    value,
    onChange,
    idPrefix = 'filter',
    listsOnly = false,
}: SpellTargetFilterFieldsProps) {
    const t = useTranslator();

    const errors = useErrorsUnder('targeting.filter');

    const tf = (key: string) => t(`spellEditor.filter.${key}`);

    const set = <K extends keyof SpellTargetFilter>(
        key: K,
        next: SpellTargetFilter[K] | undefined
    ) => onChange(setFilterField(value, key, next));

    const setSize = (bound: 'min' | 'max', size: string) => {
        const sizes = { ...value?.sizes };

        if (size) sizes[bound] = size as (typeof MONSTER_SIZES)[number];
        else delete sizes[bound];

        set('sizes', Object.keys(sizes).length ? sizes : undefined);
    };

    const conditions = value?.conditions ?? [];

    const toggleCondition = (key: string) =>
        set(
            'conditions',
            conditions.includes(key)
                ? conditions.filter((c) => c !== key)
                : [...conditions, key]
        );

    const sizeSelect = (bound: 'min' | 'max') => (
        <div>
            <Label htmlFor={`${idPrefix}-size-${bound}`}>
                {tf(`size.${bound}`)}
            </Label>
            <SelectField
                id={`${idPrefix}-size-${bound}`}
                value={value?.sizes?.[bound] ?? ''}
                onValueChange={(size) => setSize(bound, size)}
                allowNone
                noneLabel="—"
                options={MONSTER_SIZES.map((s) => ({
                    value: s,
                    label: t(`spellEditor.filter.sizes.${s}`),
                }))}
            />
        </div>
    );

    return (
        <Disclosure
            className="col-span-2"
            triggerClassName="text-xs text-muted-foreground"
            summary={tf('title')}
        >
            <div className="mt-2 grid grid-cols-2 gap-3 [&>*]:min-w-0">
                <div className="col-span-2">
                    <Label htmlFor={`${idPrefix}-creature-types`}>
                        {tf('creatureTypes')}
                    </Label>
                    <CommaListInput
                        id={`${idPrefix}-creature-types`}
                        value={value?.creatureTypes ?? []}
                        onChange={(v) => set('creatureTypes', v)}
                    />
                </div>
                <div className="col-span-2">
                    <Label htmlFor={`${idPrefix}-exclude-types`}>
                        {tf('excludeCreatureTypes')}
                    </Label>
                    <CommaListInput
                        id={`${idPrefix}-exclude-types`}
                        value={value?.excludeCreatureTypes ?? []}
                        onChange={(v) => set('excludeCreatureTypes', v)}
                    />
                </div>
                <div className="col-span-2">
                    <Label htmlFor={`${idPrefix}-tags`}>{tf('tags')}</Label>
                    <CommaListInput
                        id={`${idPrefix}-tags`}
                        value={value?.tags ?? []}
                        onChange={(v) => set('tags', v)}
                    />
                </div>
                {!listsOnly && (
                    <>
                {(['maxCr', 'maxCrPerLevel'] as const).map((key) => (
                    <div key={key}>
                        <Label htmlFor={`${idPrefix}-${MAX_CR_ID[key]}`}>
                            {tf(key)}
                        </Label>
                        <NumberInput
                            id={`${idPrefix}-${MAX_CR_ID[key]}`}
                            className="w-24"
                            decimal
                            min={0}
                            max={MAX_CR[key]}
                            value={value?.[key]}
                            onChange={(v) => set(key, v)}
                        />
                    </div>
                ))}
                {sizeSelect('min')}
                {sizeSelect('max')}
                <div className="col-span-2 flex flex-wrap gap-1">
                    <span className="w-full text-xs text-muted-foreground">
                        {tf('conditions')}
                    </span>
                    {FILTER_CONDITIONS.map((key) => (
                        <Button
                            key={key}
                            type="button"
                            size="sm"
                            variant="outline"
                            className={cn(
                                conditions.includes(key) &&
                                    'border-hud-accent text-hud-accent-fg'
                            )}
                            aria-pressed={conditions.includes(key)}
                            onClick={() => toggleCondition(key)}
                        >
                            {key === GRAPPLED_BY_CASTER
                                ? tf('grappledByCaster')
                                : t(`abilityRegistry.options.condition.${key}`)}
                        </Button>
                    ))}
                </div>
                <SwitchField
                    id={`${idPrefix}-fly`}
                    className="col-span-2"
                    label={tf('movementFly')}
                    checked={value?.movement === 'fly'}
                    onCheckedChange={(on) =>
                        set('movement', on ? 'fly' : undefined)
                    }
                />
                {SWITCHES.map(([key, id]) => (
                    <SwitchField
                        key={key}
                        id={`${idPrefix}-${id}`}
                        className="col-span-2"
                        label={tf(key)}
                        checked={!!value?.[key]}
                        onCheckedChange={(on) =>
                            set(key, on ? true : undefined)
                        }
                    />
                ))}
                    </>
                )}
                {!listsOnly && (
                    <div className="col-span-2">
                        <FieldErrors
                            errors={errors}
                            testId={`field-errors-${idPrefix}`}
                        />
                    </div>
                )}
            </div>
        </Disclosure>
    );
}
