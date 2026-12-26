import { pickActiveSection } from '@/lib/utils/scenario/sections/active-section';
import {
    pinnedSection,
    pinSection,
} from '@/lib/utils/scenario/sections/section-pin';

const SLACK = 48;

const sectionEl = (id: string) => document.getElementById(`sec-${id}`);

// scrollIntoView parks a section at scroll-margin-top + the root's scroll-padding-top, so the line uses both
const activationLine = (el: HTMLElement) =>
    (parseFloat(getComputedStyle(el).scrollMarginTop) || 0) +
    (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) +
    SLACK;

export function currentSectionId(ids: string[]): string | null {
    const tops = ids.flatMap((id) => {
        const el = sectionEl(id);

        return el ? [{ id, top: el.getBoundingClientRect().top, el }] : [];
    });

    if (!tops.length) return null;

    const pinned = pinnedSection();

    if (tops.some((t) => t.id === pinned)) return pinned;

    const atBottom =
        window.scrollY > 0 &&
        window.scrollY + window.innerHeight >=
            document.documentElement.scrollHeight - 2;

    if (atBottom) return tops[tops.length - 1].id;

    return pickActiveSection(tops, activationLine(tops[0].el));
}

export const sectionTitleInput = (id: string) =>
    sectionEl(id)?.querySelector<HTMLInputElement>('.sb-sec-title-input');

export const scrollToSection = (id: string) => {
    pinSection(id);
    requestAnimationFrame(() =>
        requestAnimationFrame(() => {
            sectionEl(id)?.scrollIntoView?.({ block: 'start' });
            history.replaceState(null, '', `#sec-${id}`);
        })
    );
};

// two frames: a collapsed section has to be expanded and laid out first
// no `behavior`: the book's CSS scrolls smoothly unless the reader asks for reduced motion
export const scrollToRow = (rowId: string) =>
    requestAnimationFrame(() =>
        requestAnimationFrame(() =>
            document
                .getElementById(`row-${rowId}`)
                ?.scrollIntoView?.({ block: 'center' })
        )
    );
