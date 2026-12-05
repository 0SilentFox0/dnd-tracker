'use client';

import { useTranslations } from 'next-intl';

import type { EditorPage } from './types';

import { HudToggleChip } from '@/components/hud';
import { ModeSwitch } from '@/components/world/editor/ModeSwitch';
import { HeroEyesSelect } from '@/components/world/editor/panels/HeroEyesSelect';
import { WorldToolbar } from '@/components/world/editor/WorldToolbar';

export function EditorToolbarRow({
    page,
    treeShown,
}: {
    page: EditorPage;
    treeShown: boolean;
}) {
    const t = useTranslations('world');

    const { editor } = page;

    const { eyes, drawing, mode, snap } = editor.tools;

    const { layers, dialogs } = editor;

    return (
        <div className="world-game-toolbar shrink-0">
            <WorldToolbar
                drawing={drawing}
                mode={mode.value}
                snap={snap}
                readOnly={!!eyes.asHeroId}
                onSettings={() => {
                    editor.selected.select(null);
                    dialogs.details.set(true);
                }}
            >
                <div className="world-editor-sections">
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
                </div>
                <HeroEyesSelect
                    heroes={editor.data.roster.heroes}
                    value={eyes.asHeroId}
                    onChange={editor.actions.changeEyes}
                />
            </WorldToolbar>
        </div>
    );
}
