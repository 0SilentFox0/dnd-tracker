'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
    Flag,
    Flashlight,
    Lightbulb,
    type LucideIcon,
    Moon,
    Palette,
    PencilRuler,
    Shuffle,
    Sparkles,
    VenetianMask,
} from 'lucide-react';

import { MazeGenerateDialog } from '../dialogs/MazeGenerateDialog';
import { MazeIllusionDialog } from '../dialogs/MazeIllusionDialog';
import { MazeReshuffleDialog } from '../dialogs/MazeReshuffleDialog';
import { MazeViewerMenu } from './MazeViewerMenu';

import { LookPanel } from '@/components/battle/map/look/LookPanel';
import { HudButton, HudIconButton } from '@/components/hud';
import { Presence } from '@/components/ui/presence';
import { MAZE_LIMITS } from '@/lib/constants/battle';
import { useBattleSceneData } from '@/lib/hooks/battle';
import { type MazeTool, type MazeTools } from '@/lib/hooks/battle/modes/maze';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { cn } from '@/lib/utils';

const EDIT_TOOLS = [
    'walls',
    'exit',
    'teleport',
    'fog',
] as const satisfies readonly MazeTool[];

const isEditTool = (tool: MazeTool) =>
    (EDIT_TOOLS as readonly MazeTool[]).includes(tool);

const isLookTool = (tool: MazeTool) => tool === 'paint' || tool === 'light';

function ToolButton({
    active,
    onClick,
    label,
    icon: Icon,
}: {
    active?: boolean;
    onClick: () => void;
    label: string;
    icon: LucideIcon;
}) {
    return (
        <HudIconButton
            aria-label={label}
            title={label}
            aria-pressed={active}
            onClick={onClick}
            className={cn(
                'shrink-0 rounded-lg border pointer-coarse:min-h-8 pointer-coarse:min-w-8',
                active
                    ? 'border-hud-accent bg-hud-accent text-hud-accent-ink'
                    : 'border-transparent bg-[color-mix(in_srgb,var(--hud-bone)_5%,transparent)] text-[var(--ink)]'
            )}
        >
            <Icon aria-hidden className="size-4" />
        </HudIconButton>
    );
}

function Divider() {
    return (
        <span aria-hidden className="my-0.5 h-px w-6 shrink-0 bg-white/15" />
    );
}

function PaletteButton({
    active,
    onClick,
    label,
}: {
    active: boolean;
    onClick: () => void;
    label: string;
}) {
    return (
        <HudButton
            type="button"
            aria-pressed={active}
            onClick={onClick}
            className={cn(
                'h-8 shrink-0 rounded-lg border bg-black/60 px-2 text-xs hover:bg-black/80',
                active
                    ? 'border-hud-accent text-hud-ink'
                    : 'border-hud-rule text-hud-muted'
            )}
        >
            {label}
        </HudButton>
    );
}

