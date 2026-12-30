'use client';

import { type ReactNode, useMemo } from 'react';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';

import { HudPill } from '@/components/hud/page';
import { ScenarioRichText } from '@/components/scenario/page/ScenarioRichText';
import { SpellBattlePreview } from '@/components/spells/preview/SpellBattlePreview';
import { SpellIcon } from '@/components/spells/SpellIcon';
import { spellSchoolColor } from '@/lib/constants/spells/spells';
import { useCastingTimeText, useSpellLabels } from '@/lib/hooks/spells';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { cn } from '@/lib/utils';
import { markdownToDoc } from '@/lib/utils/scenario/markdown/parse';
import {
    anyBattleMapEffectsOf,
    isUtilitySpell,
    worldTravelOf,
} from '@/lib/utils/spells/model/execution';
import type { BookSpell } from '@/types/content/spells';

function SpellFacts({
    spell,
    formula,
}: {
    spell: BookSpell;
    formula?: string;
}) {
    const t = useTranslations('spells.book');

    const labels = useSpellLabels();

    const castingText = useCastingTimeText();

    const rows = [
        ...(formula === ''
            ? []
            : [
                  [
                      t('power'),
                      formula ??
                          (spell.dice
                              ? t('baseDice', { dice: spell.dice })
                              : '—'),
                  ],
              ]),
        [
            t('target'),
            spell.targeting ? labels.targeting(spell.targeting) : '—',
        ],
        [
            t('check'),
            spell.resolution
                ? labels.resolution(spell.resolution)
                : labels.resolution({ kind: 'auto' }),
        ],
        [t('cost'), labels.cost(spell.cost ?? 'action')],
        ...(spell.casting?.text
            ? [[t('time'), castingText(spell.casting.text)]]
            : []),
    ];

    return (
        <div
            data-keep
            className="sb-keep sb-facts spell-book-border mt-4 grid grid-cols-2 border-t"
        >
            {rows.map(([a, b]) => (
                <div
                    key={a}
                    className="spell-book-border flex min-h-12 min-w-0 flex-col justify-center border-b py-1 odd:border-r odd:pr-3 even:pl-3"
                >
                    <span className="spell-book-muted text-base italic">
                        {a}
                    </span>
                    <span className="text-base">{b}</span>
                </div>
            ))}
        </div>
    );
}

export function SpellDetail({
    spell,
    formula,
    children,
}: {
    spell: BookSpell;
    formula?: string;
    children?: ReactNode;
}) {
    const t = useTranslations('spells.book');

    const tg = useTranslator('gameTerms');

    const locale = useLocale();

    const campaignId = useParams<{ id?: string }>()?.id ?? '';

    const description = useMemo(
        () => markdownToDoc(spell.description ?? ''),
        [spell.description]
    );

    const effectsOf = { effects: spell.spellEffects ?? [] };

    const dropCap =
        'first-letter:float-left first-letter:pt-1 first-letter:pr-1.5 first-letter:font-[family-name:var(--font-hud-sc)] first-letter:text-[52px] first-letter:leading-[44px]';

    return (
        <>
            <div className="sb-keep sb-spell-head flex items-center gap-4">
                <span className="spell-book-border spell-book-accent flex size-16 items-center justify-center border bg-[color-mix(in_srgb,var(--book-accent,#7a2a1f)_10%,transparent)]">
                    <SpellIcon
                        spell={spell}
                        size={44}
                        iconClassName="size-10"
                    />
                </span>
                <div>
                    <div className="hud-sc text-2xl leading-[30px] font-bold">
                        {spell.name}
                    </div>
                    <div className="spell-book-muted text-base italic">
                        {t('schoolAndLevel', {
                            school: spell.spellGroup?.name ?? t('noSchool'),
                            level: tg(
                                `spellLevels.${spell.level}`
                            ).toLocaleLowerCase(locale),
                        })}
                    </div>
                </div>
            </div>
            {spell.executionMode === 'manual' && (
                <p role="status">{t('manual')}</p>
            )}
            {isUtilitySpell(spell) && (
                <HudPill tone="meta">{t('utility')}</HudPill>
            )}
            {!worldTravelOf(effectsOf) &&
                anyBattleMapEffectsOf(effectsOf).length > 0 && (
                    <HudPill tone="meta">{t('mapOnly')}</HudPill>
                )}
            {spell.description && (
                <div
                    className={cn(
                        'sb-desc mt-4 space-y-2 border-l-4 pl-4 text-xl leading-7 font-medium italic',
                        dropCap
                    )}
                    style={{
                        borderColor: spellSchoolColor(spell.spellGroup),
                        color: 'var(--book-ink, #3b2716)',
                    }}
                >
                    <ScenarioRichText
                        doc={description}
                        campaignId={campaignId}
                    />
                </div>
            )}
            {spell.executionMode !== 'manual' && (
                <SpellFacts spell={spell} formula={formula} />
            )}
            {spell.appearanceDescription && (
                <p
                    className={cn(
                        'spell-book-accent mt-5 text-lg leading-6',
                        !spell.description && dropCap
                    )}
                >
                    {spell.appearanceDescription}
                </p>
            )}
            {spell.executionMode !== 'manual' && !isUtilitySpell(spell) && (
                <div data-keep className="sb-keep clear-left mt-4">
                    <SpellBattlePreview
                        key={spell.id}
                        spell={{
                            id: spell.id,
                            name: spell.name,
                            level: spell.level,
                            groupId: spell.spellGroup?.id ?? null,
                            fx: spell.fx,
                            rules: spell,
                        }}
                        variant="book"
                    />
                </div>
            )}
            {children}
        </>
    );
}
