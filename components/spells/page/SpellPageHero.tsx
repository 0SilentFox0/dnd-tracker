'use client';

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
import { EntityPortrait } from '@/components/common/entity/EntityPortrait';
import { HudPanel } from '@/components/hud/page';
import { SpellCardMenu } from '@/components/spells/list/card/SpellCardMenu';
import { SpellCardStats } from '@/components/spells/list/card/SpellCardStats';
import { SpellIcon } from '@/components/spells/SpellIcon';
import { Button } from '@/components/ui/button';
import { useCopyToClipboard } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import type { SpellCardModel } from '@/lib/utils/spells/card-model';
import type { Spell, SpellGroup } from '@/types/spells';

interface SpellPageHeroProps {
    spell: Spell;
    card: SpellCardModel;
    groups: SpellGroup[];
    hrefs: { edit: string; print: string };
    actions: { moveToGroup: (spellId: string, groupId: string | null) => void };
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
}: SpellPageHeroProps) {
    const t = useTranslations('spells.view');

    const tc = useTranslations('spells.card');

    const tg = useTranslations('gameTerms');

    const { copy } = useCopyToClipboard();

    const typeLine = [
        card.school ?? tg(`spellLevels.${card.level}` as 'spellLevels.0'),
        spell.spellGroup?.name,
    ]
        .filter((part, i, all) => part && all.indexOf(part) === i)
        .join(' · ');

    return (
        <HudPanel className="grid gap-5 p-5 md:grid-cols-[12rem_minmax(0,1fr)]">
            <EntityPortrait
                src={card.icon}
                name={card.name}
                fallback={<SpellIcon spell={spell} size={112} iconClassName="size-10" />}
                badge={
                    <HexBadge
                        value={card.level}
                        label={tc('level')}
                        tone={card.level === 0 ? 'neutral' : 'accent'}
                        caption={{ text: tc('levelShort'), below: true }}
                        className="size-16"
                    />
                }
            />
            <div className="min-w-0 space-y-4">
                <header className="min-w-0">
                    <p className="text-sm break-words text-hud-muted">{typeLine}</p>
                    <h1 className="hud-sc text-3xl break-words text-hud-ink">
                        {card.name}
                    </h1>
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
                </header>
                <SpellCardStats model={card} />
                {card.material && (
                    <p className="flex items-start gap-2 text-sm break-words text-hud-muted">
                        <BookOpen aria-hidden className="mt-0.5 size-4 shrink-0" />
                        <span className="min-w-0">
                            <span className="text-hud-ink">{t('material')}: </span>
                            {card.material}
                        </span>
                    </p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                    <Button asChild variant="outline" size="sm">
                        <Link href={hrefs.edit}>
                            <Pencil aria-hidden className="size-4" />
                            {t('edit')}
                        </Link>
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void copy(spell.id)}
                    >
                        <Copy aria-hidden className="size-4" />
                        {t('copyId')}
                    </Button>
                    <Button asChild variant="outline" size="sm">
                        <Link href={hrefs.print} target="_blank">
                            <Printer aria-hidden className="size-4" />
                            {t('print')}
                        </Link>
                    </Button>
                    <SpellCardMenu
                        spell={spell}
                        editHref={hrefs.edit}
                        spellGroups={groups}
                        actions={{ onMoveToGroup: actions.moveToGroup }}
                    />
                </div>
            </div>
        </HudPanel>
    );
}
