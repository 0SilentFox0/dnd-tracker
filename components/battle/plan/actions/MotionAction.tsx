'use client';

import { useTranslations } from 'next-intl';

import type { ActionFormProps } from './types';

import { HudToggleChip } from '@/components/hud';
import { Slider } from '@/components/ui/slider';
import {
    MAP_MOTION_DEFAULT_SPEED,
    MAP_MOTION_MAX_SPEED,
} from '@/lib/constants/battle-motion';

export function MotionAction({ action, onChange }: ActionFormProps<'motion'>) {
    const t = useTranslations('battlePlan.editor');

    const { motion } = action;

    return (
        <div className="flex flex-wrap items-center gap-2">
            <HudToggleChip
                active={!motion}
                onClick={() => onChange({ ...action, motion: null })}
            >
                {t('motionOff')}
            </HudToggleChip>
            {(['x', 'y'] as const).map((axis) => (
                <HudToggleChip
                    key={axis}
                    active={motion?.axis === axis}
                    onClick={() =>
                        onChange({
                            ...action,
                            motion: {
                                axis,
                                speed: motion?.speed ?? MAP_MOTION_DEFAULT_SPEED,
                            },
                        })
                    }
                >
                    {t(axis === 'x' ? 'axisX' : 'axisY')}
                </HudToggleChip>
            ))}
            {motion && (
                <Slider
                    aria-label={t('speed')}
                    min={-MAP_MOTION_MAX_SPEED}
                    max={MAP_MOTION_MAX_SPEED}
                    step={0.1}
                    value={motion.speed}
                    onValueChange={(speed) =>
                        onChange({ ...action, motion: { ...motion, speed } })
                    }
                    className="w-32"
                />
            )}
        </div>
    );
}
