import { Pencil, User } from 'lucide-react';

import { OptimizedImage } from '@/components/common/entity/OptimizedImage';
import { HudButton } from '@/components/hud';
import type { AbilityKey } from '@/lib/constants/abilities';
import { signed } from '@/lib/utils/common/format';
import type { HeroPreview } from '@/types/quiz';

interface HeroPreviewCardProps {
    preview: HeroPreview;
    portrait?: string;
    placeholders: { name: string; empty: string; edit?: string };
    onEdit?: () => void;
    abilityLabel?: (key: AbilityKey) => string;
}

export function HeroPreviewCard({
    preview,
    portrait,
    placeholders,
    onEdit,
    abilityLabel,
}: HeroPreviewCardProps) {
    const facts = [preview.race, preview.className, preview.background];

    return (
        <div className="quiz-frame quiz-preview">
            <div className="quiz-preview-portrait">
                {portrait ? (
                    <OptimizedImage
                        src={portrait}
                        alt=""
                        width={320}
                        height={427}
                    />
                ) : (
                    <User className="size-1/3" aria-hidden />
                )}
            </div>
            <h3
                className="quiz-preview-name hud-sc text-2xl"
                data-empty={!preview.name}
            >
                {preview.name || placeholders.name}
            </h3>
            <div className="quiz-preview-facts">
                {facts.map((fact, i) => (
                    <span key={i} data-empty={!fact}>
                        {fact || placeholders.empty}
                    </span>
                ))}
            </div>
            <div className="quiz-scores">
                {preview.scores.map((s) => (
                    <div
                        key={s.key}
                        className="quiz-score"
                        data-testid="quiz-score"
                    >
                        <span className="quiz-score-key hud-sc">
                            {abilityLabel?.(s.key) ?? s.key.slice(0, 3).toUpperCase()}
                        </span>
                        <span className="quiz-score-value">{s.value}</span>
                        <span className="quiz-score-mod">{signed(s.mod)}</span>
                    </div>
                ))}
            </div>
            {onEdit && (
                <HudButton
                    className="quiz-preview-edit inline-flex h-10 items-center justify-center gap-2 rounded-lg text-hud-accent-fg shadow-[inset_0_0_0_1px_var(--hud-line)]"
                    aria-label={placeholders.edit}
                    onClick={onEdit}
                >
                    <Pencil className="size-4" aria-hidden />
                    {placeholders.edit}
                </HudButton>
            )}
        </div>
    );
}
