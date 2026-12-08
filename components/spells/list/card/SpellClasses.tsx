'use client';

import { useTranslations } from 'next-intl';
import { GraduationCap } from 'lucide-react';

export function SpellClasses({ classes }: { classes: string[] }) {
    const t = useTranslations('spells.card');

    if (!classes.length) return null;

    return (
        <div className="space-y-1">
            <h4 className="hud-label">{t('classes')}</h4>
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
                {classes.map((name) => (
                    <li
                        key={name}
                        className="inline-flex items-center gap-1.5 text-xs text-hud-muted"
                    >
                        <GraduationCap aria-hidden className="size-4 shrink-0" />
                        {name}
                    </li>
                ))}
            </ul>
        </div>
    );
}
