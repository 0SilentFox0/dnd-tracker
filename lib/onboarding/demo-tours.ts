import type { DemoTourId } from '@/lib/onboarding/flag-keys';

export type DemoTourPlacement = 'top' | 'bottom' | 'left' | 'right';

export type DemoTourStep = {
    id: string;
    route?: string;
    target: string;
    /** Navigate to the href of this anchor's link instead of a fixed route. */
    routeFromTarget?: string;
    /** Activate this anchor (click) before waiting for the target; missing anchor = no-op. */
    clickFromTarget?: string;
    /** Repeat the click until the target appears (bounded). */
    clickUntilTarget?: boolean;
    /** Target depends on app state (battle already started, panel closed): wait briefly, then move on. */
    optional?: boolean;
    /** The click triggers a server round-trip (e.g. starting a battle): give the target longer to appear. */
    slow?: boolean;
    placement?: DemoTourPlacement;
    titleKey: string;
    descriptionKey: string;
};

export type DemoTourDefinition = {
    id: DemoTourId;
    startPath: string;
    titleKey: string;
    descriptionKey: string;
    steps: readonly DemoTourStep[];
};

type StepOptions = Partial<
    Pick<
        DemoTourStep,
        | 'route'
        | 'routeFromTarget'
        | 'clickFromTarget'
        | 'clickUntilTarget'
        | 'optional'
        | 'slow'
        | 'placement'
    >
> & { anchor?: string };

const step = (
    tour: DemoTourId,
    id: string,
    options: StepOptions = {}
): DemoTourStep => {
    const { anchor, ...rest } = options;

    return {
        id,
        target: `[data-tour="${anchor ?? `${tour}.${id}`}"]`,
        titleKey: `steps.${tour}.${id}.title`,
        descriptionKey: `steps.${tour}.${id}.description`,
        ...rest,
    };
};

const tour = (
    id: DemoTourId,
    startPath: string,
    steps: readonly DemoTourStep[]
): DemoTourDefinition => ({
    id,
    startPath,
    titleKey: `tours.${id}.title`,
    descriptionKey: `tours.${id}.description`,
    steps,
});

const BATTLES = '/dm/battles';

export const DEMO_TOURS: readonly DemoTourDefinition[] = [
    tour('dashboard', '', [
        step('dashboard', 'header', { route: '' }),
        step('dashboard', 'summary', { placement: 'left' }),
        step('dashboard', 'party'),
        step('dashboard', 'quests', { placement: 'left' }),
        step('dashboard', 'dm-prep', { placement: 'left' }),
        step('dashboard', 'world-map', { placement: 'top' }),
        step('dashboard', 'tours', { placement: 'left' }),
        step('dashboard', 'sections', { optional: true }),
        step('dashboard', 'group-libraries', {
            anchor: 'rail.libraries',
            optional: true,
        }),
        step('dashboard', 'reset', { anchor: 'demo.reset' }),
    ]),
    tour('scenario', '/dm/scenario', [
        step('scenario', 'search', { route: '/dm/scenario' }),
        step('scenario', 'list'),
        step('scenario', 'bar', { routeFromTarget: 'scenario.open' }),
        step('scenario', 'scenes', { placement: 'right', optional: true }),
        step('scenario', 'section', { optional: true }),
        step('scenario', 'bindings', { optional: true }),
        step('scenario', 'notes', { placement: 'left', optional: true }),
        step('scenario', 'dock', { placement: 'left', optional: true }),
    ]),
    tour('show', '/dm/show', [
        step('show', 'decks', { route: '/dm/show' }),
        step('show', 'deck-card'),
        step('show', 'start', { optional: true }),
        step('show', 'present'),
        step('show', 'editor', { routeFromTarget: 'show.present' }),
        step('show', 'add'),
        step('show', 'back'),
        step('show', 'header', { placement: 'bottom' }),
    ]),
    tour('world', '/dm/world', [
        step('world', 'crumbs', { route: '/dm/world' }),
        step('world', 'map'),
        step('world', 'marker'),
        step('world', 'bubble', {
            clickFromTarget: 'world.marker',
            placement: 'top',
        }),
        step('world', 'notes', {
            clickFromTarget: 'world.page',
            anchor: 'world.page-tabs',
            placement: 'left',
        }),
        step('world', 'places', { optional: true, placement: 'bottom' }),
        step('world', 'travel', { optional: true, placement: 'left' }),
        step('world', 'zoom', { placement: 'top' }),
        step('world', 'paint', {
            clickFromTarget: 'world.settings',
            optional: true,
            placement: 'left',
        }),
    ]),
    tour('music', '/dm/music', [
        step('music', 'library', { route: '/dm/music' }),
        step('music', 'play'),
        step('music', 'source', { optional: true }),
        step('music', 'battle', { route: BATTLES, anchor: 'battle.open' }),
        step('music', 'start', {
            routeFromTarget: 'battle.open',
            anchor: 'battle.start',
            optional: true,
        }),
        step('music', 'tools', {
            clickFromTarget: 'battle.start',
            anchor: 'battle.dm-music',
            optional: true,
            slow: true,
            placement: 'left',
        }),
        step('music', 'dock', {
            clickFromTarget: 'battle.dm-music',
            anchor: 'music.dock',
            optional: true,
            placement: 'left',
        }),
        step('music', 'transport', { optional: true, placement: 'right' }),
        step('music', 'playlist', { optional: true, placement: 'right' }),
    ]),
    tour('libraries', '/dm/spells', [
        step('libraries', 'filters', { route: '/dm/spells' }),
        step('libraries', 'search'),
        step('libraries', 'group'),
        step('libraries', 'level'),
        step('libraries', 'card'),
        step('libraries', 'print'),
        step('libraries', 'dashboard', {
            route: '',
            anchor: 'rail.libraries',
            optional: true,
        }),
    ]),
    tour('battle', BATTLES, [
        step('battle', 'list', { route: BATTLES }),
        step('battle', 'card'),
        step('battle', 'arena', {
            routeFromTarget: 'battle.open',
            optional: true,
        }),
        step('battle', 'start', { optional: true }),
        step('battle', 'topbar', { clickFromTarget: 'battle.start' }),
        step('battle', 'initiative'),
        step('battle', 'hero', { placement: 'right' }),
        step('battle', 'map-tools', { placement: 'right', optional: true }),
        step('battle', 'map', { placement: 'left' }),
        step('battle', 'log', { placement: 'left', optional: true }),
        step('battle', 'next-turn'),
        step('battle', 'turn-controls', {
            clickFromTarget: 'battle.next-turn',
            clickUntilTarget: true,
            placement: 'right',
        }),
        step('battle', 'dm-actions', { optional: true, placement: 'left' }),
        step('battle', 'initiative-roll', {
            clickFromTarget: 'battle.dm-actions',
            optional: true,
            placement: 'left',
        }),
        step('battle', 'dm-participants', {
            clickFromTarget: 'battle.dm-party',
            optional: true,
            placement: 'left',
        }),
        step('battle', 'audio', {
            clickFromTarget: 'battle.dm-music',
            anchor: 'music.dock',
            optional: true,
            placement: 'left',
        }),
    ]),
];
