'use client';

import { useTranslations } from 'next-intl';

import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { EDITOR_HOTKEYS, SAY_HOTKEY_MAC } from '@/lib/constants/editor-hotkeys';
import { useIsMac } from '@/lib/hooks/common';
import { hotkeyLabel } from '@/lib/utils/common/browser/hotkey';

const ROWS = [
    ['J / K', 'sections'],
    ['] / [', 'scenes'],
    ['T', 'drawer'],
    ['H', 'panel'],
    ['F / Esc', 'focus'],
    ['E', 'edit'],
    ['?', 'help'],
    ['N', 'nextRow'],
    ['M', 'sound'],
] as const;

export function DeskKeysDialog({
    open,
    onOpenChange,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const t = useTranslations('scenarioDesk.keys');

    const tTools = useTranslations('scenario.toolbar');

    const tShow = useTranslations('show.transport');

    const mac = useIsMac();

    // the transport labels carry their hotkey in brackets; here it has its own column
    const bare = (label: string) => label.replace(/\s*\(.*\)$/, '');

    const rows = [
        ...ROWS.map(([keys, label]) => [keys, t(label)]),
        ['←', bare(tShow('prev'))],
        ['→', bare(tShow('next'))],
        ['B', tShow('curtain')],
        ...(
            [
                [EDITOR_HOTKEYS.secret, tTools('secret')],
                [EDITOR_HOTKEYS.readAloud, tTools('readAloud')],
                [mac ? SAY_HOTKEY_MAC : EDITOR_HOTKEYS.say, tTools('say')],
                [EDITOR_HOTKEYS.save, t('save')],
            ] as const
        ).map(([chord, label]) => [hotkeyLabel(chord, mac), label]),
    ];

    return (
        <ResponsiveDialog
            hud
            size="sm"
            open={open}
            onOpenChange={onOpenChange}
            title={t('title')}
        >
            <dl className="sd-keys">
                {rows.map(([keys, label]) => (
                    <div key={keys}>
                        <dt>{label}</dt>
                        <dd>
                            <kbd>{keys}</kbd>
                        </dd>
                    </div>
                ))}
            </dl>
        </ResponsiveDialog>
    );
}
