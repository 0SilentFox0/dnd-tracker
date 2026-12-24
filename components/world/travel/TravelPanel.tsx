'use client';

import { useTranslations } from 'next-intl';
import { Crosshair, DoorOpen, LogIn, Moon, Route } from 'lucide-react';

import { TravelLog } from './TravelLog';

import { HudChipTabs, HudPanel } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { LabeledInput } from '@/components/ui/labeled-input';
import {
    type HeroSelection,
    type RosterHero,
    type TravelMoved,
    useTravelPanel,
} from '@/lib/hooks/world';
import type { MapPoint, TravelRest, WorldMarker } from '@/types/world';

const RESTS: TravelRest[] = ['none', 'short', 'long'];

export interface TravelPanelProps {
    campaignId: string;
    mapId: string;
    heroes: RosterHero[];
    onMapIds: string[];
    target: { point: MapPoint | null; marker: WorldMarker | null };
    session?: { hasActive?: boolean; selection?: HeroSelection };
    actions: { onPickTarget(): void; onMoved?(e: TravelMoved): void };
}

export function TravelPanel({
    campaignId,
    mapId,
    heroes,
    onMapIds,
    target,
    session,
    actions,
}: TravelPanelProps) {
    const { point: targetPoint, marker: selectedMarker } = target;

    const { hasActive: hasActiveSession, selection } = session ?? {};

    const { onPickTarget, onMoved } = actions;

    const t = useTranslations('world.travel');

    const tSessions = useTranslations('world.sessions');

    const panel = useTravelPanel({
        campaignId,
        mapId,
        heroes,
        onMapIds,
        target: targetPoint,
        selectedMarker,
        onMoved,
        selection,
    });

    return (
        <HudPanel as="div" className="flex flex-col gap-4">
            <div>
                <h2 className="mb-2 text-base font-medium text-hud-ink">
                    {t('heroes')}
                </h2>
                <HudChipTabs
                    wrap
                    size="lg"
                    ariaLabel={t('heroes')}
                    items={[
                        {
                            key: 'all',
                            label: t('all'),
                            active: panel.allSelected,
                            onSelect: panel.selectAll,
                        },
                        ...heroes.map((h) => ({
                            key: h.id,
                            label: h.name,
                            active: panel.selected.includes(h.id),
                            onSelect: () => panel.toggle(h.id),
                        })),
                    ]}
                />
            </div>

            <div>
                <h2 className="mb-2 text-base font-medium text-hud-ink">
                    {t('restTitle')}
                </h2>
                <HudChipTabs
                    wrap
                    size="lg"
                    ariaLabel={t('restTitle')}
                    items={RESTS.map((r) => ({
                        key: r,
                        label: t(`rest.${r}`),
                        active: panel.rest === r,
                        onSelect: () => panel.setRest(r),
                    }))}
                />
            </div>

            <LabeledInput
                label={t('hours')}
                type="number"
                min={0}
                max={720}
                step="any"
                inputMode="decimal"
                value={panel.hours}
                onChange={(e) => panel.setHours(e.target.value)}
            />

            <p className="text-sm text-hud-muted">
                {targetPoint ? t('targetPicked') : t('targetHint')}
                {selectedMarker
                    ? ` ${t('marker', { name: selectedMarker.name })}`
                    : ''}
            </p>

            <div className="flex flex-wrap gap-2">
                <Button
                    type="button"
                    disabled={!panel.canMove}
                    onClick={panel.move}
                >
                    <Route className="size-4" aria-hidden />
                    {t('move')}
                </Button>
                <Button type="button" variant="outline" onClick={onPickTarget}>
                    <Crosshair className="size-4" aria-hidden />
                    {t('pickTarget')}
                </Button>
                {panel.canEnter ? (
                    <Button
                        type="button"
                        variant="outline"
                        disabled={!panel.canAct}
                        onClick={panel.enterMarker}
                    >
                        <LogIn className="size-4" aria-hidden />
                        {t('enter')}
                    </Button>
                ) : null}
                <Button
                    type="button"
                    variant="outline"
                    disabled={!panel.canRest}
                    onClick={panel.restNow}
                >
                    <Moon className="size-4" aria-hidden />
                    {t('restNow')}
                </Button>
                {panel.nested ? (
                    <Button
                        type="button"
                        variant="outline"
                        disabled={!panel.canExit}
                        onClick={panel.exitMap}
                    >
                        <DoorOpen className="size-4" aria-hidden />
                        {t('exit')}
                    </Button>
                ) : null}
            </div>

            {hasActiveSession === false ? (
                <p className="text-sm text-hud-ink">
                    {tSessions('hint')}
                </p>
            ) : null}

            {panel.restOff ? (
                <p className="text-sm text-hud-muted">{t('restOff')}</p>
            ) : null}

            <div>
                <h2 className="mb-2 text-base font-medium text-hud-ink">
                    {t('log')}
                </h2>
                <TravelLog campaignId={campaignId} />
            </div>
        </HudPanel>
    );
}
