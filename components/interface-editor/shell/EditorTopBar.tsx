'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
    Eye,
    Grid3x3,
    Magnet,
    Maximize,
    Monitor,
    Redo2,
    Save,
    Undo2,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';

import { HudIconButton, HudSegmented } from '@/components/hud';
import { HudChipTabs, HudPill } from '@/components/hud/page';
import { BrandMark } from '@/components/landing/parts';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SaveButton } from '@/components/ui/save-button';
import { SelectField } from '@/components/ui/select-field';
import { Switch } from '@/components/ui/switch';
import type {
    LayoutEditorOf,
    useStageView,
} from '@/lib/hooks/battle-interface';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { UiScreen } from '@/types/battle/interface';

const TABS: Record<UiScreen, string> = {
    battle: 'dm/interface',
    world: 'dm/world/interface',
};

const SCREENS = [
    [1366, 768],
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
                className="data-[state=checked]:border-hud-move data-[state=checked]:bg-hud-move"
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

    const { view, edit, save, def } = editor;

    return (
        <header className="ie-top flex items-center gap-3">
            <Link
                href={`/campaigns/${campaignId}/dm/rules`}
                aria-label={t('editor.exit')}
                title={t('editor.exit')}
                className="ds-interactive shrink-0 rounded-xl"
            >
                <BrandMark className="size-16" />
            </Link>
            <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-3">
                    <h1 className="hud-sc truncate text-xl text-hud-ink">
                        {title}
                    </h1>
                    <span aria-live="polite">
                        <HudPill tone={save.dirty ? 'accent' : 'meta'}>
                            {t(
                                save.dirty
                                    ? 'editor.unsaved'
                                    : 'editor.saved'
                            )}
                        </HudPill>
                    </span>
                    <div className="ml-auto flex gap-1">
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
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-[1680px]:gap-x-5">
                    <div className="shrink-0">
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
                    />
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
                    />
                    <div className="flex items-center gap-1.5">
                        <Monitor
                            className="size-4 text-hud-muted"
                            aria-hidden
                        />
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
                    <div className="flex items-center">
                        <HudIconButton
                            title={t('editor.zoomOut')}
                            onClick={stage.zoomOut}
                        >
                            <ZoomOut className="size-4" aria-hidden />
                        </HudIconButton>
                        <HudIconButton
                            title={t('editor.zoomIn')}
                            onClick={stage.zoomIn}
                        >
                            <ZoomIn className="size-4" aria-hidden />
                        </HudIconButton>
                        <HudIconButton
                            title={t('editor.fit')}
                            onClick={stage.fit}
                        >
                            <Maximize className="size-4" aria-hidden />
                        </HudIconButton>
                    </div>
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
                    <div className="ml-auto flex items-center gap-2">
                        <Button
                            variant="outline"
                            title={t('editor.preview')}
                            onClick={() => stage.setPreview(true)}
                        >
                            <Eye aria-hidden />
                            <span className={WIDE_ONLY}>
                                {t('editor.preview')}
                            </span>
                        </Button>
                        <SaveButton
                            status={save.pending ? 'saving' : 'idle'}
                            dirty={save.dirty}
                            onClick={() => void save.run()}
                        >
                            <Save className="mr-2 inline size-4" aria-hidden />
                            {t('editor.save')}
                        </SaveButton>
                    </div>
                </div>
            </div>
        </header>
    );
}
