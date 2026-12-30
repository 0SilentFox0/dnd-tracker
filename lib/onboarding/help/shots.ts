import type { OnboardingRole } from '@/lib/onboarding/types';

/** A selector is a `data-tour` value (`battle.map`) or any CSS selector */
export type ShotStep =
    // `optional`: skipped when the element is not there (a state a previous run already left behind)
    // `force`: for map tokens, which let the pointer through to their cell
    | { click: string; optional?: boolean; force?: boolean }
    | { press: string }
    // `timeout` in ms: for what takes longer than the usual wait, such as a simulation
    | { waitFor: string; timeout?: number }
    // for what has no element to wait for, such as an editor moving its caret
    | { pause: number }
    | { hover: string }
    | { dblclick: string }
    // repo-relative file for the page's file input
    | { upload: string }
    // to the top of the screen
    | { scroll: string };

export interface ShotDef {
    id: string;
    /** `newcomer`: a campaign where the signed-in user is a player without a hero yet; `blank`: no heroes or content */
    fixture: 'demo' | 'newcomer' | 'grim' | 'heroes' | 'blank';
    role: OnboardingRole;
    /** `{id}`, `{battleId}`, `{mazeId}`, `{heroId}`, `{levelUpId}` and `{sessionId}` come from the fixture */
    path: string;
    steps?: ShotStep[];
    /** `null` = the whole screen */
    target: string | null;
    /** Save only the region around the target; `tight` keeps no surroundings */
    crop?: boolean | 'tight';
    /** CSS selectors blanked before the capture: other campaigns, personal values */
    hide?: string[];
    viewport?: 'desktop' | 'phone';
}

/** `box` is in percent of the image */
export interface ShotMeta {
    width: number;
    height: number;
    box: { x: number; y: number; w: number; h: number } | null;
}
