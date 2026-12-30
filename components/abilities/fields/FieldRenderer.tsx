'use client';

import { AmountField } from './AmountField';
import { CastValueField } from './CastValueField';
import { DistanceDiceField } from './DistanceDiceField';
import { DurationField } from './DurationField';
import { EscapeDcField } from './EscapeDcField';
import { FlatField } from './FlatField';
import { MatchField } from './MatchField';
import { MultiSelectField } from './MultiSelectField';
import { NumberField } from './NumberField';
import { NumberListField } from './NumberListField';
import { SaveAbilityField } from './SaveAbilityField';
import { SaveEndsField } from './SaveEndsField';
import { ScaleSelectField } from './ScaleSelectField';
import { SelectInput } from './SelectInput';
import { SpellPickerField } from './SpellPickerField';
import { SpellSchoolField } from './SpellSchoolField';
import { StatSelect } from './StatSelect';
import { TextField } from './TextField';
import { ToggleField } from './ToggleField';
import { UnitPickerField } from './UnitPickerField';

import { useErrorsUnder } from '@/components/abilities/editor/editor-context';
import { FieldErrors } from '@/components/abilities/editor/FieldErrors';
import { localizeField } from '@/components/abilities/fields/registry-labels';
import { Label } from '@/components/ui/label';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type {
    FieldMeta,
    LocalizedFieldMeta,
} from '@/lib/utils/abilities/registry/fields';
import { TARGET_KEYS } from '@/lib/utils/abilities/registry/labels';

export interface FieldProps<V = unknown> {
    id: string;
    value: V;
    onChange: (v: V | undefined) => void;
    meta: LocalizedFieldMeta;
}

interface FieldRendererProps {
    meta: FieldMeta | LocalizedFieldMeta;
    value: unknown;
    onChange: (v: unknown) => void;
    path: string;
    /** Registry key of the effect/flag/trigger/condition the field belongs to; omitted when `meta` is already translated. */
    owner?: string;
}

export function FieldRenderer({
    meta: rawMeta,
    value,
    onChange,
    path,
    owner,
}: FieldRendererProps) {
    const tr = useTranslator('abilityRegistry');

    const te = useTranslator('abilityEditor');

    const errors = useErrorsUnder(path);

    const meta = owner
        ? localizeField(tr, te, owner, rawMeta)
        : (rawMeta as LocalizedFieldMeta);

    const targetOptions = TARGET_KEYS.map((value) => ({
        value,
        label: tr(`targets.${value}`),
    }));

    // each field takes its own value type, picked by `meta.input` at run time
    const props = { id: path, value: value as never, onChange, meta };

    if (owner === 'flags.spellTargeting' && meta.name === 'school') {
        return (
            <div className="col-span-3 min-w-0 space-y-1">
                <Label htmlFor={path} className="text-xs text-muted-foreground">
                    {meta.label}
                </Label>
                <SpellSchoolField {...props} />
                <FieldErrors errors={errors} testId={`field-errors-${path}`} />
            </div>
        );
    }

    const input = (() => {
        if (owner === 'effects.modifyStat' && meta.name === 'stat')
            return <StatSelect {...props} />;

        switch (meta.input) {
            case 'number':
                return <NumberField {...props} />;
            case 'text':
            case 'strings':
                return <TextField {...props} />;
            case 'select':
                return meta.numeric ? (
                    <SelectInput
                        {...props}
                        value={String(value ?? '') as never}
                        onChange={(v) =>
                            onChange(v === undefined ? undefined : Number(v))
                        }
                    />
                ) : (
                    <SelectInput {...props} />
                );
            case 'target':
                return (
                    <SelectInput
                        {...props}
                        meta={{
                            ...meta,
                            options: targetOptions,
                            optional: true,
                        }}
                    />
                );
            case 'multiselect':
                return <MultiSelectField {...props} />;
            case 'toggle':
                return <ToggleField {...props} />;
            case 'amount':
                return <AmountField {...props} />;
            case 'flat':
                return <FlatField {...props} />;
            case 'castValue':
                return <CastValueField {...props} />;
            case 'duration':
                return <DurationField {...props} />;
            case 'numberList':
                return <NumberListField {...props} />;
            case 'distanceDice':
                return <DistanceDiceField {...props} />;
            case 'spells':
                return <SpellPickerField {...props} />;
            case 'saveEnds':
                return <SaveEndsField {...props} />;
            case 'escapeDc':
                return <EscapeDcField {...props} />;
            case 'saveAbility':
                return <SaveAbilityField {...props} />;
            case 'match':
                return <MatchField {...props} />;
            case 'scale':
                return <ScaleSelectField {...props} />;
            case 'unit':
                return <UnitPickerField {...props} />;
            default:
                return null;
        }
    })();

    const compact = meta.input === 'number' || meta.input === 'duration';

    return (
        <div
            className={
                compact
                    ? 'col-span-2 flex flex-col justify-end space-y-1'
                    : 'col-span-3 space-y-1'
            }
        >
            <Label
                htmlFor={path}
                className={
                    compact
                        ? 'text-xs leading-tight text-muted-foreground'
                        : 'text-xs text-muted-foreground'
                }
            >
                {meta.label}
            </Label>
            {input}
            <FieldErrors errors={errors} testId={`field-errors-${path}`} />
        </div>
    );
}
