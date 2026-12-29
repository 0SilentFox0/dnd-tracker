'use client';

import { type ReactNode, useId } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import {
    CircleCheck,
    Eye,
    Frame,
    Grid3x3,
    LayoutGrid,
    Magnet,
    Map as MapIcon,
    Maximize,
    Monitor,
    Pencil,
    Proportions,
    Redo2,
    Save,
    Undo2,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';

import { HudIconButton, HudSegmented } from '@/components/hud';
import { HudChipTabs } from '@/components/hud/page';
import { CompassMark } from '@/components/scenario/desk/ornaments';
import { Button } from '@/components/ui/button';
import { SaveButton } from '@/components/ui/save-button';
import { SelectField } from '@/components/ui/select-field';
import {
    type LayoutEditorOf,
    useShortcutLabels,
    type useStageView,
} from '@/lib/hooks/battle-interface';
import { useNow } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import { formatRelative } from '@/lib/utils/common/format/relative-time';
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

const MINUTE_MS = 60_000;

function presetOf<Id extends string>({ draft, def }: LayoutEditorOf<Id>) {
    if (draft.standard) return 'standard';

    const match = Object.keys(def.presets).find((key) =>
        jsonEqual(draft.blocks, def.presets[key])
    );

    return match ?? null;
}

function SaveState({ dirty, at }: { dirty: boolean; at: number | null }) {
    const t = useTranslations('battleInterface.editor');

    const locale = useLocale();

    const now = useNow(MINUTE_MS, !dirty && !!at);

    const ago =
        at && now - at >= MINUTE_MS
            ? formatRelative(new Date(at).toISOString(), locale, now, 'short')
            : null;

    return (
        <span
            aria-live="polite"
            className={cn(
                'flex shrink-0 items-center gap-2 text-sm',
                dirty ? 'text-hud-accent-fg' : 'text-hud-good'
            )}
        >
            {dirty ? (
                <span
                    className="size-2 rounded-full bg-hud-accent"
                    aria-hidden
                />
            ) : (
                <CircleCheck className="size-5" aria-hidden />
            )}
            {dirty ? t('unsaved') : ago ? t('savedAgo', { ago }) : t('saved')}
        </span>
    );
}

/** One captioned group of the tool panel */
function Group({
    icon,
    caption,
    children,
}: {
    icon: ReactNode;
    caption: string;
    children: ReactNode;
}) {
    const id = useId();

    return (
        <div role="group" aria-labelledby={id} className="ie-panel-group">
            <p
                id={id}
                className="ie-caption flex items-center gap-1.5 text-xs text-hud-muted"
            >
                {icon}
                {caption}
            </p>
            <div className="flex items-center gap-1.5">{children}</div>
        </div>
    );
}

function Tool({
    label,
    title = label,
    pressed,
    onClick,
    children,
}: {
    label: string;
    title?: string;
    /** a toggle; absent = a plain action */
    pressed?: boolean;
    onClick(): void;
    children: ReactNode;
}) {
    return (
        <HudIconButton
            aria-label={label}
            title={title}
            aria-pressed={pressed}
            className={cn(
                'border border-hud-line text-hud-ink',
                pressed &&
                    'border-hud-accent bg-hud-accent/20 text-hud-accent-fg'
            )}
            onClick={onClick}
        >
            {children}
        </HudIconButton>
    );
}

function CanvasTools({ stage }: { stage: ReturnType<typeof useStageView> }) {
    const t = useTranslations('battleInterface.editor');

    const percent = `${Math.round(stage.zoom * 100)}%`;

    return (
        <Group
            icon={<Frame className="size-3.5" aria-hidden />}
            caption={`${t('groups.canvas')} · ${percent}`}
        >
            <Tool label={t('zoomOut')} onClick={stage.zoomOut}>
                <ZoomOut className="size-4" aria-hidden />
            </Tool>
            <Tool label={t('zoomIn')} onClick={stage.zoomIn}>
                <ZoomIn className="size-4" aria-hidden />
            </Tool>
            <Tool
                label={t('fit')}
                title={`${t('fit')} · ${percent}`}
                onClick={stage.fit}
            >
                <Maximize className="size-4" aria-hidden />
            </Tool>
            <Tool
                label={t('grid')}
                pressed={stage.grid}
                onClick={() => stage.setGrid(!stage.grid)}
            >
                <Grid3x3 className="size-4" aria-hidden />
            </Tool>
            <Tool
                label={t('guides')}
                pressed={stage.guides}
                onClick={() => stage.setGuides(!stage.guides)}
            >
                <Magnet className="size-4" aria-hidden />
            </Tool>
        </Group>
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

    const keys = useShortcutLabels();

    return (
        <header className="ie-top">
            <Link
                href={`/campaigns/${campaignId}/dm/rules`}
                aria-label={t('editor.back')}
                title={t('editor.back')}
                className="ie-logo ds-interactive rounded-full text-hud-accent-fg"
            >
                <CompassMark
                    className="size-14 [--sd-bg:var(--palette-page)]"
                />
            </Link>
            <div className="ie-title flex min-w-0 items-center gap-3">
                <h1 className="truncate text-2xl font-semibold text-hud-ink">
                    {title}
                </h1>
                <span className="h-6 w-px bg-hud-faint-deco" aria-hidden />
                <SaveState dirty={save.dirty} at={save.savedAt} />
            </div>
            <div className="ie-actions flex items-center justify-end gap-2">
                <Button aria-pressed>
                    <Pencil aria-hidden />
                    {t('editor.editorMode')}
                </Button>
                <Button
                    variant="outline"
                    aria-pressed={false}
                    onClick={() => stage.setPreview(true)}
                >
                    <Eye aria-hidden />
                    {t('editor.preview')}
                </Button>
                <span className="h-6 w-px bg-hud-faint-deco" aria-hidden />
                <div className="ie-group">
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
            <div className="ie-panel">
                <Group
                    icon={<MapIcon className="size-3.5" aria-hidden />}
                    caption={t('editor.groups.mode')}
                >
                    <HudChipTabs
                        ariaLabel={t('tabs.label')}
                        items={(Object.keys(TABS) as UiScreen[]).map((key) => ({
                            key,
                            label: t(`tabs.${key}`),
                            href: `/campaigns/${campaignId}/${TABS[key]}`,
                            active: key === def.key,
                        }))}
                    />
                </Group>
                <Group
                    icon={<LayoutGrid className="size-3.5" aria-hidden />}
                    caption={t('editor.groups.view')}
                >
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
                        classNames={{ root: 'flex-nowrap' }}
                    />
                </Group>
                <CanvasTools stage={stage} />
                <Group
                    icon={<Proportions className="size-3.5" aria-hidden />}
                    caption={t('editor.groups.resolution')}
                >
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
                        triggerClassName="h-8 w-32"
                    />
                </Group>
            </div>
        </header>
    );
}
