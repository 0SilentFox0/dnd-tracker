'use client';

import { useTranslations } from 'next-intl';
import { Hammer, Play } from 'lucide-react';

import type { EditorPage } from './types';

import { HudToggleChip } from '@/components/hud';
import { CornerControl } from '@/components/world/editor/CornerControl';
import { ModeSwitch } from '@/components/world/editor/ModeSwitch';
import { HeroEyesSelect } from '@/components/world/editor/panels/HeroEyesSelect';

export function EditorViewControls({
    page,
    treeShown,
    layout,
}: {
    page: EditorPage;
    treeShown: boolean;
    layout: { open: boolean; set(open: boolean): void };
}) {
    const t = useTranslations('world');

    const { editor } = page;

    const { eyes, mode } = editor.tools;

    const { layers, dialogs } = editor;

    return (
        <CornerControl
            side="right"
            data-slot="world-view-controls"
            open={layout.open}
            onOpenChange={layout.set}
            icon={mode.value === 'build' ? Hammer : Play}
            labels={{
                show: t('viewControls.show'),
                hide: t('viewControls.hide'),
            }}
        >
            <div className="flex min-w-0 flex-wrap items-center gap-1">
                <HudToggleChip
                    data-tour="world.places"
                    active={treeShown}
                    onClick={() => dialogs.tree.set(!treeShown)}
                >
                    {t('tree.toggle')}
                </HudToggleChip>
                {mode.value === 'build' && !eyes.asHeroId ? (
                    <HudToggleChip
                        active={layers.panel.open}
                        onClick={() => layers.panel.set(!layers.panel.open)}
                    >
                        {t('layers.toggle')}
                    </HudToggleChip>
                ) : null}
                <ModeSwitch value={mode.value} onChange={mode.set} />
                <HeroEyesSelect
                    heroes={editor.data.roster.heroes}
                    value={eyes.asHeroId}
                    onChange={editor.actions.changeEyes}
                />
            </div>
        </CornerControl>
    );
}
