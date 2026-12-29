'use client';

import { useTranslations } from 'next-intl';

import { cellOf, cellsOfPx } from '../stage/stage-math';
import { PxField, SpacingFields } from './SpacingFields';
import { ZoneMap } from './ZoneMap';

import { Switch } from '@/components/ui/switch';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { baseOf, type HudKey } from '@/lib/utils/common/hud-layout';

function SwitchRow({
    label,
    state,
    checked,
    disabled,
    reason,
    onChange,
}: {
    label: string;
    /** the word beside the switch */
    state: string;
    checked: boolean;
    disabled?: boolean;
    reason?: string | false;
    onChange(on: boolean): void;
}) {
    return (
        <div>
            <div className="flex min-h-10 items-center justify-between gap-2">
                <span className="min-w-0">{label}</span>
                <div className="flex shrink-0 items-center gap-2">
                    <span>{state}</span>
                    <Switch
                        aria-label={label}
                        checked={checked}
                        disabled={disabled}
                        onCheckedChange={onChange}
                    />
                </div>
            </div>
            {reason && <p className="text-sm text-hud-muted">{reason}</p>}
        </div>
    );
}

export function GeneralTab<Id extends string>({
    editor,
    id,
    nameOf,
    error,
}: {
    editor: LayoutEditorOf<Id>;
    /** the selected block */
    id: HudKey<Id>;
    nameOf(id: HudKey<Id>): string;
    error?: { side: 'w' | 'h'; text: string } | null;
}) {
    const t = useTranslations('battleInterface.editor');

    const { view, draft, edit, def } = editor;

    const { registry, toggleBlock } = def.hud;

    const place = draft.blocks[id];

    const placed = view.resolved?.placed[id];

    const cell = cellOf(view.box);

    const { required } = registry.blocks[baseOf<Id>(id)];

    const locked = !!place?.lock;

    const stuck = !place && !toggleBlock(draft.blocks, id, true);

    const sides = [
        ['w', t('width')],
        ['h', t('height')],
    ] as const;

    return (
        <div className="space-y-3 text-base">
            <SwitchRow
                label={t('visibility')}
                state={t(place ? 'visible' : 'hidden')}
                checked={!!place}
                disabled={required || stuck || locked}
                reason={
                    required ? t('required') : stuck && t('noRoom')
                }
                onChange={(on) => edit.toggle(id, on)}
            />
            <SwitchRow
                label={t('lock')}
                state={t(locked ? 'locked' : 'unlocked')}
                checked={locked}
                disabled={!place}
                reason={
                    place ? locked && t('lockedNote') : t('hiddenBlock')
                }
                onChange={(on) => edit.lock(id, on)}
            />
            {place && (
                <>
                    <ZoneMap editor={editor} id={id} nameOf={nameOf} />
                    {placed ? (
                        <div>
                            <div className="grid grid-cols-2 gap-2">
                                {sides.map(([side, label]) => {
                                    const shown = placed.px[side];

                                    // margins and the gap are not part of the number
                                    const around =
                                        placed.cells[side] * cell[side] - shown;

                                    return (
                                        <div
                                            key={`${id}-${side}`}
                                            className="min-w-0 space-y-1"
                                        >
                                            <span className="text-sm text-hud-muted">
                                                {label}
                                            </span>
                                            <PxField
                                                label={label}
                                                value={Math.round(shown)}
                                                max={Math.round(view.box[side])}
                                                disabled={locked}
                                                onCommit={(value) =>
                                                    edit.resize(
                                                        {
                                                            [side]: cellsOfPx(
                                                                value + around,
                                                                cell[side]
                                                            ),
                                                        },
                                                        side,
                                                        id
                                                    )
                                                }
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                            {error && (
                                <p
                                    aria-hidden
                                    data-testid="refusal"
                                    className="text-sm text-hud-danger"
                                >
                                    {error.text}
                                </p>
                            )}
                        </div>
                    ) : (
                        <p className="text-hud-muted">{t('foldedBlock')}</p>
                    )}
                    <SpacingFields key={id} editor={editor} id={id} />
                </>
            )}
        </div>
    );
}
