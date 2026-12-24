'use client';

import { PlaygroundSidebar } from './PlaygroundSidebar';

import '@/components/battle/hud/battle-hud.css';
import '@/components/hud/tool/hud-tool.css';
import { BattleMap } from '@/components/battle/map/BattleMap';
import { HudButton } from '@/components/hud';
import { HudChipTabs } from '@/components/hud/page';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useBattleMapPlayground } from '@/lib/hooks/battle/dev/useBattleMapPlayground';

const BUTTON =
    'h-8 rounded-lg border border-hud-rule px-3 text-sm hover:bg-white/10';

export function BattleMapPlayground() {
    const playground = useBattleMapPlayground();

    const { map, participants, mode, view, actions, controls } = playground;

    const modeTabs = (
        <HudChipTabs
            ariaLabel="Mode"
            items={[
                {
                    key: 'move',
                    label: 'Move',
                    active: mode === 'move',
                    onSelect: () => controls.setMode('move'),
                },
                {
                    key: 'attack',
                    label: 'Attack',
                    active: mode === 'attack',
                    onSelect: () => controls.setMode('attack'),
                },
                {
                    key: 'template',
                    label: 'Template',
                    active: mode === 'template',
                    onSelect: () => controls.setMode('template'),
                },
            ]}
        />
    );

    const turnButtons = (
        <>
            <HudButton
                type="button"
                className={BUTTON}
                onClick={controls.nextTurn}
            >
                Next turn
            </HudButton>
            <HudButton
                type="button"
                className={BUTTON}
                onClick={controls.reset}
            >
                Reset
            </HudButton>
        </>
    );

    return (
        <TooltipProvider>
            <div className="battle-hud below-header flex flex-col overflow-hidden p-3 sm:p-4">
                <h1 className="mb-2 shrink-0 text-lg font-semibold">
                    Battle map playground
                </h1>
                <div className="mb-2 flex shrink-0 flex-wrap items-center gap-2 lg:hidden">
                    {modeTabs}
                    {turnButtons}
                </div>
                <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-4 lg:grid-cols-[300px_1fr]">
                    <PlaygroundSidebar playground={playground}>
                        {modeTabs}
                        <div className="flex gap-2">{turnButtons}</div>
                    </PlaygroundSidebar>
                    <div className="h-full min-h-0 min-w-0">
                        <BattleMap
                            map={map}
                            participants={participants}
                            view={view}
                            actions={actions}
                        />
                    </div>
                </div>
            </div>
        </TooltipProvider>
    );
}
