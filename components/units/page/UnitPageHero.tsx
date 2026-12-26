'use client';

import { useTranslations } from 'next-intl';

import { HexBadge } from '@/components/common/badges';
import { useAlignmentLabel } from '@/lib/hooks/characters';
import { useCreatureTypeLabel } from '@/lib/i18n/react/use-creature-type';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';
import { signed } from '@/lib/utils/common/format/format';
import type { UnitPageModel } from '@/lib/utils/units/view/page-model';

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

const BOX_COLUMNS = ['', 'grid-cols-1', 'grid-cols-2', 'grid-cols-3'];

function Scores({ scores }: Pick<UnitPageModel['card'], 'scores'>) {
    const t = useTranslations('units.view');

    const text = useText();

    if (scores.length === 0) return null;

    return (
        <ul
            aria-label={t('abilities')}
            className={cn(
                'grid gap-2',
                scores.length > 6 ? 'grid-cols-5' : 'grid-cols-3 sm:grid-cols-6'
            )}
        >
            {scores.map(({ key, short, value, mod, high }) => (
                <li
                    key={key}
                    className="ds-inset flex flex-col items-center rounded-lg px-1 py-2"
                >
                    <span className={cn('hud-label', mod === undefined && 'normal-case')}>
                        {text(short)}
                    </span>
                    <span
                        className={cn(
                            'hud-num hud-stat text-xl leading-tight',
                            high ? 'text-hud-accent-fg' : 'text-hud-ink'
                        )}
                    >
                        {value}
                    </span>
                    {mod !== undefined && (
                        <span className="hud-num text-base text-hud-muted">
                            {signed(mod)}
                        </span>
                    )}
                </li>
            ))}
        </ul>
    );
}

export function UnitPageHero({ model }: { model: UnitPageModel }) {
    const t = useTranslations('units.view');

    const tc = useTranslations('units.card.stats');

    const tg = useTranslations('gameTerms');

    const creatureTypeLabel = useCreatureTypeLabel();

    const alignmentLabel = useAlignmentLabel();

    const text = useText();

    const { card, alignment } = model;

    const boxes = [
        card.ac !== null && { label: t('stats.ac'), value: card.ac },
        {
            label: card.hpName ? text(card.hpName) : t('stats.hp'),
            value: card.hp,
        },
        card.stats.speed !== null && {
            label: t('stats.speed'),
            value: card.stats.speed,
        },
        card.move && { label: text(card.move.label), value: card.move.value },
    ].filter((box) => !!box);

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
                        <p className="text-lg break-words text-hud-muted">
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
            <div className={cn('grid', BOX_COLUMNS[boxes.length], 'gap-3')}>
                {boxes.map((box) => (
                    <StatBox key={box.label} {...box} />
                ))}
            </div>
            <Scores scores={card.scores} />
        </>
    );
}
