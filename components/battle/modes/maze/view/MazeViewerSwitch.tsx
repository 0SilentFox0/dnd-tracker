'use client';

import { useContext } from 'react';
import { useTranslations } from 'next-intl';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import {
    BattleSceneDataContext,
    useBattleSceneChrome,
    useBattleSceneData,
} from '@/lib/hooks/battle';
import { useMazeView } from '@/lib/hooks/battle/modes/maze';
import { mazeViewHeroes } from '@/lib/utils/battle/modes/maze';

const OFF = '__off__';

/** Player view only: picks whose fog and vision are projected; the DM can leave the view. */
export function MazeViewerSwitch() {
    const readOnly = useContext(BattleSceneDataContext)?.viewer.readOnly;

    return readOnly ? <Switch /> : null;
}

function Switch() {
    const t = useTranslations('battle.topBar');

    const tMaze = useTranslations('battleDm.maze.toolbar');

    const { battle } = useBattleSceneData();

    const { playerView } = useBattleSceneChrome();

    const { view, asHero } = useMazeView();

    const heroes = mazeViewHeroes(battle.initiativeOrder ?? []);

    const canLeave = playerView.enabled;

    if (heroes.length < 2 && !canLeave) return null;

    const current = [...(view?.ownIds ?? [])][0] ?? heroes[0]?.basicInfo.id;

    return (
        <Label
            variant="plain"
            className="pointer-events-auto absolute top-2 left-2 z-30 flex items-center gap-1 text-xs text-hud-muted"
        >
            {t('playerViewHero')}
            <SelectField
                value={current ?? ''}
                onValueChange={(id) =>
                    id === OFF ? playerView.toggle() : asHero.set(id)
                }
                options={[
                    ...(canLeave
                        ? [{ value: OFF, label: tMaze('asHeroOff') }]
                        : []),
                    ...heroes.map((p) => ({
                        value: p.basicInfo.id,
                        label: p.basicInfo.name,
                    })),
                ]}
                className="h-7 w-36 px-2 text-xs"
            />
        </Label>
    );
}
