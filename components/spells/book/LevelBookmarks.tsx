import { useTranslations } from 'next-intl';

import { BookBookmarks } from '@/components/common/book/BookBookmarks';
import {
    SPELL_LEVEL_SILK,
    spellLevelRoman,
} from '@/lib/constants/spells/spells';
import { useTranslator } from '@/lib/i18n/react/use-translator';

const LEVELS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

const slotLabel = (level: number, left: number) =>
    level === 0 || left === Infinity ? '∞' : left;

export function LevelBookmarks({
    level,
    slotOf,
    hideSlots,
    onLevel,
}: {
    level: number;
    slotOf: (level: number) => number;
    hideSlots?: boolean;
    onLevel: (level: number) => void;
}) {
    const t = useTranslations('spells.book');

    const tg = useTranslator('gameTerms');

    const items = LEVELS.filter(
        (l) => l <= 5 || hideSlots || slotOf(l) > 0 || level === l
    ).map((l) => ({
        id: String(l),
        label: tg(`spellLevels.${l}`),
        color: SPELL_LEVEL_SILK[l],
        mark: (
            <span className="sb-level">
                <b>{spellLevelRoman(l)}</b>
                {!hideSlots && <small>{slotLabel(l, slotOf(l))}</small>}
            </span>
        ),
        ariaLabel: hideSlots
            ? tg(`spellLevels.${l}`)
            : t('bookmark', {
                  level: tg(`spellLevels.${l}`),
                  slots: slotLabel(l, slotOf(l)),
              }),
    }));

    return (
        <BookBookmarks
            names="none"
            className="sb-levels"
            items={items}
            active={String(level)}
            onOpen={(id) => onLevel(Number(id))}
            label={t('levelsAria')}
        />
    );
}
