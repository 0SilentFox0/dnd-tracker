'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
    ArrowLeft,
    Eye,
    Grid3x3,
    Magnet,
    Monitor,
    Redo2,
    Save,
    Undo2,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';

import { HudButton, HudIconButton, HudSegmented } from '@/components/hud';
import { HudChipTabs, HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SaveButton } from '@/components/ui/save-button';
import { SelectField } from '@/components/ui/select-field';
import { Switch } from '@/components/ui/switch';
import {
    type LayoutEditorOf,
    useShortcutLabels,
    type useStageView,
} from '@/lib/hooks/battle-interface';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { UiScreen } from '@/types/battle/interface';

const TABS: Record<UiScreen, string> = {
    battle: 'dm/interface',
    world: 'dm/world/interface',
};

const SCREENS = [
    [1366, 768],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
] as const;

/** Words that give way to icons on a narrower window */
const WIDE_ONLY = 'max-[1679px]:sr-only';

function presetOf<Id extends string>({ draft, def }: LayoutEditorOf<Id>) {
    if (draft.standard) return 'standard';

    const match = Object.keys(def.presets).find((key) =>
        jsonEqual(draft.blocks, def.presets[key])
    );

    return match ?? null;
}

function StageToggle({
    icon,
    label,
    checked,
    onCheckedChange,
}: {
    icon: ReactNode;
    label: string;
    checked: boolean;
    onCheckedChange(on: boolean): void;
}) {
    return (
        <Label
            variant="plain"
            title={label}
            className="flex cursor-pointer items-center gap-1.5 text-sm text-hud-text"
        >
            {icon}
            <span className={WIDE_ONLY}>{label}</span>
            <Switch
                aria-label={label}
                checked={checked}
                onCheckedChange={onCheckedChange}
            />
        </Label>
    );
}

