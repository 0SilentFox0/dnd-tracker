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
            className="relative h-64 overflow-hidden rounded-xl border border-hud-line bg-[radial-gradient(ellipse_60%_70%_at_50%_55%,color-mix(in_srgb,var(--hud-accent)_30%,transparent),transparent_75%),radial-gradient(ellipse_90%_40%_at_50%_100%,color-mix(in_srgb,var(--hud-accent)_18%,transparent),transparent)] sm:h-80 lg:h-[26rem]"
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
