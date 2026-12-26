'use client';

import { useTranslations } from 'next-intl';

import { IconChip } from '@/components/common/entity/IconChip';
import { classIcon } from '@/lib/constants/content/class-icons';

export function SpellClasses({ classes }: { classes: string[] }) {
    const t = useTranslations('spells.card');

    if (!classes.length) return null;

    return (
        <div className="space-y-2 border-t border-hud-faint-deco/40 pt-3">
            <h4 className="hud-label">{t('classes')}</h4>
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
                {classes.map((name) => (
                    <li key={name}>
                        <IconChip icon={classIcon(name)} label={name} />
                    </li>
                ))}
            </ul>
        </div>
    );
}
