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
        <div className="space-y-3">
            <div
                role="img"
                aria-label={t('label')}
                className="relative h-56 overflow-hidden rounded-xl border border-hud-line lg:h-80"
            >
                <DiceStage ref={stage} contained />
            </div>
            <Button type="button" variant="outline" size="sm" onClick={roll}>
                <Dices />
                {t('rollAgain')}
            </Button>
        </div>
    );
}
