'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { Hammer, Layers2, ListTree, Play } from 'lucide-react';

import type { EditorPage } from './types';

import { useHudSlot } from '@/components/common/hud-grid/hud-slot-context';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CornerControl } from '@/components/world/editor/CornerControl';
import { ModeSwitch } from '@/components/world/editor/ModeSwitch';
import { HeroEyesSelect } from '@/components/world/editor/panels/HeroEyesSelect';
import { ToolButton } from '@/components/world/nav/ToolButton';
import type { useWorldLists } from '@/lib/hooks/world';
import {
    modeOfHotkey,
    useViewHotkeys,
    VIEW_HOTKEYS,
    type ViewHotkey,
} from '@/lib/hooks/world';
import { cn } from '@/lib/utils';

export function EditorViewControls({
    page,
    treeShown,
    lists,
    layout,
}: {
    page: EditorPage;
    treeShown: boolean;
    lists: ReturnType<typeof useWorldLists>;
    layout: { open: boolean; set(open: boolean): void };
}) {
    const t = useTranslations('world');

    const { editor } = page;

    const { eyes, mode } = editor.tools;

    const { layers } = editor;

    const tc = useTranslations('worldEditor.viewControls');

    const { heroes } = editor.data.roster;

    const { changeEyes } = editor.actions;

    const canLayers = mode.value === 'build' && !eyes.asHeroId;

    const run = useCallback(
        (key: ViewHotkey) => {
            const next = modeOfHotkey(key);

            if (next) mode.set(next);
            else if (key === 'tree') lists.tree.set(!lists.tree.open);
            else if (key === 'layers') {
                if (canLayers) lists.layers.set(!lists.layers.open);
            } else if (heroes.length) {
                const ids = [null, ...heroes.map((h) => h.id)];

                changeEyes(ids[(ids.indexOf(eyes.asHeroId) + 1) % ids.length]);
            }
        },
        [
            mode,
            lists,
            canLayers,
            heroes,
            changeEyes,
            eyes.asHeroId,
        ]
    );

    useViewHotkeys(true, run);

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
                        'flex min-w-0 flex-wrap items-center',
                        slot?.flow === 'col'
                            ? 'hud-tool-col-v flex-col'
                            : 'hud-tool-col-h'
                    )}
                >
                    <ToolButton
                        label={t('tree.toggle')}
                        Icon={ListTree}
                        tour="world.places"
                        hint={{ hotkey: VIEW_HOTKEYS.tree, tip: tc('tips.tree') }}
                        state={{ active: treeShown }}
                        onClick={() => lists.tree.set(!treeShown)}
                    />
                    {canLayers ? (
                        <ToolButton
                            label={t('layers.toggle')}
                            Icon={Layers2}
                            hint={{
                                hotkey: VIEW_HOTKEYS.layers,
                                tip: tc('tips.layers'),
                            }}
                            state={{ active: layers.panel.open }}
                            onClick={() => lists.layers.set(!layers.panel.open)}
                        />
                    ) : null}
                    <ModeSwitch value={mode.value} onChange={mode.set} />
                    <HeroEyesSelect
                        heroes={heroes}
                        value={eyes.asHeroId}
                        onChange={changeEyes}
                    />
                </div>
            </CornerControl>
        </TooltipProvider>
    );
}
