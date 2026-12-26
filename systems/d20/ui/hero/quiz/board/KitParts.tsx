'use client';

import { useTranslations } from 'next-intl';
import { Backpack, Coins } from 'lucide-react';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { kitItemLabel } from '@/lib/utils/systems-kit/items';
import type { QuizItemArt } from '@/systems/d20/hooks/hero';
import type { ChoiceOption } from '@/systems/d20/types/choices';

type ArtOf = (slug: string) => QuizItemArt | undefined;

const Thumb = ({ art, name }: { art?: QuizItemArt; name?: string }) => (
    <span className="quiz-thumb" aria-hidden>
        {art?.icon ? (
            <OptimizedImage src={art.icon} alt="" width={128} height={128} />
        ) : (
            (art?.name ?? name)?.charAt(0)
        )}
    </span>
);

export function KitCollage({
    option,
    artOf,
}: {
    option: ChoiceOption;
    artOf: ArtOf;
}) {
    const items = option.kit?.items ?? [];

    if (items.length === 0) return <Coins className="quiz-coins" aria-hidden />;

    if (!items.some((i) => artOf(i.artifact)?.icon))
        return <Backpack className="quiz-coins" aria-hidden />;

    return (
        <span className="quiz-collage" data-count={Math.min(items.length, 4)}>
            {items.slice(0, 4).map((i) => (
                <Thumb key={i.artifact} art={artOf(i.artifact)} />
            ))}
        </span>
    );
}

export function KitContents({
    option,
    artOf,
    isMissing,
}: {
    option: ChoiceOption;
    artOf: ArtOf;
    isMissing: (slug: string) => boolean;
}) {
    const t = useTranslations('characterQuiz.board');

    const { items = [], gp = 0 } = option.kit ?? {};

    return (
        <>
            <ul className="quiz-kit">
                {items.map(({ artifact, quantity }) => {
                    const art = artOf(artifact);

                    const name = art?.name ?? kitItemLabel(artifact);

                    return (
                        <li
                            key={artifact}
                            data-missing={isMissing(artifact) || undefined}
                        >
                            <Thumb art={art} name={name} />
                            <span className="first-letter:uppercase">
                                {name}
                            </span>
                            {quantity > 1 && (
                                <span className="quiz-kit-count">
                                    {`×${quantity}`}
                                </span>
                            )}
                        </li>
                    );
                })}
                {gp > 0 && (
                    <li>
                        <span className="quiz-thumb" aria-hidden>
                            <Coins />
                        </span>
                        <span>{t('gold', { count: gp })}</span>
                    </li>
                )}
            </ul>
            {items.some((i) => isMissing(i.artifact)) && (
                <p role="note" className="text-hud-danger">
                    {t('kitMissing')}
                </p>
            )}
            {items.length > 0 && option.description && (
                <p className="quiz-panel-note">
                    {t('kitFull', { text: option.description })}
                </p>
            )}
        </>
    );
}
