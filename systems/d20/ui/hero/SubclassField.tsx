'use client';

import { useTranslations } from 'next-intl';

import type { ClassPathFieldProps } from '@/components/systems/types';
import { LabeledInput } from '@/components/ui/labeled-input';

export function SubclassField({
    basicInfo: { data, set },
    containerClassName,
}: ClassPathFieldProps) {
    const t = useTranslations('characters.form.basic');

    return (
        <LabeledInput
            id="subclass"
            label={t('subclass')}
            value={data.subclass || ''}
            onChange={(e) => set('subclass', e.target.value)}
            placeholder={t('subclassPlaceholder')}
            containerClassName={containerClassName}
            className="w-full"
        />
    );
}
