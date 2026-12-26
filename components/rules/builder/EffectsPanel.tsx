'use client';

import { Check, Minus } from 'lucide-react';

import { useRulesBuilder } from './builder-context';
import { RULES_FRAME_CLASS, RULES_TITLE_CLASS } from './frame';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import { cn } from '@/lib/utils';

interface EffectRow {
    key: string;
    label: string;
    value: boolean | number;
    inactive: boolean;
}

/** Current on/off and numeric values of the shown sections; string items are skipped (their labels need option texts); with `enabled: false` the other items are shown as inactive */
export function useEffectRows(sectionKeys: readonly string[]) {
    const t = useTranslator('rules');

    const { active, form, labelOf } = useRulesBuilder();

    return sectionKeys
        .map((section) => {
            const bucket: unknown = Reflect.get(form.data, section);

            const off =
                typeof bucket === 'object' &&
                bucket !== null &&
                Reflect.get(bucket, 'enabled') === false;

            const rows: EffectRow[] = Object.keys(
                active[section]?.items ?? {}
            ).flatMap((item) => {
                const value: unknown =
                    typeof bucket === 'object' && bucket
                        ? Reflect.get(bucket, item)
                        : undefined;

                const key = `sections.${section}.${item}`;

                return (typeof value === 'boolean' ||
                    typeof value === 'number') &&
                    t.has(key)
                    ? [
                          {
                              key,
                              label: t(key),
                              value,
                              inactive: off && item !== 'enabled',
                          },
                      ]
                    : [];
            });

            return { section, title: labelOf(section), rows };
        })
        .filter(({ rows }) => rows.length > 0);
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
            className={cn(RULES_FRAME_CLASS, 'space-y-3 p-4', className)}
            data-slot="rules-effects"
        >
            <h2 className={cn(RULES_TITLE_CLASS, 'text-xl')}>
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
