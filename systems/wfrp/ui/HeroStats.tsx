'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { HeroStatTile } from './HeroStatTile';

import { useProfile } from '@/components/character-profile/ProfileContext';
import { SHEET_SLOT } from '@/systems/wfrp/rules/slots';

/** `children` are the tiles a group adds at the end of the line */
export function HeroStats({ children }: { children?: ReactNode }) {
    const { sheet } = useProfile();

    const t = useTranslations('characterProfile.hero');

    const tg = useTranslations('gameTerms');

    const block = SHEET_SLOT.read(sheet.systemSlot);

    if (!block) return null;

    const yd = tg('distanceUnit.yd');

    const stats = [
        {
            key: 'wounds',
            label: t('wounds'),
            short: t('short.wounds'),
            value: String(block.wounds.max),
        },
        {
            key: 'move',
            label: t('move'),
            short: t('short.move'),
            value: `${block.move.walkYd}/${block.move.runYd} ${yd}`,
        },
        {
            key: 'fate',
            label: t('fate'),
            short: t('short.fate'),
            value: `${block.fateLeft ?? block.fate}/${block.fate}`,
        },
        {
            key: 'fortune',
            label: t('fortune'),
            short: t('short.fortune'),
            value: `${block.fortune}/${block.fortuneMax ?? block.fortune}`,
        },
        {
            key: 'sin',
            label: t('sin'),
            short: t('short.sin'),
            value: String(block.sin),
        },
    ];

    return (
        <dl className="col-span-full grid grid-cols-3 gap-y-3 px-2 py-4 lg:grid-cols-6">
            {stats.map(({ key, ...tile }) => (
                <HeroStatTile key={key} {...tile} />
            ))}
            {children}
        </dl>
    );
}
