export const mapHref = (pathname: string, mapId: string | null) =>
    mapId ? `${pathname}?map=${mapId}` : pathname;
