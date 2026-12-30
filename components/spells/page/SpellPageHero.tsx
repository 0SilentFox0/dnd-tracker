'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
    BookOpen,
    Copy,
    type LucideIcon,
    Pencil,
    Printer,
    Repeat,
    Scroll,
} from 'lucide-react';

import { HexBadge } from '@/components/common/badges';
import { EntityPortrait } from '@/components/common/entity/images/EntityPortrait';
import { ORNATE_CARD_CLASS } from '@/components/common/entity/ornate-card';
import { OrnateCorners } from '@/components/common/entity/OrnateCorners';
import { SpellCardMenu } from '@/components/spells/list/card/SpellCardMenu';
import { SpellStatColumns } from '@/components/spells/page/SpellStatColumns';
import { SpellTagChips } from '@/components/spells/page/SpellTagChips';
import { SpellIcon } from '@/components/spells/SpellIcon';
import { Button } from '@/components/ui/button';
import { useCanEditContent, useCopyToClipboard } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import type { SpellCardModel } from '@/lib/utils/spells/card-model';
import type { Spell, SpellGroup } from '@/types/content/spells';

interface SpellPageHeroProps {
    spell: Spell;
    card: SpellCardModel;
    groups: SpellGroup[];
    hrefs: { edit: string; print: string };
    actions: { moveToGroup: (spellId: string, groupId: string | null) => void };
    children?: ReactNode;
}

function Flag({ on, icon: Icon, label }: { on: boolean; icon: LucideIcon; label: string }) {
    return (
        <li
            className={cn(
                'inline-flex items-center gap-1.5 text-sm',
                on ? 'text-hud-ink' : 'text-hud-muted'
            )}
        >
            <Icon aria-hidden className="size-4 shrink-0" />
            <span>{label}</span>
        </li>
    );
}

export function SpellPageHero({
    spell,
    card,
    groups,
    hrefs,
    actions,
    children,
}: SpellPageHeroProps) {
    const t = useTranslations('spells.view');

    const tc = useTranslations('spells.card');

    const tg = useTranslations('gameTerms');

    const canEdit = useCanEditContent();

    const { copy } = useCopyToClipboard();

    const typeLine = [
        tg(`spellLevels.${card.level}` as 'spellLevels.0'),
        card.school ?? spell.spellGroup?.name,
    ]
        .filter((part, i, all) => part && all.indexOf(part) === i)
        .join(' · ');

    return (
        <section className={cn(ORNATE_CARD_CLASS, 'p-6')}>
            <OrnateCorners />
            <div className="relative grid gap-6 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
                <EntityPortrait
                    src={card.icon}
                    name={card.name}
                    className="aspect-[3/4] min-h-0 self-start"
                    fallback={<SpellIcon spell={spell} size={160} iconClassName="size-16" />}
                />
                <div className="min-w-0 space-y-4">
                    <header className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                            <h1 className="hud-sc text-3xl break-words text-hud-ink">{card.name}</h1>
                            <p className="mt-1 text-sm break-words text-hud-muted">{typeLine}</p>
                            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                                <Flag
                                    on={card.concentration}
                                    icon={Scroll}
                                    label={t(card.concentration ? 'concentration.on' : 'concentration.off')}
                                />
                                <Flag
                                    on={card.ritual}
                                    icon={Repeat}
                                    label={t(card.ritual ? 'ritual.on' : 'ritual.off')}
                                />
                            </ul>
                        </div>
                        <HexBadge
                            value={card.level}
                            label={tc('level')}
                            tone={card.level === 0 ? 'neutral' : 'accent'}
                            caption={{ text: tc('levelShort'), below: true }}
                            className="size-16 shrink-0"
                        />
                    </header>
                    <SpellStatColumns model={card} spell={spell} />
                    {children}
                    {card.material && (
                        <p className="flex items-start gap-2 text-sm break-words text-hud-muted">
                            <BookOpen aria-hidden className="mt-0.5 size-4 shrink-0" />
                            <span className="min-w-0">
                                <span className="text-hud-ink">{t('material')}: </span>
                                {card.material}
                            </span>
                        </p>
                    )}
                    <SpellTagChips spell={spell} model={card} />
                    <div className="flex flex-wrap items-center gap-2 border-t border-hud-faint-deco/40 pt-3">
                        {canEdit && (
                            <Button asChild variant="ghost" size="sm">
                                <Link href={hrefs.edit}>
                                    <Pencil aria-hidden className="size-4" />
                                    {t('edit')}
                                </Link>
                            </Button>
                        )}
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => void copy(spell.id)}
                        >
                            <Copy aria-hidden className="size-4" />
                            {t('copyId')}
                        </Button>
                        {canEdit && (
                            <>
                                <Button asChild variant="ghost" size="sm">
                                    <Link href={hrefs.print} target="_blank">
                                        <Printer aria-hidden className="size-4" />
                                        {t('print')}
                                    </Link>
                                </Button>
                                <SpellCardMenu
                                    spell={spell}
                                    editHref={hrefs.edit}
                                    spellGroups={groups}
                                    actions={{
                                        onMoveToGroup: actions.moveToGroup,
                                        onRemoveFromGroup: (id) =>
                                            actions.moveToGroup(id, null),
                                    }}
                                />
                            </>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}
