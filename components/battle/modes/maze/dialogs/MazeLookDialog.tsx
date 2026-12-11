'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { FloorMaterialPicker } from '@/components/maps/editor/art/FloorMaterialPicker';
import { WallMaterialPicker } from '@/components/maps/editor/art/WallMaterialPicker';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { MAZE_LIGHT_PRESETS } from '@/lib/constants/battle';
import type { MazeTools } from '@/lib/hooks/battle/modes/maze';

const LIGHT_PRESETS = [
    ['torch', MAZE_LIGHT_PRESETS.torch],
    ['lantern', MAZE_LIGHT_PRESETS.lantern],
    ['moonbeam', MAZE_LIGHT_PRESETS.moonbeam],
] as const;

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    tools: MazeTools;
}

export function MazeLookDialog({ open, onOpenChange, tools }: Props) {
    const t = useTranslations('battleDm.maze.look');

    const tMaze = useTranslations('battleDm.maze');

    const { look, actions } = tools;

    const [floor, setFloor] = useState(look.floor);

    const done = (action: () => void) => () => {
        action();
        onOpenChange(false);
    };

    return (
        <ResponsiveDialog
            open={open}
            onOpenChange={onOpenChange}
            size="md"
            hud
            title={tMaze('toolbar.look')}
            footer={
                <Button variant="outline" onClick={done(actions.resetLook)}>
                    {t('reset')}
                </Button>
            }
        >
            <div className="space-y-5 py-2">
                <section className="space-y-2">
                    <Label>{t('floor')}</Label>
                    <FloorMaterialPicker selected={floor} onSelect={setFloor} />
                    <div className="flex flex-wrap gap-2">
                        <Button
                            size="sm"
                            onClick={done(() => actions.paintAll({ floor }))}
                        >
                            {t('applyAll')}
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={done(() => actions.paintZone(floor))}
                        >
                            {t('applyZone')}
                        </Button>
                    </div>
                </section>
                <section className="space-y-2">
                    <Label>{t('wall')}</Label>
                    <WallMaterialPicker
                        selected={look.wall}
                        onSelect={(wall) => actions.paintAll({ wall })}
                    />
                </section>
                <section className="space-y-2">
                    <Label>{t('lights')}</Label>
                    <div className="flex flex-wrap gap-2">
                        {LIGHT_PRESETS.map(([id, preset]) => (
                            <Button
                                key={id}
                                size="sm"
                                variant="outline"
                                onClick={done(() => actions.placeLight(preset))}
                            >
                                {t(`light.${id}`)}
                            </Button>
                        ))}
                    </div>
                </section>
            </div>
        </ResponsiveDialog>
    );
}
