'use client';

import { useTranslations } from 'next-intl';
import { Redo2, Undo2 } from 'lucide-react';

import { ActionOrder } from './ActionOrder';
import { BlockList } from './BlockList';
import { BlockPanel } from './BlockPanel';
import { HudStage } from './HudStage';

import { HudIconButton, HudSegmented } from '@/components/hud';
import { HudPage, HudPageHeader, HudSplit } from '@/components/hud/page';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { SaveButton } from '@/components/ui/save-button';
import { HUD_PRESETS } from '@/lib/constants/battle/hud';
import {
    type LayoutEditor,
    useLayoutEditor,
} from '@/lib/hooks/battle-interface';
import { useIsCompact } from '@/lib/hooks/common';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { HudPresetKey } from '@/types/battle/interface';

const SCREENS = [
    [1366, 768],
    [1920, 1080],
    [2560, 1440],
] as const;

const LOW_MAP_PERCENT = 50;

function presetOf({ draft }: LayoutEditor): HudPresetKey | null {
    if (draft.standard) return 'standard';

    const match = (['moreMap', 'video'] as const).find((key) =>
        jsonEqual(draft.blocks, HUD_PRESETS[key])
    );

    return match ?? null;
}

function StageControls({ editor }: { editor: LayoutEditor }) {
    const t = useTranslations('battleInterface');

    const { view, edit } = editor;

    return (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <HudSegmented
                id="hud-preset"
                label={t('editor.blockList')}
                value={presetOf(editor)}
                options={(['standard', 'moreMap', 'video'] as const).map(
                    (value) => ({ value, label: t(`presets.${value}`) })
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

function StageNotes({ editor }: { editor: LayoutEditor }) {
    const t = useTranslations('battleInterface');

    const { resolved } = editor.view;

    if (!resolved) return null;

    const { openShare, folded } = resolved;

    return (
        <div aria-live="polite" className="space-y-1 text-sm">
            <p>{t('editor.mapVisible', { percent: openShare })}</p>
            {openShare < LOW_MAP_PERCENT && (
                <p className="text-hud-danger">{t('editor.mapLow')}</p>
            )}
            {folded.length > 0 && (
                <p className="text-hud-muted">
                    {t('editor.folded', {
                        names: folded.map((id) => t(`blocks.${id}`)).join(', '),
                    })}
                </p>
            )}
        </div>
    );
}

export function InterfaceEditor({
    campaignId,
    rules,
}: {
    campaignId: string;
    rules: Ruleset;
}) {
    const t = useTranslations('battleInterface');

    const compact = useIsCompact();

    const editor = useLayoutEditor(campaignId);

    const { edit, save, draft } = editor;

    const actions = (
        <>
            <HudIconButton
                title={t('editor.undo')}
                disabled={!edit.canUndo}
                onClick={edit.undo}
            >
                <Undo2 className="size-4" aria-hidden />
            </HudIconButton>
            <HudIconButton
                title={t('editor.redo')}
                disabled={!edit.canRedo}
                onClick={edit.redo}
            >
                <Redo2 className="size-4" aria-hidden />
            </HudIconButton>
            <SaveButton
                status={save.pending ? 'saving' : 'idle'}
                dirty={save.dirty}
                label={t('editor.save')}
                onClick={() => void save.run()}
            />
        </>
    );

    return (
        <HudPage width={compact ? 'narrow' : 'wide'}>
            <HudPageHeader
                title={t('title')}
                subtitle={
                    compact
                        ? t('editor.desktopOnly')
                        : draft.standard && t('editor.gridNote')
                }
                actions={actions}
            />
            <OnboardingHint id="dm.battle-interface" className="mb-3" />
            {compact ? (
                <ActionOrder editor={editor} />
            ) : (
                <HudSplit
                    aside={{
                        title: t('editor.blockList'),
                        width: 'md',
                        mobile: 'stack',
                        content: (
                            <div className="space-y-3">
                                <BlockPanel editor={editor} />
                                <BlockList editor={editor} />
                                <ActionOrder editor={editor} />
                            </div>
                        ),
                    }}
                >
                    <div className="space-y-3">
                        <StageControls editor={editor} />
                        <HudStage
                            editor={editor}
                            scene={{ campaignId, rules }}
                        />
                        <StageNotes editor={editor} />
                    </div>
                </HudSplit>
            )}
        </HudPage>
    );
}
