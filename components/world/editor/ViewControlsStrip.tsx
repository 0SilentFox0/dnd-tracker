'use client';

import { useTranslations } from 'next-intl';
import { Hammer, Layers2, ListTree, Play } from 'lucide-react';

import { useHudSlot } from '@/components/common/hud-grid/hud-slot-context';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CornerControl } from '@/components/world/editor/CornerControl';
import { ModeSwitch } from '@/components/world/editor/ModeSwitch';
import { HeroEyesSelect } from '@/components/world/editor/panels/HeroEyesSelect';
import { ToolButton } from '@/components/world/nav/ToolButton';
import { type RosterHero, VIEW_HOTKEYS, type WorldMode } from '@/lib/hooks/world';
import { cn } from '@/lib/utils';

type Toggle = { active: boolean; toggle(): void };

export function ViewControlsStrip({
    layout,
    mode,
    tree,
    layers,
    eyes,
}: {
    layout: { open: boolean; set(open: boolean): void };
    mode: { value: WorldMode; set(mode: WorldMode): void };
    tree: Toggle;
    /** null where the layers cannot be edited */
    layers: Toggle | null;
    eyes: {
        heroes: RosterHero[];
        value: string | null;
        change(heroId: string | null): void;
    };
}) {
    const t = useTranslations('world');

    const tc = useTranslations('worldEditor.viewControls');

    const slot = useHudSlot();

    return (
        <TooltipProvider delayDuration={300}>
            <CornerControl
                side="right"
                data-slot="world-view-controls"
                open={layout.open}
                onOpenChange={layout.set}
                icon={mode.value === 'build' ? Hammer : Play}
                labels={{
                    show: tc('show'),
                    hide: tc('hide'),
                }}
            >
                <div
                    className={cn(
                        slot?.flow === 'col'
                            ? 'hud-tool-col-v flex-col'
                            : 'hud-tool-col-h',
                        'flex min-w-0 flex-wrap items-center'
                    )}
                >
                    <ToolButton
                        label={t('tree.toggle')}
                        Icon={ListTree}
                        tour="world.places"
                        hint={{ hotkey: VIEW_HOTKEYS.tree, tip: tc('tips.tree') }}
                        state={{ active: tree.active }}
                        onClick={tree.toggle}
                    />
                    {layers ? (
                        <ToolButton
                            label={t('layers.toggle')}
                            Icon={Layers2}
                            hint={{
                                hotkey: VIEW_HOTKEYS.layers,
                                tip: tc('tips.layers'),
                            }}
                            state={{ active: layers.active }}
                            onClick={layers.toggle}
                        />
                    ) : null}
                    <ModeSwitch value={mode.value} onChange={mode.set} />
                    <HeroEyesSelect
                        heroes={eyes.heroes}
                        value={eyes.value}
                        onChange={eyes.change}
                    />
                </div>
            </CornerControl>
        </TooltipProvider>
    );
}
