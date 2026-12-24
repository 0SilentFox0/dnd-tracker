'use client';

import { useTranslations } from 'next-intl';

import type { SpellFormFieldsProps } from './SpellFormBasicFields';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import {
    SPELL_EXECUTION_MODES,
    type SpellExecutionMode,
} from '@/lib/utils/spells/model/execution';

export function SpellExecutionField({
    formData,
    setFormData,
}: SpellFormFieldsProps) {
    const t = useTranslations('spellEditor.body.execution');

    return (
        <div>
            <Label htmlFor="spell-execution-mode">{t('label')}</Label>
            <SelectField
                id="spell-execution-mode"
                value={formData.executionMode ?? 'native'}
                onValueChange={(v) =>
                    setFormData({
                        ...formData,
                        executionMode: v as SpellExecutionMode,
                    })
                }
                options={SPELL_EXECUTION_MODES.map((mode) => ({
                    value: mode,
                    label: t(mode),
                }))}
            />
            <p className="mt-1 text-sm text-muted-foreground">{t('hint')}</p>
        </div>
    );
}
