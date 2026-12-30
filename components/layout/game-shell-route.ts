export function shouldUseGameShell(
    pathname: string | null | undefined
): boolean {
    if (!pathname) return false;

    const normalized = pathname.replace(/\/$/, '');

    return (
        normalized === '/campaigns' ||
        /^\/(profile|help|library\/sounds)(\/.*)?$/.test(normalized) ||
        /^\/settings\/[^/]+$/.test(normalized) ||
        /^\/join\/[^/]+$/.test(normalized) ||
        /^\/campaigns\/[^/]+\/(?:dm\/)?world$/.test(normalized) ||
        /^\/campaigns\/[^/]+\/(journal|rules)$/.test(normalized) ||
        /^\/campaigns\/[^/]+\/help(\/[^/]+)?$/.test(normalized) ||
        /^\/campaigns\/[^/]+\/character$/.test(normalized) ||
        /^\/campaigns\/[^/]+\/dm\/characters\/(?!new$)[^/]+$/.test(normalized) ||
        (/^\/campaigns\/[^/]+$/.test(normalized) &&
            normalized !== '/campaigns/new')
    );
}

export function isFullBleedRoute(pathname: string | null | undefined): boolean {
    if (!pathname) return false;

    return /^\/campaigns\/[^/]+\/battles\/[^/]+$/.test(
        pathname.replace(/\/$/, '')
    );
}

export function isInterfaceEditorRoute(
    pathname: string | null | undefined
): boolean {
    return /^\/campaigns\/[^/]+\/dm\/(world\/)?interface$/.test(
        pathname?.replace(/\/$/, '') ?? ''
    );
}

export function isRailHiddenRoute(pathname: string | null | undefined): boolean {
    if (!pathname) return false;

    return (
        isFullBleedRoute(pathname) ||
        isInterfaceEditorRoute(pathname) ||
        /^\/campaigns\/[^/]+\/dm\/print(\/.*)?$/.test(pathname.replace(/\/$/, ''))
    );
}
