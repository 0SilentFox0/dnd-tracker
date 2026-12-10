'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Dices } from 'lucide-react';

import '@/components/fx/fx.css';
import { DiceStage, type DiceStageHandle } from '@/components/dice/DiceStage';
import { Button } from '@/components/ui/button';
import { useDicePreview } from '@/lib/hooks/account';
import type { DiceStyle } from '@/types/dice-style';

export function DicePreview({ draft }: { draft: DiceStyle }) {
    const t = useTranslations('diceStyle.preview');

    const stage = useRef<DiceStageHandle>(null);

    const { roll } = useDicePreview(stage, draft);

    return (
        <div
            role="img"
            aria-label={t('label')}
            className="relative h-56 overflow-hidden rounded-xl border border-hud-line bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--hud-accent)_16%,transparent),transparent_70%)] sm:h-72 lg:h-80"
        >
            <DiceStage ref={stage} contained />
            <Button
                type="button"
                size="sm"
                onClick={roll}
                className="absolute right-3 bottom-3"
            >
                <Dices />
                {t('rollAgain')}
            </Button>
        </div>
    );
}
