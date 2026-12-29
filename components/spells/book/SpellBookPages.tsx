'use client';

import { type ReactNode, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { BookOpen } from 'lucide-react';

import './spell-book.css';
import { BookSpread } from '@/components/common/book/BookSpread';
import { HudPill } from '@/components/hud/page';
import { ScenarioRichText } from '@/components/scenario/page/ScenarioRichText';
import { LevelBookmarks } from '@/components/spells/book/LevelBookmarks';
import { SpellDetailPages } from '@/components/spells/book/SpellDetailPages';
import { SpellListPage } from '@/components/spells/book/SpellListPage';
import { SpellBattlePreview } from '@/components/spells/preview/SpellBattlePreview';
import { SpellIcon } from '@/components/spells/SpellIcon';
import { spellSchoolColor } from '@/lib/constants/spells/spells';
import { useColumnPages } from '@/lib/hooks/common';
import {
    useCastingTimeText,
    useSchoolFilter,
    useSpellBookTurns,
    useSpellLabels,
    useSpellPages,
} from '@/lib/hooks/spells';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { cn } from '@/lib/utils';
import { markdownToDoc } from '@/lib/utils/scenario/markdown/parse';
import {
    anyBattleMapEffectsOf,
    isUtilitySpell,
    worldTravelOf,
} from '@/lib/utils/spells/model/execution';
import type { BookSpell } from '@/types/content/spells';

export interface SpellBookPagesProps {
    byLevel: Record<number, BookSpell[]>;
    page: {
        level: number;
        slotOf: (level: number) => number;
        hideSlots?: boolean;
        onLevel: (level: number) => void;
    };
    pick: {
        pickedId: string | null;
        onPick: (spell: BookSpell) => void;
        formulaOf?: (spell: BookSpell) => string;
        badgeOf?: (spell: BookSpell) => string | undefined;
    };
    layout: {
        wide: boolean;
        showDetail: boolean;
        /** One page only: the way from the spell back to the list */
        back?: { label: string; run: () => void };
    };
    detail: ReactNode;
    turnMs?: number;
}

export function SpellBookPages({
    byLevel,
    page,
    pick,
    layout,
    detail,
    turnMs,
}: SpellBookPagesProps) {
    const t = useTranslations('spells.book');

    const { level, slotOf, hideSlots, onLevel } = page;

    const { wide, showDetail, back } = layout;

    const filter = useSchoolFilter(byLevel, level);

    const [listRoom, setListRoom] = useState({ height: 0, width: 0 });

    const list = useSpellPages(filter.shown, {
        room: listRoom,
        wide,
        headings: filter.isAll,
        resetKey: `${level}:${filter.school}`,
    });

    const { setFlow, ...columns } = useColumnPages(
        `${level}:${pick.pickedId ?? ''}`
    );

    const { rootRef, bookRef, ...turns } = useSpellBookTurns({
        list,
        detail: columns,
        level: { current: level, set: onLevel },
        school: {
            current: filter.school,
            all: filter.schools,
            set: filter.setSchool,
        },
        pick: pick.onPick,
        layout: { wide, showDetail, back: back?.run },
        turnMs,
    });

    const detailShown = wide || showDetail;

    const listPage = (
        <SpellListPage
            level={level}
            filter={filter}
            rows={list.rows}
            metrics={list.metrics}
            pick={{ ...pick, onPick: turns.toSpell }}
            onSchool={turns.toSchool}
            onRoom={setListRoom}
        />
    );

    const detailPage = detail ? (
        <SpellDetailPages
            flowRef={setFlow}
            columns={columns}
            back={
                !wide && showDetail && back && turns.leave
                    ? { label: back.label, run: turns.leave }
                    : undefined
            }
        >
            {detail}
        </SpellDetailPages>
    ) : (
        <div className="spell-book spell-book-muted flex h-full items-center justify-center italic">
            {t('pick')}
        </div>
    );

    const listNumber = pageNumber(list);

    const detailNumber = detail ? pageNumber(columns) : undefined;

    return (
        <div ref={rootRef} className="sb" data-vaul-no-drag>
            <LevelBookmarks
                level={level}
                slotOf={slotOf}
                hideSlots={hideSlots}
                onLevel={turns.toLevel}
            />
            <BookSpread
                bookRef={bookRef}
                className="sb-book"
                left={wide || !showDetail ? listPage : detailPage}
                right={wide ? detailPage : undefined}
                numbers={{
                    left: wide || !showDetail ? listNumber : detailNumber,
                    right: detailShown ? detailNumber : undefined,
                }}
                turning={{
                    back: turns.back,
                    forward: turns.forward,
                    labels: {
                        back: t('previousPage'),
                        forward: t('nextPage'),
                    },
                }}
            />
        </div>
    );
}

const pageNumber = ({ page, pages }: { page: number; pages: number }) =>
    pages > 1 ? `${page + 1} / ${pages}` : page + 1;

export function EmptySpellBook({ text }: { text: string }) {
    const t = useTranslations('spells.book');

    return (
        <div className="ds-panel flex min-h-56 flex-col items-center justify-center gap-3 rounded-xl px-6 py-10 text-center">
            <BookOpen aria-hidden className="size-10 text-hud-accent-fg" />
            <h3 className="hud-title text-xl text-hud-ink">{t('title')}</h3>
            <p className="max-w-md text-base text-hud-muted">{text}</p>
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

    const labels = useSpellLabels();

    const castingText = useCastingTimeText();

    const campaignId = useParams<{ id?: string }>()?.id ?? '';

    const description = useMemo(
        () => markdownToDoc(spell.description ?? ''),
        [spell.description]
    );

    const effectsOf = { effects: spell.spellEffects ?? [] };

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
        ...(spell.casting?.text ? [[t('time'), castingText(spell.casting.text)]] : []),
    ];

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
