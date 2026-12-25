import { useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';

import { btn, primaryBtn } from '../attack/shared';
import { MapAimPanel } from '../MapAimPanel';

import { Portrait } from '@/components/battle/hud';
import { HudButton, HudToggleChip } from '@/components/hud';
import type { useSpellBook } from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';

type Book = ReturnType<typeof useSpellBook>;

const footerBtn =
    'hud-sc h-10 min-w-0 flex-1 whitespace-nowrap border border-white/20 px-2 text-sm';

type AimT = ReturnType<typeof useTranslations<'battleWizards.spell.aim'>>;

function hintOf({ state }: Book, tw: AimT): string {
    const pick = state.pick;

    if (pick?.targetMode === 'template') return tw('template');

    if (pick?.chain) return tw('chain');

    if (pick?.targetMode === 'multi')
        return pick.maxTargets !== undefined
            ? tw('multiMax', {
                  count: state.targetIds.length,
                  max: pick.maxTargets,
              })
            : tw('multi', { count: state.targetIds.length });

    return tw('single');
}

const listClass = (slot: boolean) =>
    cn('mt-2 space-y-1 overflow-y-auto', slot ? 'max-h-[76px]' : 'max-h-40');

const rowClass = 'flex h-9 items-center gap-2';

function AffectedList({
    targets,
    slot,
}: {
    targets: ReturnType<Book['view']['aimPreviewAt']>['targets'];
    slot: boolean;
}) {
    const tw = useTranslations('battleWizards.spell.aim');

    return (
        <ul aria-label={tw('hit')} className={listClass(slot)}>
            {targets.length === 0 && (
                <li className="text-sm text-[var(--hud-muted)] italic">
                    {tw('hitNone')}
                </li>
            )}
            {targets.map(({ participant, ally }) => (
                <li key={participant.basicInfo.id} className={rowClass}>
                    <Portrait participant={participant} size={24} />
                    <span className="hud-sc text-sm font-bold">
                        {participant.basicInfo.name}
                    </span>
                    {ally && (
                        <span className="ml-auto text-xs text-hud-ink">
                            {tw('ally')}
                        </span>
                    )}
                </li>
            ))}
        </ul>
    );
}

function PickedTargets({ book, slot }: { book: Book; slot: boolean }) {
    const tw = useTranslations('battleWizards.spell.aim');

    const { state, view, actions } = book;

    const chosen = state.targetIds.flatMap(
        (id) => view.namedTargets.find((t) => t.basicInfo.id === id) ?? []
    );

    return (
        <>
            {view.unplaced.length > 0 && (
                <div
                    role="group"
                    aria-label={tw('unplaced')}
                    className={cn(
                        'mt-2 flex flex-wrap items-center gap-1.5 overflow-y-auto',
                        slot ? 'max-h-[76px]' : 'max-h-40'
                    )}
                >
                    <span className="text-xs text-hud-soft">
                        {tw('unplaced')}
                    </span>
                    {view.unplaced.map(({ basicInfo: { id, name } }) => (
                        <HudToggleChip
                            key={id}
                            active={state.targetIds.includes(id)}
                            onClick={() => actions.pickTarget(id)}
                        >
                            {name}
                        </HudToggleChip>
                    ))}
                </div>
            )}
            {chosen.length > 0 && (
                <ul aria-label={tw('chosen')} className={listClass(slot)}>
                    {chosen.map((p, i) => (
                        <li key={p.basicInfo.id} className={rowClass}>
                            <Portrait participant={p} size={24} />
                            <span className="hud-sc text-sm font-bold">
                                {state.pick?.chain ? `${i + 1}. ` : ''}
                                {p.basicInfo.name}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </>
    );
}

export function SpellAimPanel({
    book,
    spellName,
}: {
    book: Book;
    spellName: string;
}) {
    const tw = useTranslations('battleWizards.spell.aim');

    const ts = useTranslations('battleWizards.spell.cast');

    const tc = useTranslations('common.actions');

    const { state, view, actions } = book;

    const hover = useSyncExternalStore(
        view.hover.subscribe,
        view.hover.get,
        () => null
    );

    const aimPreview = hover ? view.aimPreviewAt(hover) : null;

    const template = state.pick?.targetMode === 'template';

    const confirmable =
        !template &&
        (state.pick?.targetMode === 'multi' ||
            !!state.pick?.chain ||
            !!state.reaiming);

    return (
        <MapAimPanel
            ariaLabel={tw('ariaLabel')}
            title={spellName}
            hint={hintOf(book, tw)}
            footer={
                <>
                    <HudButton
                        type="button"
                        onClick={actions.back}
                        className={footerBtn}
                    >
                        ← {tc('back')}
                    </HudButton>
                    <HudButton
                        type="button"
                        onClick={actions.close}
                        className={footerBtn}
                    >
                        {tc('cancel')}
                    </HudButton>
                    {confirmable && (
                        <HudButton
                            type="button"
                            disabled={state.targetIds.length === 0}
                            onClick={actions.confirmTargets}
                            className={cn(
                                btn,
                                primaryBtn,
                                'h-10 min-w-0 flex-1 px-2 text-sm whitespace-nowrap disabled:opacity-50'
                            )}
                        >
                            {state.reaiming ? ts('nextSummary') : tw('next')}
                        </HudButton>
                    )}
                </>
            }
        >
            {(slot) =>
                template ? (
                    aimPreview && (
                        <AffectedList
                            targets={aimPreview.targets}
                            slot={slot}
                        />
                    )
                ) : (
                    <PickedTargets book={book} slot={slot} />
                )
            }
        </MapAimPanel>
    );
}
