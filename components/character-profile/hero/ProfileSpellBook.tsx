'use client';

import { useTranslations } from 'next-intl';

import { UtilityCastButton } from './UtilityCastButton';

import { HUD_SURFACE } from '@/components/hud';
import { SpellBookPages } from '@/components/spells/book/SpellBookPages';
import { SpellDetail } from '@/components/spells/book/SpellDetail';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useSpellBrowser } from '@/lib/hooks/characters';
import { DESKTOP_QUERY, useMediaQuery } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import { castableOutOfCombat } from '@/lib/utils/spells/model/execution';
import type { BookSpell } from '@/types/content/spells';

export function ProfileSpellBook({
    spells,
    slots,
    hideSlots,
    prices,
    open,
    onOpenChange,
}: {
    spells: BookSpell[];
    slots: { level: number; count: number }[];
    hideSlots?: boolean;
    /** By spell id, where the campaign's own payment has an amount to name */
    prices?: Record<string, string>;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const t = useTranslations('characterProfile.spellBook');

    const book = useSpellBrowser(spells, slots);

    const wide = useMediaQuery(DESKTOP_QUERY);

    const preview =
        book.selected ?? (wide ? book.byLevel[book.level]?.[0] : null) ?? null;

    const showDetail = !!book.selected;

    const price = preview && prices?.[preview.id];

    return (
        <ResponsiveDialog
            open={open}
            onOpenChange={onOpenChange}
            title={t('title')}
            size="lg"
            className={cn(
                HUD_SURFACE,
                'spellbook-dialog max-w-[1200px] border-none p-2.5 shadow-2xl'
            )}
        >
            <SpellBookPages
                byLevel={book.byLevel}
                page={{
                    level: book.level,
                    slotOf: book.slotOf,
                    hideSlots,
                    onLevel: book.setLevel,
                }}
                pick={{
                    pickedId: preview?.id ?? null,
                    onPick: book.pick,
                    badgeOf: (spell) => prices?.[spell.id],
                }}
                layout={{
                    wide,
                    showDetail,
                    back: { label: t('back'), run: book.back },
                }}
                detail={
                    preview && (
                        <>
                            <SpellDetail spell={preview}>
                                {price && (
                                    <p
                                        data-spell-price
                                        className="mt-3 text-base font-semibold"
                                    >
                                        {price}
                                    </p>
                                )}
                            </SpellDetail>
                            {castableOutOfCombat(preview) && (
                                <UtilityCastButton
                                    key={preview.id}
                                    spell={preview}
                                />
                            )}
                        </>
                    )
                }
            />
        </ResponsiveDialog>
    );
}
