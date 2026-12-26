'use client';

import { useTranslations } from 'next-intl';
import { Minus, Plus } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';

export function BlockPanel<Id extends string>({
    editor,
    nameOf,
}: {
    editor: LayoutEditorOf<Id>;
    nameOf(id: Id): string;
}) {
    const t = useTranslations('battleInterface');

    const { draft, selected, edit, def } = editor;

    const id = selected.id;

    const place = id ? draft.blocks[id] : null;

    if (!id || !place) return null;

    const sides = [
        ['w', t('editor.width')],
        ['h', t('editor.height')],
    ] as const;

    return (
        <section aria-label={nameOf(id)} className="ds-inset space-y-2 p-3">
            <h2 className="hud-label">{nameOf(id)}</h2>
            <p className="text-sm text-hud-muted">
                {t('editor.zone')}: {t(`zones.${place.z}`)}
            </p>
            {sides.map(([side, label]) => (
                <div key={side} className="flex items-center gap-2 text-sm">
                    <span className="order-0 flex-1">{label}</span>
                    {([-1, 1] as const).map((step) => {
                        const size = {
                            w: place.w,
                            h: place.h,
                            [side]: place[side] + step,
                        };

                        const stuck =
                            def.hud.resizeBlock(draft.blocks, id, size)[id]?.[side] ===
                            place[side];

                        return (
                            <HudIconButton
                                key={step}
                                title={`${label}: ${t(step < 0 ? 'editor.smaller' : 'editor.bigger')}`}
                                disabled={stuck}
                                className={step < 0 ? 'order-1' : 'order-3'}
                                onClick={() => edit.resize(size)}
                            >
                                {step < 0 ? (
                                    <Minus className="size-4" aria-hidden />
                                ) : (
                                    <Plus className="size-4" aria-hidden />
                                )}
                            </HudIconButton>
                        );
                    })}
                    <output className="order-2 w-8 text-center tabular-nums">
                        {place[side]}
                    </output>
                </div>
            ))}
        </section>
    );
}
