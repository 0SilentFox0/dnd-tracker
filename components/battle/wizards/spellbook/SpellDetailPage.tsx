'use client';

import { useTranslations } from 'next-intl';
import { Swords } from 'lucide-react';

import { CastDeclaration } from './CastDeclaration';

import { HudButton } from '@/components/hud';
import { SpellDetail } from '@/components/spells/book/SpellDetail';
import { SpellPageFooter } from '@/components/spells/book/SpellPageFooter';
import {
    castBlocked,
    preparingCast,
    type useSpellBook,
} from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/react/use-text';
import type { SpellTargetMode } from '@/lib/utils/battle/flows';
import type { BookSpell } from '@/types/content/spells';
import type { LogLine } from '@/types/text';

type Book = ReturnType<typeof useSpellBook>;

const seal =
    'spell-book-seal hud-sc flex h-12 w-full items-center justify-center gap-3 text-lg tracking-[.08em] disabled:opacity-50';

const TARGETS_LABEL: Partial<Record<SpellTargetMode, 'next' | 'template'>> = {
    none: 'next',
    all: 'next',
    template: 'template',
};

/** A longer reason is cut in the footer, so the page says it in full */
const FOOTER_FITS = 80;

const targetsKey = (mode: SpellTargetMode | undefined) =>
    (mode && TARGETS_LABEL[mode]) ?? 'pick';

/** The page of the picked spell: what it says about this cast and the buttons that make it */
export function SpellDetailPage({
    book,
    selected,
}: {
    book: Book;
    selected: BookSpell;
}) {
    const { view } = book;

    const pending =
        view.pendingCast?.spellId === selected.id
            ? view.pendingCast
            : undefined;

    const preparing = preparingCast(view, selected, pending?.remainingRounds);

    return (
        <SpellDetail spell={selected} formula={view.formulaOf(selected)}>
            <CastNotes
                book={book}
                selected={selected}
                pendingRounds={pending?.remainingRounds}
                preparing={preparing}
            />
            <SpellPageFooter>
                <CastActions
                    book={book}
                    selected={selected}
                    pending={!!pending}
                    preparing={preparing}
                />
            </SpellPageFooter>
        </SpellDetail>
    );
}

function CastNotes({
    book: { state, view },
    book,
    selected,
    pendingRounds,
    preparing,
}: {
    book: Book;
    selected: BookSpell;
    pendingRounds: number | undefined;
    preparing: boolean;
}) {
    const tw = useTranslations('battleWizards.spell.book');

    const text = useText();

    const widening = view.wideningOf(selected);

    return (
        <>
            {view.timing?.trigger && (
                <p className="mt-3 text-sm">
                    {tw('reaction', { trigger: view.timing.trigger })}
                </p>
            )}
            {selected.cost === 'long' && (
                <p className="mt-3 text-sm">
                    {tw('castingRounds', {
                        rounds: pendingRounds ?? view.timing?.rounds ?? 0,
                    })}
                </p>
            )}
            {state.error && text(state.error).length > FOOTER_FITS && (
                <p className="text-sm text-red-700">{text(state.error)}</p>
            )}
            {view.grantLabel(selected) && (
                <p className="mt-3 text-sm font-semibold">
                    {text(view.grantLabel(selected) as LogLine)}
                </p>
            )}
            {widening && (
                <p
                    role="note"
                    className="spell-book-widening mt-4 border-l-4 py-2 pr-2 pl-3 text-base font-semibold"
                >
                    {text(widening.note)}
                </p>
            )}
            {state.step === 'spell' && (
                <div className="mt-4">
                    <CastDeclaration book={book} preparing={preparing} />
                </div>
            )}
        </>
    );
}

function CastActions({
    book: { state, view, actions },
    selected,
    pending,
    preparing,
}: {
    book: Book;
    selected: BookSpell;
    pending: boolean;
    preparing: boolean;
}) {
    const tw = useTranslations('battleWizards.spell.book');

    const text = useText();

    const limitLine = view.limitBlock(selected);

    const payBlock = view.payBlock(selected);

    const actionReason = view.actionReason(selected);

    return (
        <>
            <HudButton
                type="button"
                disabled={castBlocked(view, selected)}
                onClick={
                    preparing
                        ? () => void actions.prepareCast()
                        : actions.toTargets
                }
                className={seal}
            >
                <Swords className="size-5" />
                {preparing
                    ? pending
                        ? tw('continueCasting')
                        : tw('startCasting')
                    : tw(`targets.${targetsKey(state.pick?.targetMode)}`)}
            </HudButton>
            {state.error && (
                <p role="alert" className="line-clamp-2 text-xs text-red-700">
                    {text(state.error)}
                </p>
            )}
            {payBlock && (
                <p className="text-xs text-red-700">{text(payBlock)}</p>
            )}
            {actionReason && (
                <p className="text-xs text-red-700">{text(actionReason)}</p>
            )}
            {limitLine && (
                <p className="text-xs text-muted-foreground">
                    {text(limitLine)}
                </p>
            )}
            {view.verbalBlocked(selected) && (
                <p className="text-xs text-muted-foreground">
                    {tw('verbalBlocked')}
                </p>
            )}
            {selected.executionMode !== 'manual' &&
                pending &&
                view.canFastForward &&
                preparing && (
                    <HudButton
                        type="button"
                        className="mt-2 text-sm underline"
                        disabled={view.costUsed(selected)}
                        onClick={actions.completeLong}
                    >
                        {tw('fastForward')}
                    </HudButton>
                )}
            {view.pendingCast && (
                <HudButton
                    type="button"
                    className="mt-2 text-sm underline"
                    onClick={() => void actions.prepareCast(true)}
                >
                    {tw('cancelCasting')}
                </HudButton>
            )}
        </>
    );
}
