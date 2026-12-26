'use client';

import { useTranslations } from 'next-intl';
import { Swords, Target } from 'lucide-react';

import { signed } from '@/lib/utils/common/format/format';
import type { UnitCardModel } from '@/lib/utils/units/view/card-model';

export function UnitActionRows({
    actions,
}: {
    actions: UnitCardModel['actions'];
}) {
    const t = useTranslations('units.card.sections');

    if (!actions.length) return null;

    return (
        <section className="space-y-1.5">
            <h4 className="hud-label">{t('actions')}</h4>
            <ul className="space-y-1.5">
                {actions.map((a, i) => {
                    const Icon = a.kind === 'ranged' ? Target : Swords;

                    return (
                        <li key={i} className="flex items-center gap-2 text-base">
                            <Icon aria-hidden className="size-5 shrink-0 text-hud-muted" />
                            <span className="min-w-0 truncate text-hud-ink">
                                {a.name}
                                {a.range && (
                                    <span className="ml-1 text-xs text-hud-muted">
                                        {a.range}
                                    </span>
                                )}
                            </span>
                            <span
                                aria-hidden
                                className="min-w-4 flex-1 border-t border-hud-faint-deco/40"
                            />
                            <span className="hud-num shrink-0 text-xs text-hud-muted">
                                {signed(a.toHit)} · {a.damage}
                            </span>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
