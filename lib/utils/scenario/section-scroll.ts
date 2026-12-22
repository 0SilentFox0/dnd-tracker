export const scrollToSection = (id: string) =>
    requestAnimationFrame(() =>
        requestAnimationFrame(() => {
            document
                .getElementById(`sec-${id}`)
                ?.scrollIntoView?.({ block: 'start' });
            history.replaceState(null, '', `#sec-${id}`);
        })
    );