export function MazeToolbar({ tools }: { tools: MazeTools; tall?: boolean }) {
    const t = useTranslations('battleDm.maze');

    const tSetup = useTranslations('battleSetup.map');

    const tMaps = useTranslator('maps');

    const [dialog, setDialog] = useState<
        'generate' | 'reshuffle' | 'illusion' | null
    >(null);

    const { battle } = useBattleSceneData();

    const {
        state: { canGenerate, tool, dark, dynamicLight, heroes },
        actions,
        asHero,
        illusion,
    } = tools;

    const editing = isEditTool(tool);

    const close = (open: boolean) => !open && setDialog(null);

    return (
        <>
            {canGenerate && (
                <ToolButton
                    icon={Sparkles}
                    label={t('toolbar.generate')}
                    onClick={() => setDialog('generate')}
                />
            )}
            <ToolButton
                icon={Shuffle}
                label={t('toolbar.reshuffle')}
                onClick={() => setDialog('reshuffle')}
            />
            <Divider />
            <ToolButton
                icon={PencilRuler}
                label={t('toolbar.edit')}
                active={editing}
                onClick={() => actions.setTool(editing ? 'none' : 'walls')}
            />
            <ToolButton
                icon={VenetianMask}
                label={t('toolbar.illusion')}
                active={illusion.pairs.length > 0}
                onClick={() => setDialog('illusion')}
            />
            <ToolButton
                icon={Palette}
                label={tSetup('panels.look')}
                active={tool === 'paint'}
                onClick={() =>
                    actions.setTool(tool === 'paint' ? 'none' : 'paint')
                }
            />
            <Divider />
            <ToolButton
                icon={Lightbulb}
                label={tMaps('editor.art.lights')}
                active={tool === 'light'}
                onClick={() =>
                    actions.setTool(tool === 'light' ? 'none' : 'light')
                }
            />
            <ToolButton
                icon={Moon}
                label={t('toolbar.dark')}
                active={dark}
                onClick={actions.toggleDark}
            />
            <ToolButton
                icon={Flashlight}
                label={t('toolbar.dynamicLight')}
                active={dynamicLight}
                onClick={actions.toggleDynamicLight}
            />
            {canGenerate && (
                <>
                    <Divider />
                    <ToolButton
                        icon={Flag}
                        label={t('toolbar.scatterStarts')}
                        onClick={actions.scatterStarts}
                    />
                </>
            )}
            <Divider />
            <MazeViewerMenu asHero={asHero} heroes={heroes} />
            <Presence show={dialog === 'generate'}>
                {(open) => (
                    <MazeGenerateDialog
                        open={open}
                        onOpenChange={close}
                        difficulty={battle.map?.maze?.difficulty ?? 'medium'}
                        shape={battle.map?.maze?.shape ?? 'square'}
                        size={battle.map?.cols ?? MAZE_LIMITS.minSide}
                        onSubmit={actions.generate}
                    />
                )}
            </Presence>
            <Presence show={dialog === 'reshuffle'}>
                {(open) => (
                    <MazeReshuffleDialog
                        open={open}
                        onOpenChange={close}
                        onSubmit={actions.reshuffle}
                    />
                )}
            </Presence>
            <Presence show={dialog === 'illusion'}>
                {(open) => (
                    <MazeIllusionDialog
                        open={open}
                        onOpenChange={close}
                        campaignId={battle.campaignId}
                        heroes={heroes}
                        groups={illusion.groups}
                        onApply={illusion.set}
                        onClear={illusion.clear}
                    />
                )}
            </Presence>
        </>
    );
}

const HINT_TOOLS = ['walls', 'exit', 'teleport', 'fog', 'placeUnit'] as const;

const hasHint = (tool: MazeTool): tool is (typeof HINT_TOOLS)[number] =>
    (HINT_TOOLS as readonly MazeTool[]).includes(tool);

export function MazeEditPalette({ tools }: { tools: MazeTools }) {
    const t = useTranslations('battleDm.maze');

    const {
        state: { tool, awaitingExit },
        actions: { setTool },
    } = tools;

    if (tool === 'none') return null;

    if (isLookTool(tool))
        return (
            <div
                data-slot="maze-look-panel"
                className="pointer-events-auto max-h-[60vh] w-72 max-w-full overflow-y-auto rounded-lg border border-hud-rule bg-black/70 p-2"
            >
                <LookPanel
                    look={tools.look}
                    tool={tool === 'light' ? 'light' : 'paint'}
                />
            </div>
        );

    const hint = awaitingExit
        ? t('hints.awaitingExit')
        : hasHint(tool)
          ? t(`hints.${tool}`)
          : '';

    return (
        <div className="flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-1.5 rounded-lg border border-hud-rule bg-black/70 p-1.5 text-xs">
            {isEditTool(tool) &&
                !awaitingExit &&
                EDIT_TOOLS.map((value) => (
                    <PaletteButton
                        key={value}
                        active={tool === value}
                        onClick={() => setTool(value)}
                        label={t(`tools.${value}`)}
                    />
                ))}
            <span className="text-hud-muted">{t('palette', { hint })}</span>
        </div>
    );
}
