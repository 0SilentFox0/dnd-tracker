'use client';

import { useTranslations } from 'next-intl';

import { SpellAimPanel } from './spellbook/SpellAimPanel';
import { SpellCastDialog } from './spellbook/SpellCastDialog';
import { SpellDetailPage } from './spellbook/SpellDetailPage';

import { CasterMagicPool } from '@/components/battle/magic/CasterMagicPool';
import { HUD_SURFACE, HudButton } from '@/components/hud';
import { SpellBookPages } from '@/components/spells/book/SpellBookPages';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import type { useSpellBook } from '@/lib/hooks/battle';
import { DESKTOP_QUERY, useMediaQuery } from '@/lib/hooks/common';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';
import { canGoBack } from '@/lib/utils/battle/flows';
import type { LogLine } from '@/types/text';

type Book = ReturnType<typeof useSpellBook>;

export function SpellBook({ book }: { book: Book }) {
    const tw = useTranslations('battleWizards.spell.book');

    const tc = useTranslations('common.actions');

    const text = useText();

    const { state, view, actions } = book;

    const { byLevel, selected } = view;

    const wide = useMediaQuery(DESKTOP_QUERY);

    const open =
        !view.autoPicking && (state.step === 'book' || state.step === 'spell');

    const showDetail = state.step === 'spell';

    return (
        <>
            {view.mapTargeting && selected && (
                <SpellAimPanel book={book} spellName={selected.name} />
            )}
            <SpellCastDialog book={book} />
            <ResponsiveDialog
                open={open}
                onOpenChange={(o) => !o && actions.close()}
                title={showDetail && !wide ? `← ${tw('toList')}` : tw('title')}
                size="lg"
                className={cn(
                    HUD_SURFACE,
                    'spellbook-dialog max-w-[980px] border-none p-2.5 shadow-2xl'
                )}
            >
                <CasterMagicPool
                    participant={view.caster}
                    className="mr-11 px-1"
                />
                <SpellBookPages
                    byLevel={byLevel}
                    page={{
                        level: state.level,
                        slotOf: view.slotLeft,
                        hideSlots: view.magic || view.layered,
                        onLevel: actions.setLevel,
                    }}
                    pick={{
                        pickedId: state.pick?.spellId ?? null,
                        onPick: actions.pick,
                        formulaOf: view.formulaOf,
                        badgeOf: (s) =>
                            [
                                view.grantLabel(s),
                                view.priceTag(s),
                                view.wideningOf(s)?.badge,
                            ]
                                .filter(Boolean)
                                .map((l) => text(l as LogLine))
                                .join(' · ') || undefined,
                    }}
                    layout={{ wide, showDetail }}
                    detail={
                        selected ? (
                            <SpellDetailPage book={book} selected={selected} />
                        ) : null
                    }
                />
                {showDetail && !wide && canGoBack(state) && (
                    <HudButton
                        type="button"
                        onClick={actions.back}
                        className="spell-book spell-book-accent hud-sc mt-2 h-10 w-full text-sm"
                    >
                        ← {tc('back')}
                    </HudButton>
                )}
            </ResponsiveDialog>
        </>
    );
}
