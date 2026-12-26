'use client';

import type { CSSProperties } from 'react';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { HudButton } from '@/components/hud';
import type { QuizItemArt } from '@/systems/d20/hooks/hero';
import type { ChoiceOption } from '@/systems/d20/types/choices';

type ArtOf = (slug: string) => QuizItemArt | undefined;

const WeaponArt = ({
    option,
    artOf,
}: {
    option: ChoiceOption;
    artOf: ArtOf;
}) => {
    const icon = artOf(option.id)?.icon;

    return icon ? (
        <OptimizedImage src={icon} alt="" width={128} height={128} />
    ) : (
        <span aria-hidden>{option.name.charAt(0)}</span>
    );
};

/** One tile per allowed weapon: filled ones show the pick, empty ones open the list */
export function MasterySlots({
    target,
    picked,
    artOf,
    open,
    onOpen,
}: {
    target: number;
    picked: ChoiceOption[];
    artOf: ArtOf;
    open: boolean;
    onOpen: () => void;
}) {
    const t = useTranslations('characterQuiz.board');

    return (
        <div
            className="quiz-tiles"
            data-fit="true"
            style={{ '--tiles': Math.max(4, target) } as CSSProperties}
        >
            {Array.from({ length: target }, (_, i) => {
                const option = picked[i];

                return (
                    <HudButton
                        key={option?.id ?? `empty-${i}`}
                        className="quiz-tile"
                        data-slot-empty={!option || undefined}
                        data-open={open || undefined}
                        aria-expanded={open}
                        onClick={onOpen}
                    >
                        <span className="quiz-tile-art">
                            {option ? (
                                <WeaponArt option={option} artOf={artOf} />
                            ) : (
                                <Plus aria-hidden />
                            )}
                        </span>
                        <span className="quiz-tile-label hud-sc">
                            {option?.name ?? t('pickWeapon')}
                        </span>
                    </HudButton>
                );
            })}
        </div>
    );
}

export function MasteryList({
    options,
    ids,
    full,
    owned,
    artOf,
    onToggle,
}: {
    options: ChoiceOption[];
    ids: string[];
    full: boolean;
    /** weapons of the picked starting kit go first */
    owned: ReadonlySet<string>;
    artOf: ArtOf;
    onToggle: (id: string) => void;
}) {
    const t = useTranslations('characterQuiz.board');

    const groups = [
        { title: t('fromKit'), list: options.filter((o) => owned.has(o.id)) },
        {
            title: t('otherWeapons'),
            list: options.filter((o) => !owned.has(o.id)),
        },
    ].filter((g) => g.list.length > 0);

    return groups.map((g) => (
        <div key={g.title} className="quiz-rows" role="group" aria-label={g.title}>
            {groups.length > 1 && <p className="quiz-rows-title">{g.title}</p>}
            {g.list.map((o) => {
                const checked = ids.includes(o.id);

                return (
                    <HudButton
                        key={o.id}
                        role="checkbox"
                        aria-checked={checked}
                        disabled={full && !checked}
                        className="quiz-row"
                        onClick={() => onToggle(o.id)}
                    >
                        <span className="quiz-thumb">
                            <WeaponArt option={o} artOf={artOf} />
                        </span>
                        <span className="quiz-row-name">{o.name}</span>
                        <span className="quiz-row-note">
                            {o.description}
                        </span>
                    </HudButton>
                );
            })}
        </div>
    ));
}
