'use client';

import { useTranslations } from 'next-intl';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { NudgeUnit } from '@/lib/utils/battle/grid';

const STEPS: { unit: NudgeUnit; step: number }[] = [
    { unit: 'px', step: 1 },
    { unit: 'cell', step: 0.01 },
];

const DIRECTIONS = [
    { key: 'left', Icon: ArrowLeft, dx: -1, dy: 0 },
    { key: 'right', Icon: ArrowRight, dx: 1, dy: 0 },
    { key: 'up', Icon: ArrowUp, dx: 0, dy: -1 },
    { key: 'down', Icon: ArrowDown, dx: 0, dy: 1 },
] as const;

export function NudgePad({
    canNudge,
    onNudge,
}: {
    canNudge: boolean;
    onNudge: (dx: number, dy: number, unit: NudgeUnit) => void;
}) {
    const t = useTranslations('battleSetup.map.calibration');

    return (
        <div className="flex flex-wrap gap-x-4 gap-y-2">
            {STEPS.map(({ unit, step }) => (
                <div key={unit} className="space-y-1">
                    <span className="text-xs text-hud-muted">
                        {t(unit === 'px' ? 'nudgePx' : 'nudgeCell')}
                    </span>
                    <div className="flex gap-1">
                        {DIRECTIONS.map(({ key, Icon, dx, dy }) => (
                            <Button
                                key={key}
                                type="button"
                                variant="outline"
                                size="icon"
                                disabled={!canNudge}
                                aria-label={`${t(unit === 'px' ? 'nudgePx' : 'nudgeCell')}: ${t(key)}`}
                                onClick={() =>
                                    onNudge(dx * step, dy * step, unit)
                                }
                            >
                                <Icon className="size-4" />
                            </Button>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}