export function EditorTopBar<Id extends string>({
    campaignId,
    title,
    editor,
    stage,
}: {
    campaignId: string;
    title: string;
    editor: LayoutEditorOf<Id>;
    stage: ReturnType<typeof useStageView>;
}) {
    const t = useTranslations('battleInterface');

    const { view, edit, save, def, draft } = editor;

    const keys = useShortcutLabels();

    // only the battle has blocks that sit elsewhere on the screen without a layout
    const note =
        def.key === 'battle' ? 'editor.gridNoteBattle' : 'editor.gridNote';

    return (
        <header className="ie-top">
            <Link
                href={`/campaigns/${campaignId}/dm/rules`}
                aria-label={t('editor.exit')}
                title={t('editor.exit')}
                className="ie-logo ds-interactive flex flex-col items-center gap-0.5 rounded-xl border border-hud-line bg-hud-panel px-3 py-2 text-hud-ink"
            >
                <ArrowLeft className="size-6" aria-hidden />
                <span className="text-sm">{t('editor.back')}</span>
            </Link>
            <div className="ie-title flex min-w-0 items-center gap-3">
                <h1 className="hud-sc shrink-0 text-xl text-hud-ink">
                    {title}
                </h1>
                <span aria-live="polite" className="shrink-0">
                    <HudPill tone={save.dirty ? 'accent' : 'meta'}>
                        {t(save.dirty ? 'editor.unsaved' : 'editor.saved')}
                    </HudPill>
                </span>
                {draft.standard && (
                    <p
                        className="min-w-0 truncate text-sm text-hud-muted"
                        title={t(note)}
                    >
                        {t(note)}
                    </p>
                )}
            </div>
            <div className="ie-tools flex flex-wrap items-center gap-2">
                <div className="ie-group">
                    <HudChipTabs
                        ariaLabel={t('tabs.label')}
                        items={(Object.keys(TABS) as UiScreen[]).map((key) => ({
                            key,
                            label: t(`tabs.${key}`),
                            href: `/campaigns/${campaignId}/${TABS[key]}`,
                            active: key === def.key,
                        }))}
                    />
                </div>
                <div className="ie-group">
                    <HudSegmented
                        id="hud-preset"
                        label={t('editor.presets')}
                        value={presetOf(editor)}
                        options={['standard', ...Object.keys(def.presets)].map(
                            (value) => ({
                                value,
                                label: t(`presets.${value as 'standard'}`),
                            })
                        )}
                        onValueChange={edit.preset}
                        classNames={{ root: 'flex-nowrap gap-1' }}
                    />
                </div>
                <div className="ie-group">
                    <HudSegmented
                        id="hud-viewer"
                        label={t('editor.viewer')}
                        value={view.viewer}
                        options={[
                            { value: 'dm', label: t('editor.viewerDm') },
                            {
                                value: 'player',
                                label: t('editor.viewerPlayer'),
                            },
                        ]}
                        onValueChange={view.setViewer}
                        classNames={{ root: 'flex-nowrap gap-1' }}
                    />
                </div>
                <div className="ie-group" data-pad>
                    <Monitor className="size-4 text-hud-muted" aria-hidden />
                    <SelectField
                        aria-label={t('editor.screen')}
                        value={`${view.screen.w}x${view.screen.h}`}
                        options={SCREENS.map(([w, h]) => ({
                            value: `${w}x${h}`,
                            label: `${w}×${h}`,
                        }))}
                        onValueChange={(value) => {
                            const [w, h] = value.split('x').map(Number);

                            view.setScreen({ w, h });
                        }}
                        triggerClassName="w-32"
                    />
                </div>
                <div className="ie-group" data-pad>
                    <div className="flex items-center">
                        <HudIconButton
                            title={t('editor.zoomOut')}
                            onClick={stage.zoomOut}
                        >
                            <ZoomOut className="size-4" aria-hidden />
                        </HudIconButton>
                        <HudButton
                            aria-label={t('editor.fit')}
                            title={t('editor.fit')}
                            onClick={stage.fit}
                            className="h-8 min-w-12 rounded-lg px-1 text-center text-sm text-hud-text tabular-nums"
                        >
                            {Math.round(stage.zoom * 100)}%
                        </HudButton>
                        <HudIconButton
                            title={t('editor.zoomIn')}
                            onClick={stage.zoomIn}
                        >
                            <ZoomIn className="size-4" aria-hidden />
                        </HudIconButton>
                    </div>
                    <span className="h-5 w-px bg-hud-faint-deco" aria-hidden />
                    <StageToggle
                        icon={<Grid3x3 className="size-4" aria-hidden />}
                        label={t('editor.grid')}
                        checked={stage.grid}
                        onCheckedChange={stage.setGrid}
                    />
                    <StageToggle
                        icon={<Magnet className="size-4" aria-hidden />}
                        label={t('editor.guides')}
                        checked={stage.guides}
                        onCheckedChange={stage.setGuides}
                    />
                </div>
            </div>
            <div className="ie-actions flex items-center justify-end gap-2">
                <div className="flex gap-1">
                    <HudIconButton
                        size="md"
                        aria-label={t('editor.undo')}
                        title={
                            edit.canUndo
                                ? `${t('editor.undo')} (${keys.undo})`
                                : t('editor.undoNone')
                        }
                        aria-disabled={!edit.canUndo || undefined}
                        className="text-hud-ink aria-disabled:opacity-40"
                        onClick={edit.undo}
                    >
                        <Undo2 className="size-5" aria-hidden />
                    </HudIconButton>
                    <HudIconButton
                        size="md"
                        aria-label={t('editor.redo')}
                        title={
                            edit.canRedo
                                ? `${t('editor.redo')} (${keys.redo})`
                                : t('editor.redoNone')
                        }
                        aria-disabled={!edit.canRedo || undefined}
                        className="text-hud-ink aria-disabled:opacity-40"
                        onClick={edit.redo}
                    >
                        <Redo2 className="size-5" aria-hidden />
                    </HudIconButton>
                </div>
                <Button
                    variant="outline"
                    title={t('editor.preview')}
                    onClick={() => stage.setPreview(true)}
                >
                    <Eye aria-hidden />
                    <span className={WIDE_ONLY}>{t('editor.preview')}</span>
                </Button>
                <SaveButton
                    title={`${t('editor.save')} (${keys.save})`}
                    status={save.pending ? 'saving' : 'idle'}
                    dirty={save.dirty}
                    onClick={() => void save.run()}
                >
                    <Save className="mr-2 inline size-4" aria-hidden />
                    {t('editor.save')}
                </SaveButton>
            </div>
        </header>
    );
}
