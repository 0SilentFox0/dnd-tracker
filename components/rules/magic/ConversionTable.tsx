'use client';

import { ArrowRight } from 'lucide-react';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import type {
    ConvertedHeroRow,
    MagicConversion,
    ReserveView,
} from '@/types/magic-conversion';

function useReserveText() {
    const t = useTranslator('rulesBuilder');

    return (view: ReserveView): string => {
        switch (view.kind) {
            case 'none':
                return t('magic.convert.noReserve');
            case 'mana':
                return `${view.name || t('magic.manaDefaultName')} ${view.left} / ${view.max}`;
            case 'charges':
                return `${t('magic.pay.charges.label')}: ${view.left} / ${view.max}`;
            default: {
                const rows = view.rows.map(({ level, left, max, apart }) => {
                    const own = `${level}: ${left}/${max}`;

                    return apart ? `${t('magic.convert.apart')} ${own}` : own;
                });

                return `${t(`magic.convert.${view.kind}`)}: ${rows.join(' · ')}`;
            }
        }
    };
}

function HeroRow({ hero }: { hero: ConvertedHeroRow }) {
    const t = useTranslator('rulesBuilder');

    const text = useReserveText();

    return (
        <li className="space-y-1 py-2">
            <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-hud-ink">
                <span>{t('magic.convert.hero', { name: hero.name, level: hero.level })}</span>
                {hero.exact && (
                    <span className="text-sm text-hud-muted">{t('magic.convert.exact')}</span>
                )}
            </p>
            <div className="grid gap-1 text-sm tabular-nums sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-3">
                <span className="text-hud-muted">{text(hero.before)}</span>
                <ArrowRight
                    aria-hidden
                    className="size-4 rotate-90 text-hud-muted sm:rotate-0"
                />
                <span className="text-hud-ink">{text(hero.after)}</span>
            </div>
            {!!hero.prepared?.length && (
                <p className="text-sm text-hud-muted">
                    {t('magic.convert.prepared', {
                        spells: hero.prepared
                            .map((p) => `${p.spell} ×${p.count}`)
                            .join(', '),
                    })}
                </p>
            )}
        </li>
    );
}

export function ConversionTable({
    conversion,
}: {
    conversion: MagicConversion;
}) {
    const t = useTranslator('rulesBuilder');

    const empty = conversion.heroes.length === 0 && conversion.idle === 0;

    return (
        <div className="space-y-2">
            {!conversion.persists && (
                <p className="text-hud-muted">
                    {t('magic.convert.everyBattle')}
                </p>
            )}
            {empty && conversion.persists && (
                <p className="text-hud-muted">{t('magic.convert.nothing')}</p>
            )}
            <ul className="divide-y divide-hud-rule">
                {conversion.heroes.map((hero) => (
                    <HeroRow key={hero.characterId} hero={hero} />
                ))}
            </ul>
            {conversion.idle > 0 && (
                <p className="text-sm text-hud-muted">
                    {t('magic.convert.idle', { count: conversion.idle })}
                </p>
            )}
        </div>
    );
}
