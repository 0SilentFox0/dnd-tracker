import type { MouseEvent } from 'react';

const INTERACTIVE = 'a,button,summary,details,input,select,textarea';

export const open = (e: MouseEvent<HTMLElement>, fn: () => void) => {
    if (!(e.target as HTMLElement).closest(INTERACTIVE)) fn();
};

export const CELL = 'border-t border-hud-rule px-2 py-1.5 align-top';
