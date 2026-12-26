'use client';

import { useTranslations } from 'next-intl';

import {
    SAVE_ABILITY_KEYS,
    SAVE_ON_SUCCESS_KEYS,
} from '../../spell-form-defaults';
import { labelOptions } from '../label-options';
import { SaveImmunityFields } from './SaveImmunityFields';
import { SaveModeRows } from './SaveModeRows';

import { useErrorsUnder } from '@/components/abilities/editor/editor-context';
import { FieldErrors } from '@/components/abilities/editor/FieldErrors';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import type { AbilityKey } from '@/lib/constants/abilities';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { SaveResolution } from '@/lib/utils/spells/editor/target-filter';

export interface SaveFieldsProps {
    resolution: SaveResolution;
    onChange: (resolution: SaveResolution) => void;
    id: (name: string) => string;
}

export function SaveFields({ resolution, onChange, id }: SaveFieldsProps) {
    const t = useTranslator();

    const tp = useTranslations('spellEditor.power');

    const errors = useErrorsUnder('resolution');

    return (
        <>
            <div>
                <Label htmlFor={id('save-ability')}>{tp('saveAbility')}</Label>
                <SelectField
                    id={id('save-ability')}
                    value={resolution.ability}
                    onValueChange={(ability) =>
                        onChange({
                            ...resolution,
                            ability: ability as AbilityKey,
                        })
                    }
                    placeholder={tp('saveAbility')}
                    options={SAVE_ABILITY_KEYS.map((k) => ({
                        value: k,
                        label: t(`gameTerms.abilities.${k}.label`),
                    }))}
                />
            </div>
            <div>
                <Label htmlFor={id('save-on-success')}>{tp('onSuccess')}</Label>
                <SelectField
                    id={id('save-on-success')}
                    value={resolution.onSuccess}
                    onValueChange={(onSuccess) =>
                        onChange({
                            ...resolution,
                            onSuccess: onSuccess as 'half' | 'none',
                        })
                    }
                    placeholder={tp('onSuccess')}
                    options={labelOptions(
                        t,
                        SAVE_ON_SUCCESS_KEYS,
                        'spells.saveOnSuccess'
                    )}
                />
            </div>
            <SwitchField
                id={id('save-breath')}
                className="col-span-2"
                label={tp('breathWeapon')}
                checked={!!resolution.tags?.includes('breath')}
                onCheckedChange={(on) => {
                    const { tags: _t, ...rest } = resolution;

                    onChange(on ? { ...rest, tags: ['breath'] } : rest);
                }}
            />
            <SaveImmunityFields
                resolution={resolution}
                onChange={onChange}
                id={id}
            />
            <SaveModeRows resolution={resolution} onChange={onChange} id={id} />
            <div className="col-span-2">
                <FieldErrors errors={errors} testId="field-errors-resolution" />
            </div>
        </>
    );
}
