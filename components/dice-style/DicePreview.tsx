'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Dices } from 'lucide-react';

import { RunicCircle } from './RunicCircle';

import './dice-preview.css';
import {
    DiceShowcase,
    type DiceShowcaseHandle,
} from '@/components/dice/showcase/DiceShowcase';
import { Button } from '@/components/ui/button';
import { useDicePreview } from '@/lib/hooks/account';
import type { DiceStyle } from '@/types/media/dice-style';

export function DicePreview({ draft }: { draft: DiceStyle }) {
    const t = useTranslations('diceStyle.preview');

    const stage = useRef<DiceShowcaseHandle>(null);

    const { roll } = useDicePreview(stage, draft);

    return (
        <div className="dv">
            <div role="img" aria-label={t('label')} className="dv-art">
                <div className="dv-shafts" />
                <div className="dv-runes">
                    <RunicCircle />
                </div>
                <div className="dv-smoke dv-smoke-a" />
                <div className="dv-smoke dv-smoke-b" />
                <div className="dv-smoke dv-smoke-c" />
                <div className="dv-haze" />
                <DiceShowcase ref={stage} />
                <div className="dv-wisp dv-wisp-a" />
                <div className="dv-wisp dv-wisp-b" />
                <div className="dv-wisp dv-wisp-c" />
                <div className="dv-fog" />
                <div className="dv-vignette" />
            </div>
            <Button
                type="button"
                variant="ghost"
                onClick={roll}
                className="dv-btn hud-sc"
            >
                <Dices />
                {t('rollAgain')}
            </Button>
        </div>
    );
}
