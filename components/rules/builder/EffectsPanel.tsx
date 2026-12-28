'use client';

import { Check, Minus } from 'lucide-react';

import { useRulesBuilder } from './builder-context';

import { ART_FRAME_CLASS, ART_TITLE_CLASS } from '@/components/hud/art-card-classes';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { cn } from '@/lib/utils';
import { settingRows } from '@/lib/utils/rules/builder/setting-rows';

export function useEffectRows(sectionKeys: readonly string[]) {
    const t = useTranslator('rules');

    const { active, form, labelOf } = useRulesBuilder();

    const sections = Object.fromEntries(
        sectionKeys.flatMap((key) =>
            active[key] ? [[key, active[key]]] : []
        )
    );

    return settingRows(form.data, sections, t).map(({ section, rows }) => ({
        section,
        title: labelOf(section),
        rows,
    }));
}

export function EffectsPanel({
    sections,
    className,
}: {
    sections: ReturnType<typeof useEffectRows>;
    className?: string;
}) {
    const t = useTranslator('rulesBuilder');

    return (
        <aside
            className={cn(ART_FRAME_CLASS, 'space-y-3 p-4', className)}
            data-slot="rules-effects"
        >
            <h2 className={cn(ART_TITLE_CLASS, 'text-xl')}>
                {t('builder.effects')}
            </h2>
            {sections.map(({ section, title, rows }) => (
                <section key={section} className="space-y-1.5">
                    {sections.length > 1 && (
                        <h3 className="text-sm tracking-wide text-hud-muted uppercase">
                            {title}
                        </h3>
                    )}
                    <ul className="space-y-2 text-base">
                        {rows.map(({ key, label, value, inactive }) => (
                            <li
                                key={key}
                                className={cn(
                                    'flex items-start gap-2',
                                    value === false || inactive
                                        ? 'text-hud-muted'
                                        : 'text-hud-ink'
                                )}
                            >
                                {value === false || inactive ? (
                                    <Minus
                                        aria-hidden
                                        className="mt-0.5 size-4 shrink-0"
                                    />
                                ) : (
                                    <Check
                                        aria-hidden
                                        className="mt-0.5 size-4 shrink-0 text-hud-accent-fg"
                                    />
                                )}
                                <span className="min-w-0 flex-1">{label}</span>
                                {typeof value === 'number' && (
                                    <span className="font-[family-name:var(--font-num)] text-hud-ink tabular-nums">
                                        {value}
                                    </span>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </aside>
    );
}
