'use client';

import { useTranslations } from 'next-intl';
import { Lock } from 'lucide-react';

import { BLOCK_ICONS } from './block-icons';

import { HudButton } from '@/components/hud';
import { Switch } from '@/components/ui/switch';
import { HUD_BLOCKS, HUD_PRIORITY } from '@/lib/constants/battle/hud';
import type { LayoutEditor } from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';
import { toggleBlock } from '@/lib/utils/battle/hud-layout';

export function BlockList({ editor }: { editor: LayoutEditor }) {
    const t = useTranslations('battleInterface');

    const { draft, view, selected, edit } = editor;

    const ids = HUD_PRIORITY.filter((id) => {
        const { audience } = HUD_BLOCKS[id];

        return audience === 'all' || audience === view.viewer;
    });

    return (
        <section aria-label={t('editor.blockList')} className="space-y-1">
            <h2 className="hud-label">{t('editor.blockList')}</h2>
            <ul className="space-y-1">
                {ids.map((id) => {
                    const Icon = BLOCK_ICONS[id];

                    const { required, warnOff } = HUD_BLOCKS[id];

                    const on = !!draft.blocks[id];

                    const name = t(`blocks.${id}`);

                    return (
                        <li key={id} data-testid={`row-${id}`}>
                            <div className="flex items-center gap-2">
                                <HudButton
                                    aria-pressed={selected.id === id}
                                    onClick={() => selected.select(id)}
                                    className={cn(
                                        'flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left text-sm',
                                        selected.id === id &&
                                            'bg-hud-panel-2 text-hud-accent-fg',
                                        !on && 'text-hud-faint'
                                    )}
                                >
                                    <Icon
                                        className="size-4 shrink-0"
                                        aria-hidden
                                    />
                                    <span className="truncate">{name}</span>
                                </HudButton>
                                {required ? (
                                    <span
                                        role="img"
                                        aria-label={t('editor.required')}
                                        title={t('editor.required')}
                                        className="flex w-11 justify-center text-hud-faint"
                                    >
                                        <Lock className="size-4" aria-hidden />
                                    </span>
                                ) : (
                                    <Switch
                                        aria-label={t('editor.show', { name })}
                                        checked={on}
                                        disabled={
                                            !on &&
                                            !toggleBlock(draft.blocks, id, true)
                                        }
                                        onCheckedChange={(next) =>
                                            edit.toggle(id, next)
                                        }
                                    />
                                )}
                            </div>
                            {!on && warnOff && (
                                <p className="px-2 text-xs text-hud-muted">
                                    {t('editor.warnOff')}
                                </p>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
