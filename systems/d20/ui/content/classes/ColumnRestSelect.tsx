'use client';

import { useTranslations } from 'next-intl';

import { HUD_SELECT_TRIGGER_CLASS } from '@/components/hud/form';
import { SelectField } from '@/components/ui/select-field';

export function ColumnRestSelect({
    index,
    value,
    onChange,
}: {
    index: number;
    value: 'short' | 'long';
    onChange: (rest: 'short' | 'long') => void;
}) {
    const t = useTranslations('classes');

    return (
        <SelectField
            aria-label={t('columns.restLabel', { n: index + 1 })}
            triggerClassName={`${HUD_SELECT_TRIGGER_CLASS} w-auto`}
            value={value}
            onValueChange={(rest) => onChange(rest as 'short' | 'long')}
            options={[
                { value: 'short', label: t('columns.restShort') },
                { value: 'long', label: t('columns.restLong') },
            ]}
        />
    );
}
