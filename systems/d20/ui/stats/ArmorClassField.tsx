import { useTranslations } from 'next-intl';

import { LabeledInput } from '@/components/ui/labeled-input';
import { translateIssue } from '@/lib/i18n/translate-issue';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { SheetTotal } from '@/types/characters';

export const intOr = (v: string, fallback: number) => {
    const n = parseInt(v, 10);

    return Number.isNaN(n) ? fallback : n;
};

export function ArmorClassField({
    classArmor,
    armorClass,
    onChange,
}: {
    classArmor?: SheetTotal | null;
    armorClass: number;
    onChange: (value: number) => void;
}) {
    const t = useTranslations('characters.stats');

    const tr = useTranslator();

    if (classArmor === undefined) {
        return (
            <LabeledInput
                id="armorClass"
                label={t('armorClass')}
                labelClassName="text-xs leading-tight"
                type="number"
                min="0"
                value={armorClass}
                onChange={(e) => onChange(intOr(e.target.value, 10))}
                containerClassName="w-full min-w-0"
                className="w-full"
            />
        );
    }

    return (
        <div className="col-span-full space-y-1">
            <span className="text-xs leading-tight text-hud-muted">
                {t('armorClass')}
            </span>
            {classArmor === null ? (
                <p className="text-sm">{t('classArmorHint')}</p>
            ) : (
                <>
                    <p className="text-lg font-bold">{classArmor.total}</p>
                    <ul className="text-xs text-hud-muted">
                        {classArmor.lines.map((l) => (
                            <li
                                key={`${l.label}-${l.value}`}
                            >{`${translateIssue(tr, { message: l.label, params: l.params })} ${l.value}`}</li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
}
