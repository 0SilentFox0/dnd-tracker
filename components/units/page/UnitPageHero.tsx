'use client';

import { useTranslations } from 'next-intl';

import { HexBadge } from '@/components/common/badges';
import { useAlignmentLabel } from '@/lib/hooks/characters';
import { useCreatureTypeLabel } from '@/lib/i18n/use-creature-type';
import { cn } from '@/lib/utils';
import { signed } from '@/lib/utils/common/format';
import type { UnitPageModel } from '@/lib/utils/units/page-model';

function StatBox({ label, value }: { label: string; value: string | number }) {
    return (
        <div className="ds-inset min-w-0 rounded-lg p-3 text-center">
            <p className="hud-label truncate">{label}</p>
            <p className="hud-num hud-stat text-3xl leading-tight text-hud-ink">
                {value}
            </p>
        </div>
    );
}

export function UnitPageHero({
    model,
    lead,
}: {
    model: UnitPageModel;
    lead?: string | null;
}) {
    const t = useTranslations('units.view');

    const tc = useTranslations('units.card.stats');

    const tg = useTranslations('gameTerms');

    const creatureTypeLabel = useCreatureTypeLabel();

    const alignmentLabel = useAlignmentLabel();

    const { card, alignment } = model;

    const { creatureType, size } = card.typeLine;

    const subtitle = [
        [
            size ? tg(`monster.sizes.${size}`) : null,
            creatureType ? creatureTypeLabel(creatureType) : null,
        ]
            .filter(Boolean)
            .join(' '),
        alignment ? alignmentLabel(alignment) : null,
    ]
        .filter(Boolean)
        .join(' · ');

    return (
        <>
            <header className="flex min-w-0 items-start justify-between gap-4">
                <div className="min-w-0">
                    <h1 className="hud-sc text-3xl break-words text-hud-ink sm:text-4xl">
                        {card.name}
                    </h1>
                    {subtitle && (
                        <p className="text-base break-words text-hud-muted">
                            {subtitle}
                        </p>
                    )}
                </div>
                {card.stats.cr !== null && (
                    <HexBadge
                        value={card.stats.cr}
                        label={`${tc('cr')} ${card.stats.cr}`}
                        tone="accent"
                        caption={{ text: tc('cr'), below: true }}
                        className="size-16 shrink-0"
                    />
                )}
            </header>
            {lead && <p className="text-base break-words text-hud-ink">{lead}</p>}
            <div className="grid grid-cols-3 gap-3">
                <StatBox label={t('stats.ac')} value={card.ac} />
                <StatBox label={t('stats.hp')} value={card.hp} />
                <StatBox label={t('stats.speed')} value={card.stats.speed} />
            </div>
            <ul
                aria-label={t('abilities')}
                className="grid grid-cols-3 gap-2 sm:grid-cols-6"
            >
                {card.abilities.map(a => (
                    <li
                        key={a.key}
                        className="ds-inset flex flex-col items-center rounded-lg px-1 py-2"
                    >
                        <span className="hud-label">
                            {tg(`abilities.${a.key}.short`)}
                        </span>
                        <span
                            className={cn(
                                'hud-num hud-stat text-xl leading-tight',
                                a.high ? 'text-hud-accent-fg' : 'text-hud-ink'
                            )}
                        >
                            {a.score}
                        </span>
                        <span className="hud-num text-sm text-hud-muted">
                            {signed(a.mod)}
                        </span>
                    </li>
                ))}
            </ul>
        </>
    );
}
