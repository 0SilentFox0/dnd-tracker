import { useTranslations } from 'next-intl';

import { LabeledNumberInput } from '@/components/ui/labeled-input';
import { useTranslator } from '@/lib/hooks/systems-kit';
import { translateIssue } from '@/lib/utils/battle/kit';
import type { SheetTotal } from '@/types/characters/sheet';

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
            <LabeledNumberInput
                id="armorClass"
                label={t('armorClass')}
                labelClassName="text-xs leading-tight"
                min={0}
                emptyValue={10}
                value={armorClass}
                onChange={onChange}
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
