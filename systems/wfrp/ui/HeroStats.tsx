'use client';

import { useTranslations } from 'next-intl';

import { useProfile } from '@/components/character-profile/ProfileContext';
import { SHEET_SLOT } from '@/systems/wfrp/rules/slots';

export function HeroStats() {
    const { sheet } = useProfile();

    const t = useTranslations('characterProfile.hero');

    const tc = useTranslations('wfrpCorruption.chip');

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
        ...(block.corruption
            ? [
                  {
                      key: 'corruption',
                      label: tc('label'),
                      short: tc('short'),
                      value: `${block.corruption.points}/${block.corruption.threshold}`,
                  },
              ]
            : []),
    ];

    return (
        <dl className="col-span-full grid grid-cols-3 gap-y-3 px-2 py-4 lg:grid-cols-6">
            {stats.map((s) => (
                <div
                    key={s.key}
                    aria-label={s.label}
                    className="min-w-0 border-l border-hud-rule px-4 first:border-l-0 max-lg:nth-[4]:border-l-0"
                >
                    <dd className="hud-num truncate text-2xl leading-none text-hud-ink">
                        {s.value}
                    </dd>
                    <dt className="hud-label mt-1.5">{s.short}</dt>
                </div>
            ))}
        </dl>
    );
}
