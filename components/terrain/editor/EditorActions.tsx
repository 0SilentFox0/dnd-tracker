import { useTranslations } from 'next-intl';
import { Palette, Save, X } from 'lucide-react';

import { HotkeyPopover } from './HotkeyPopover';
import type { ToolbarTool } from './TerrainToolbar';

import { Button } from '@/components/ui/button';
import type { TerrainWorkbench } from '@/lib/hooks/terrain';

interface EditorActionsProps {
    session: TerrainWorkbench['session'];
    /** Phone layout: icons only. */
    compact: boolean;
    hotkeys: { tools: ToolbarTool[]; open: boolean; onOpenChange(open: boolean): void };
    /** Omit when the mode has no style panel. */
    style?: { open: boolean; onToggle(): void };
    onCancel(): void;
}

/** Right side of the header: progress of the save, help, style, cancel and save. */
export function EditorActions({ session, compact, hotkeys, style, onCancel }: EditorActionsProps) {
    const t = useTranslations('terrain.editor');

    const { busy, phase, unsaved, save } = session;

    const size = compact ? 'icon' : 'default';

    const status = phase === 'baking' ? t('baking') : phase === 'uploading' ? t('uploading') : t('saving');

    return (
        <>
            {busy && <span className="max-w-24 truncate text-sm text-hud-muted">{status}</span>}
            <HotkeyPopover
                title={t('hotkeys.title')}
                open={hotkeys.open}
                onOpenChange={hotkeys.onOpenChange}
                tools={hotkeys.tools.map(({ hotkey, name }) => ({ keys: hotkey, label: name }))}
                core={[
                    { keys: 'Ctrl+Z', label: t('undo') },
                    { keys: 'Shift+Ctrl+Z', label: t('redo') },
                    ...(style ? [{ keys: 'Y', label: t('style.button') }] : []),
                    { keys: '[ ]', label: t('hotkeys.size') },
                    { keys: '0', label: t('zoom.fit') },
                    { keys: '1', label: t('zoom.actual') },
                    { keys: 'Esc', label: t('cancel') },
                ]}
            />
            {style && (
                <Button
                    variant="outline"
                    size={size}
                    aria-label={t('style.button')}
                    title={t('style.button')}
                    aria-expanded={style.open}
                    onClick={style.onToggle}
                >
                    <Palette aria-hidden />
                    {!compact && (
                        <>
                            {t('style.button')}
                            <kbd className="rounded-sm border border-hud-faint-deco px-1 text-xs">Y</kbd>
                        </>
                    )}
                </Button>
            )}
            <Button
                variant="outline"
                size={size}
                aria-label={t('cancel')}
                title={t('cancel')}
                onClick={onCancel}
                disabled={busy}
            >
                {compact ? <X aria-hidden /> : t('cancel')}
            </Button>
            <Button onClick={save} disabled={busy || !unsaved}>
                <Save aria-hidden />
                {t('save')}
            </Button>
        </>
    );
}
