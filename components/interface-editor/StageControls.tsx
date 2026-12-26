'use client';

import { useTranslations } from 'next-intl';

import { HudSegmented } from '@/components/hud';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';

const SCREENS = [
    [1366, 768],
    [1920, 1080],
    [2560, 1440],
] as const;

function presetOf<Id extends string>({ draft, def }: LayoutEditorOf<Id>) {
    if (draft.standard) return 'standard';

    const match = Object.keys(def.presets).find((key) =>
        jsonEqual(draft.blocks, def.presets[key])
    );

    return match ?? null;
}

export function StageControls<Id extends string>({
    editor,
}: {
    editor: LayoutEditorOf<Id>;
}) {
    const t = useTranslations('battleInterface');

    const { view, edit, def } = editor;

    return (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <HudSegmented
                id="hud-preset"
                label={t('editor.blockList')}
                value={presetOf(editor)}
                options={['standard', ...Object.keys(def.presets)].map(
                    (value) => ({
                        value,
                        label: t(`presets.${value as 'standard'}`),
                    })
                )}
                onValueChange={edit.preset}
            />
            <HudSegmented
                id="hud-viewer"
                label={t('editor.viewer')}
                value={view.viewer}
                options={[
                    { value: 'dm', label: t('editor.viewerDm') },
                    { value: 'player', label: t('editor.viewerPlayer') },
                ]}
                onValueChange={view.setViewer}
            />
            <HudSegmented
                id="hud-screen"
                label={t('editor.screen')}
                value={`${view.screen.w}x${view.screen.h}`}
                options={SCREENS.map(([w, h]) => ({
                    value: `${w}x${h}`,
                    label: `${w}×${h}`,
                }))}
                onValueChange={(value) => {
                    const [w, h] = value.split('x').map(Number);

                    view.setScreen({ w, h });
                }}
            />
        </div>
    );
}
