'use client';

import { useTranslations } from 'next-intl';
import { Hammer, type LucideIcon, Play } from 'lucide-react';

import { useHudSlot } from '@/components/common/hud-grid/hud-slot-context';
import { ToolButton } from '@/components/world/nav/ToolButton';
import { VIEW_HOTKEYS, type WorldMode } from '@/lib/hooks/world';

const MODES: { key: WorldMode; Icon: LucideIcon }[] = [
    { key: 'build', Icon: Hammer },
    { key: 'play', Icon: Play },
];

export function ModeSwitch({
    value,
    onChange,
}: {
    value: WorldMode;
    onChange(mode: WorldMode): void;
}) {
    const t = useTranslations('worldEditor.mode');

    const tips = useTranslations('worldEditor.viewControls.tips');

    const column = useHudSlot()?.flow === 'col';

    return (
        <div
            data-slot="world-mode-switch"
            role="group"
            aria-label={t('label')}
            className={
                column
                    ? 'hud-tool-col-v flex flex-col items-center'
                    : 'hud-tool-col-h flex'
            }
        >
            {MODES.map(({ key, Icon }) => (
                <ToolButton
                    key={key}
                    label={t(key)}
                    Icon={Icon}
                    hint={{ hotkey: VIEW_HOTKEYS[key], tip: tips(key) }}
                    state={{ active: value === key }}
                    onClick={() => {
                        if (value !== key) onChange(key);
                    }}
                />
            ))}
        </div>
    );
}
