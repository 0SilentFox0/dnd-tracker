'use client';

import { type ReactNode, useId } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
    Frame,
    Grid3x3,
    LayoutGrid,
    Magnet,
    Map as MapIcon,
    Maximize,
    Proportions,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';

import { CompassRose } from './CompassRose';
import { SaveState } from './SaveState';
import { ScreenSelect } from './ScreenSelect';
import { TopActions } from './TopActions';

import { HudIconButton, HudSegmented } from '@/components/hud';
import { HudChipTabs } from '@/components/hud/page';
import type {
    LayoutEditorOf,
    useStageView,
} from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { UiScreen } from '@/types/battle/interface';

const TABS: Record<UiScreen, string> = {
    battle: 'dm/interface',
    world: 'dm/world/interface',
};

function presetOf<Id extends string>({ draft, def }: LayoutEditorOf<Id>) {
    if (draft.standard) return 'standard';

    const match = Object.keys(def.presets).find((key) =>
        jsonEqual(draft.blocks, def.presets[key])
    );

    return match ?? null;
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
                className="ie-caption flex items-center gap-1.5 text-xs text-hud-ink [&_svg]:text-hud-accent-fg"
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
                'ie-tool rounded-lg border border-hud-line text-hud-ink',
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

    return (
        <header className="ie-top">
            <Link
                href={`/campaigns/${campaignId}/dm/rules`}
                aria-label={t('editor.back')}
                title={t('editor.back')}
                className="ie-logo ds-interactive rounded-full text-hud-accent-fg"
            >
                <CompassRose className="ie-compass size-14" />
            </Link>
            <div className="ie-title flex min-w-0 items-center gap-3">
                <h1 className="truncate text-2xl font-semibold text-hud-ink">
                    {title}
                </h1>
                <span className="h-6 w-px bg-hud-faint-deco" aria-hidden />
                <SaveState dirty={save.dirty} at={save.savedAt} />
            </div>
            <TopActions
                editor={editor}
                onPreview={() => stage.setPreview(true)}
            />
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
                    <ScreenSelect view={view} />
                </Group>
            </div>
        </header>
    );
}
