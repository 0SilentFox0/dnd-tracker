'use client';

import '@/components/battle/hud/battle-hud.css';
import '@/components/hud/tool/hud-tool.css';
import { BattleMap } from '@/components/battle/map/BattleMap';
import { HudButton } from '@/components/hud';
import { HudChipTabs, HudPanel } from '@/components/hud/page';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useBattleMapPlayground } from '@/lib/hooks/battle/dev/useBattleMapPlayground';
import { cn } from '@/lib/utils';
import { PREVIEW_RULES } from '@/lib/utils/battle/fx/preview-rules';
import { remainingMovement } from '@/lib/utils/battle/grid';
import { clamp } from '@/lib/utils/common/clamp';

const FIELD =
    'h-8 w-full rounded-lg border border-hud-rule bg-black/30 px-2 text-sm';

const BUTTON =
    'h-8 rounded-lg border border-hud-rule px-3 text-sm hover:bg-white/10';

function clampSize(value: string, fallback: number): number {
    const n = Math.round(Number(value));

    return Number.isFinite(n) ? clamp(n, 4, 40) : fallback;
}

export function BattleMapPlayground() {
    const {
        map,
        setMap,
        margin,
        setMargin,
        participants,
        active,
        mode,
        view,
        actions,
        log,
        controls,
    } = useBattleMapPlayground();

    const attack = active.battleData.attacks[0];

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

    return (
        <TooltipProvider>
            <div className="battle-hud below-header flex flex-col overflow-hidden p-3 sm:p-4">
                <h1 className="mb-2 shrink-0 text-lg font-semibold">
                    Battle map playground
                </h1>
                <div className="mb-2 flex shrink-0 flex-wrap items-center gap-2 lg:hidden">
                    {modeTabs}
                    <HudButton
                        type="button"
                        className={cn(BUTTON, 'h-8')}
                        onClick={controls.nextTurn}
                    >
                        Next turn
                    </HudButton>
                    <HudButton
                        type="button"
                        className={cn(BUTTON, 'h-8')}
                        onClick={controls.reset}
                    >
                        Reset
                    </HudButton>
                </div>
                <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-4 lg:grid-cols-[300px_1fr]">
                    <div className="hidden min-h-0 flex-col gap-3 overflow-y-auto lg:flex">
                        <HudPanel className="flex flex-col gap-3">
                            <Label
                                variant="plain"
                                className="flex flex-col gap-1 text-sm"
                            >
                                Grid opacity: {map.opacity.toFixed(2)}
                                <Slider
                                    min={0}
                                    max={1}
                                    step={0.05}
                                    value={map.opacity}
                                    onValueChange={(v) =>
                                        setMap({
                                            ...map,
                                            opacity: v,
                                        })
                                    }
                                />
                            </Label>
                            <div className="grid grid-cols-2 gap-2">
                                <Label
                                    variant="plain"
                                    className="flex flex-col gap-1 text-sm"
                                >
                                    Columns
                                    <Input
                                        className={FIELD}
                                        type="number"
                                        min={4}
                                        max={40}
                                        value={map.cols}
                                        onChange={(e) =>
                                            setMap({
                                                ...map,
                                                cols: clampSize(
                                                    e.target.value,
                                                    map.cols
                                                ),
                                            })
                                        }
                                    />
                                </Label>
                                <Label
                                    variant="plain"
                                    className="flex flex-col gap-1 text-sm"
                                >
                                    Rows
                                    <Input
                                        className={FIELD}
                                        type="number"
                                        min={4}
                                        max={40}
                                        value={map.rows}
                                        onChange={(e) =>
                                            setMap({
                                                ...map,
                                                rows: clampSize(
                                                    e.target.value,
                                                    map.rows
                                                ),
                                            })
                                        }
                                    />
                                </Label>
                            </div>
                            <Label
                                variant="plain"
                                className="flex flex-col gap-1 text-sm"
                            >
                                Margins (cells)
                                <Input
                                    className={FIELD}
                                    type="number"
                                    min={0}
                                    max={5}
                                    value={margin}
                                    onChange={(e) =>
                                        setMargin(Number(e.target.value))
                                    }
                                />
                            </Label>
                            {modeTabs}
                            <div className="flex gap-2">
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
                            </div>
                        </HudPanel>
                        <HudPanel className="text-sm">
                            <div className="font-semibold">
                                {active.basicInfo.name}
                            </div>
                            <div className="text-hud-muted">
                                HP {active.combatStats.currentHp}/
                                {active.combatStats.maxHp} · Movement left:{' '}
                                {remainingMovement(active, PREVIEW_RULES)} cells
                            </div>
                            {attack && (
                                <div className="text-hud-muted">
                                    {attack.name} ·{' '}
                                    {attack.type === 'melee'
                                        ? 'melee'
                                        : 'ranged'}
                                    {attack.range ? ` · ${attack.range}` : ''}
                                </div>
                            )}
                        </HudPanel>
                        <HudPanel className="text-sm">
                            <div className="mb-1 font-semibold">Log</div>
                            {log.length === 0 ? (
                                <div className="text-hud-muted">Empty</div>
                            ) : (
                                log.map((entry, i) => (
                                    <div key={`${i}-${entry.key}`}>
                                        {entry.key}{' '}
                                        {Object.values(entry.params).join(' ')}
                                    </div>
                                ))
                            )}
                        </HudPanel>
                    </div>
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
