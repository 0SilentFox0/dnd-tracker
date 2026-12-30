import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import { SpellIcon } from '@/components/spells/SpellIcon';
import { spellSchoolColor } from '@/lib/constants/spells/spells';
import { useSpellLabels } from '@/lib/hooks/spells';
import { cn } from '@/lib/utils';
import type { BookSpell } from '@/types/content/spells';

const sizeOf = (row: number) => {
    if (row >= 84) return { frame: 'size-16', icon: 'size-[52px]', px: 52 };

    return row >= 64
        ? { frame: 'size-11', icon: 'size-[30px]', px: 30 }
        : { frame: 'size-9', icon: 'size-6', px: 24 };
};

interface SpellRowExtras {
    formula?: string;
    badge?: string;
}

export function SpellRow({
    spell,
    school,
    height,
    picked,
    extras = {},
    onPick,
}: {
    spell: BookSpell;
    school: { name: string; color?: string | null };
    height: number;
    picked: boolean;
    extras?: SpellRowExtras;
    onPick: (spell: BookSpell) => void;
}) {
    const t = useTranslations('spells.book');

    const labels = useSpellLabels();

    const { formula, badge } = extras;

    const size = sizeOf(height);

    const hints = [
        spell.resolution?.kind === 'save' && t('hintSave'),
        spell.targeting && labels.targeting(spell.targeting),
        spell.cost === 'bonusAction' && labels.cost('bonusAction'),
    ]
        .filter(Boolean)
        .join(' · ');

    return (
        <HudButton
            type="button"
            onClick={() => onPick(spell)}
            style={{ height }}
            className={cn(
                'spell-book-border flex w-full items-center gap-3 border-b px-2 text-left',
                height < 64 && 'leading-5',
                picked && 'spell-book-choice'
            )}
        >
            <span
                className={cn(
                    'spell-book-border flex shrink-0 items-center justify-center border-2 bg-[color-mix(in_srgb,var(--book-ink,#2a2018)_5%,transparent)]',
                    size.frame
                )}
                style={{ borderColor: spellSchoolColor(school) }}
            >
                <SpellIcon
                    spell={{
                        icon: spell.icon,
                        spellGroup: spell.spellGroup ?? null,
                    }}
                    size={size.px}
                    className={cn('object-contain', size.icon)}
                />
            </span>
            <span className="min-w-0 flex-1">
                <span className="flex min-w-0 items-center gap-2">
                    <span className="hud-sc truncate text-lg font-bold">
                        {spell.name}
                    </span>
                    {badge && (
                        <span
                            data-spell-widening
                            className="spell-book-widening shrink-0 border px-1.5 text-xs leading-5"
                        >
                            {badge}
                        </span>
                    )}
                </span>
                <span className="spell-book-quiet block truncate text-base italic">
                    {hints}
                </span>
            </span>
            {formula && spell.dice ? (
                <span className="spell-book-accent w-20 text-right text-base">
                    {formula}
                </span>
            ) : null}
        </HudButton>
    );
}
