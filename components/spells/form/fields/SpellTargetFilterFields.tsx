'use client';

import { useErrorsUnder } from '@/components/abilities/editor/editor-context';
import { FieldErrors } from '@/components/abilities/editor/FieldErrors';
import { Button } from '@/components/ui/button';
import { CommaListInput } from '@/components/ui/comma-list-input';
import { Disclosure } from '@/components/ui/disclosure';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import { MONSTER_SIZES } from '@/lib/constants/monster';
import { useTranslator } from '@/lib/i18n/use-translator';
import { cn } from '@/lib/utils';
import { clamp } from '@/lib/utils/common/clamp';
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

function OptionalNumber({
    id,
    value,
    max,
    onCommit,
}: {
    id: string;
    value: number | undefined;
    max: number;
    onCommit: (v: number | undefined) => void;
}) {
    return (
        <Input
            id={id}
            key={value ?? ''}
            inputMode="decimal"
            className="w-24"
            defaultValue={value ?? ''}
            onBlur={(e) => {
                const raw = e.target.value.trim();

                const n = Number(raw);

                if (raw === '') return onCommit(undefined);

                if (Number.isFinite(n)) onCommit(clamp(n, 0, max));
            }}
        />
    );
}

interface SpellTargetFilterFieldsProps {
    value: SpellTargetFilter | undefined;
    onChange: (next: SpellTargetFilter | undefined) => void;
    idPrefix?: string;
    listsOnly?: boolean;
}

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
                <div>
                    <Label htmlFor={`${idPrefix}-max-cr`}>{tf('maxCr')}</Label>
                    <OptionalNumber
                        id={`${idPrefix}-max-cr`}
                        max={30}
                        value={value?.maxCr}
                        onCommit={(v) => set('maxCr', v)}
                    />
                </div>
                <div>
                    <Label htmlFor={`${idPrefix}-max-cr-level`}>
                        {tf('maxCrPerLevel')}
                    </Label>
                    <OptionalNumber
                        id={`${idPrefix}-max-cr-level`}
                        max={5}
                        value={value?.maxCrPerLevel}
                        onCommit={(v) => set('maxCrPerLevel', v)}
                    />
                </div>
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
                <SwitchField
                    id={`${idPrefix}-los`}
                    className="col-span-2"
                    label={tf('requiresLineOfSight')}
                    checked={!!value?.requiresLineOfSight}
                    onCheckedChange={(on) =>
                        set('requiresLineOfSight', on ? true : undefined)
                    }
                />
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
