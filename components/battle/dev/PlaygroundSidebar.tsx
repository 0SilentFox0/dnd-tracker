import type { ReactNode } from 'react';

import { HudPanel } from '@/components/hud/page';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import type { useBattleMapPlayground } from '@/lib/hooks/battle/dev/useBattleMapPlayground';
import { PREVIEW_RULES } from '@/lib/utils/battle/fx/preview-rules';
import { remainingMovement } from '@/lib/utils/battle/grid';
import { clamp } from '@/lib/utils/common/clamp';

const FIELD =
    'h-8 w-full rounded-lg border border-hud-rule bg-black/30 px-2 text-sm';

type Playground = ReturnType<typeof useBattleMapPlayground>;

function clampSize(value: string, fallback: number): number {
    const n = Math.round(Number(value));

    return Number.isFinite(n) ? clamp(n, 4, 40) : fallback;
}

function NumberField({
    label,
    min,
    max,
    value,
    onChange,
}: {
    label: string;
    min: number;
    max: number;
    value: number;
    onChange: (raw: string) => void;
}) {
    return (
        <Label variant="plain" className="flex flex-col gap-1 text-sm">
            {label}
            <Input
                className={FIELD}
                type="number"
                min={min}
                max={max}
                value={value}
                onChange={(e) => onChange(e.target.value)}
            />
        </Label>
    );
}

function MapFields({
    map,
    setMap,
    margin,
    setMargin,
}: Pick<Playground, 'map' | 'setMap' | 'margin' | 'setMargin'>) {
    return (
        <>
            <Label variant="plain" className="flex flex-col gap-1 text-sm">
                Grid opacity: {map.opacity.toFixed(2)}
                <Slider
                    min={0}
                    max={1}
                    step={0.05}
                    value={map.opacity}
                    onValueChange={(opacity) => setMap({ ...map, opacity })}
                />
            </Label>
            <div className="grid grid-cols-2 gap-2">
                <NumberField
                    label="Columns"
                    min={4}
                    max={40}
                    value={map.cols}
                    onChange={(raw) =>
                        setMap({ ...map, cols: clampSize(raw, map.cols) })
                    }
                />
                <NumberField
                    label="Rows"
                    min={4}
                    max={40}
                    value={map.rows}
                    onChange={(raw) =>
                        setMap({ ...map, rows: clampSize(raw, map.rows) })
                    }
                />
            </div>
            <NumberField
                label="Margins (cells)"
                min={0}
                max={5}
                value={margin}
                onChange={(raw) => setMargin(Number(raw))}
            />
        </>
    );
}

function ActiveParticipant({ active }: Pick<Playground, 'active'>) {
    const attack = active.battleData.attacks[0];

    return (
        <HudPanel className="text-sm">
            <div className="font-semibold">{active.basicInfo.name}</div>
            <div className="text-hud-muted">
                HP {active.combatStats.currentHp}/{active.combatStats.maxHp} ·
                Movement left: {remainingMovement(active, PREVIEW_RULES)} cells
            </div>
            {attack && (
                <div className="text-hud-muted">
                    {attack.name} ·{' '}
                    {attack.type === 'melee' ? 'melee' : 'ranged'}
                    {attack.range ? ` · ${attack.range}` : ''}
                </div>
            )}
        </HudPanel>
    );
}

function PlaygroundLog({ log }: Pick<Playground, 'log'>) {
    return (
        <HudPanel className="text-sm">
            <div className="mb-1 font-semibold">Log</div>
            {log.length === 0 ? (
                <div className="text-hud-muted">Empty</div>
            ) : (
                log.map((entry, i) => (
                    <div key={`${i}-${entry.key}`}>
                        {entry.key} {Object.values(entry.params).join(' ')}
                    </div>
                ))
            )}
        </HudPanel>
    );
}

/** Side column of the playground; `children` are the mode tabs and the turn buttons. */
export function PlaygroundSidebar({
    playground: { map, setMap, margin, setMargin, active, log },
    children,
}: {
    playground: Playground;
    children: ReactNode;
}) {
    return (
        <div className="hidden min-h-0 flex-col gap-3 overflow-y-auto lg:flex">
            <HudPanel className="flex flex-col gap-3">
                <MapFields
                    map={map}
                    setMap={setMap}
                    margin={margin}
                    setMargin={setMargin}
                />
                {children}
            </HudPanel>
            <ActiveParticipant active={active} />
            <PlaygroundLog log={log} />
        </div>
    );
}
