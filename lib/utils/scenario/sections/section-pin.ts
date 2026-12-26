// A section the user jumped to stays current until they scroll by themselves: the programmatic
// scroll passes other sections, and a short last section may never reach the activation line.
const SETTLE_MS = 150;

const DRIFT = 2;

type Pin = { id: string; settledY: number | null; yielding: boolean };

let pin: Pin | null = null;

let timer: ReturnType<typeof setTimeout> | undefined;

const watchers = new Set<() => void>();

export const pinnedSection = () => pin?.id ?? null;

const settle = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
        if (pin) pin.settledY = window.scrollY;
    }, SETTLE_MS);
};

const onScroll = () => {
    if (!pin) return;

    if (
        pin.yielding ||
        (pin.settledY !== null &&
            Math.abs(window.scrollY - pin.settledY) > DRIFT)
    )
        releaseSectionPin();
    else if (pin.settledY === null) settle();
};

// wheel or touch drag during the programmatic scroll: the next movement is the user's
const onIntent = () => {
    if (pin) pin.yielding = true;
};

export function releaseSectionPin() {
    if (!pin) return;

    pin = null;
    clearTimeout(timer);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('wheel', onIntent);
    window.removeEventListener('touchmove', onIntent);
}

export function pinSection(id: string) {
    releaseSectionPin();
    pin = { id, settledY: null, yielding: false };

    const passive = { passive: true };

    window.addEventListener('scroll', onScroll, passive);
    window.addEventListener('wheel', onIntent, passive);
    window.addEventListener('touchmove', onIntent, passive);
    settle();
    watchers.forEach((notify) => notify());
}

export function watchSectionPin(notify: () => void) {
    watchers.add(notify);

    return () => {
        watchers.delete(notify);
        // a resubscribe within the same commit must not drop the pin
        queueMicrotask(() => {
            if (!watchers.size) releaseSectionPin();
        });
    };
}
