'use client';

import { useTranslations } from 'next-intl';

import { SearchInput } from '@/components/common/fields/SearchInput';

export function RulesTocFilter({
    value,
    onChange,
}: {
    value: string;
    onChange: (value: string) => void;
}) {
    const t = useTranslations('rulesBuilder.page');

    return (
        <SearchInput
            value={value}
            onChange={onChange}
            label={t('filter')}
            placeholder={t('filter')}
            className="w-full sm:w-72"
        />
    );
}
