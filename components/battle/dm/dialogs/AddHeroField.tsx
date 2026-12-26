import { useTranslations } from 'next-intl';

import { LabeledField } from './LabeledField';

import { SelectField } from '@/components/ui/select-field';

export function AddHeroField({
    characters,
    value,
    onChange,
}: {
    characters: Array<{ id: string; name: string }>;
    value: string;
    onChange: (id: string) => void;
}) {
    const t = useTranslations('battleDm.addParticipant');

    return (
        <LabeledField label={t('hero')}>
            {(label) => (
                <SelectField
                    aria-label={label}
                    triggerClassName="w-full"
                    value={value}
                    onValueChange={onChange}
                    placeholder={
                        characters.length > 0 ? t('pickHero') : t('noHeroLeft')
                    }
                    options={characters.map((c) => ({
                        value: c.id,
                        label: c.name,
                    }))}
                />
            )}
        </LabeledField>
    );
}
