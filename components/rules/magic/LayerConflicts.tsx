'use client';

import { useTranslations } from 'next-intl';
import { TriangleAlert } from 'lucide-react';

import { useText } from '@/lib/i18n/react/use-text';
import type { LayerConflict } from '@/lib/utils/rules/magic-layers/conflicts';

export function LayerConflicts({
    conflicts,
}: {
    conflicts: readonly LayerConflict[];
}) {
    const t = useTranslations('rulesBuilder.magic.conflicts');

    const text = useText();

    if (conflicts.length === 0) return null;

    return (
        <div className="rounded-lg px-3 py-2 text-sm text-hud-ink shadow-[inset_0_0_0_1px_var(--color-hud-edge)]">
            <p className="hud-sc text-hud-soft">{t('title')}</p>
            <ul className="space-y-1">
                {conflicts.map((c) => (
                    <li key={c.code} className="flex gap-2">
                        <TriangleAlert
                            aria-hidden
                            className="mt-0.5 size-4 shrink-0 text-hud-accent-fg"
                        />
                        {t(c.code, {
                            names: c.names?.map(text).join(', ') ?? '',
                        })}
                    </li>
                ))}
            </ul>
        </div>
    );
}
