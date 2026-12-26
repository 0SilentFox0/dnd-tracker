'use client';

import type { ComponentType } from 'react';
import { Camera } from 'lucide-react';

import { HeroPhoto, type HeroPhotoProps } from './HeroPhoto';
import { CrestIcon, HeroIcon } from './QuizIcons';

import { HudButton } from '@/components/hud';
import { CrossedSwordsIcon } from '@/components/hud/icons/battle/game';
import type { GameIconProps } from '@/components/hud/icons/battle/game/types';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { signed } from '@/lib/utils/common/format/format';
import type { HeroFeature, HeroPreview } from '@/types/characters/quiz';

const SOURCE_ICON: Record<
    HeroFeature['source'],
    ComponentType<GameIconProps>
> = {
    race: HeroIcon,
    class: CrossedSwordsIcon,
    background: CrestIcon,
};

// one row on the card; a longer set wraps into rows of five
const SCORES_IN_ROW = 6;

interface HeroPreviewCardProps {
    preview: HeroPreview;
    portrait?: HeroPhotoProps & {
        edit?: { label: string; onClick: () => void };
    };
    placeholders: { name: string; empty: string };
    facts: { text: string; kind?: HeroFeature['source'] }[];
    features?: { title: string; empty: string; items: HeroFeature[] };
    scoresTitle?: string;
}

export function HeroPreviewCard({
    preview,
    portrait: { edit, ...image } = {},
    placeholders,
    facts,
    features,
    scoresTitle,
}: HeroPreviewCardProps) {
    const t = useTranslator();

    const photo = <HeroPhoto {...image} />;

    return (
        <div className="quiz-frame quiz-preview">
            <div className="quiz-preview-portrait">
                {edit ? (
                    <HudButton
                        className="quiz-preview-photo"
                        data-empty={!image.src}
                        aria-label={edit.label}
                        title={edit.label}
                        onClick={edit.onClick}
                    >
                        {photo}
                        <span className="quiz-preview-hint">
                            <Camera aria-hidden />
                        </span>
                    </HudButton>
                ) : (
                    <div className="quiz-preview-photo">{photo}</div>
                )}
                <h3
                    className="quiz-preview-name hud-sc text-2xl"
                    data-empty={!preview.name}
                >
                    {preview.name || placeholders.name}
                </h3>
            </div>
            <div className="quiz-preview-facts">
                {facts.map(({ text, kind }, i) => {
                    const Icon = kind && SOURCE_ICON[kind];

                    return (
                        <span key={i} data-empty={!text}>
                            {Icon && <Icon aria-hidden />}
                            {text || placeholders.empty}
                        </span>
                    );
                })}
            </div>
            {scoresTitle && preview.scores.length > 0 && (
                <h4 className="quiz-preview-heading">{scoresTitle}</h4>
            )}
            <div
                className="quiz-scores"
                data-many={preview.scores.length > SCORES_IN_ROW || undefined}
            >
                {preview.scores.map((s) => (
                    <div
                        key={s.key}
                        className="quiz-score"
                        data-testid="quiz-score"
                    >
                        <span className="quiz-score-key hud-sc">
                            {t(s.labelKey)}
                        </span>
                        <span className="quiz-score-value">{s.value}</span>
                        {s.mod !== undefined && (
                            <span className="quiz-score-mod">
                                {signed(s.mod)}
                            </span>
                        )}
                    </div>
                ))}
            </div>
            {features && (
                <>
                    <h4 className="quiz-preview-heading">
                        {features.items.length > 0
                            ? `${features.title} · ${features.items.length}`
                            : features.title}
                    </h4>
                    {features.items.length === 0 && (
                        <p className="quiz-features quiz-features-empty">
                            {features.empty}
                        </p>
                    )}
                    {features.items.length > 0 && (
                        <ul className="quiz-features">
                            {features.items.map((f) => {
                                const Icon = SOURCE_ICON[f.source];

                                return (
                                    <li key={f.id} className="quiz-feature">
                                        <span className="quiz-feature-icon">
                                            <Icon aria-hidden />
                                        </span>
                                        <span className="min-w-0">
                                            <span className="quiz-feature-title">
                                                {f.title}
                                            </span>
                                            <span className="quiz-feature-text">
                                                {f.text}
                                            </span>
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </>
            )}
        </div>
    );
}
