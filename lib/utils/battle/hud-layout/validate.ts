/** Tiles the order does not name stay behind the ordered ones, as they were */
export function orderTiles<T extends { id: string }>(
    tiles: T[],
    order?: readonly string[]
): T[] {
    if (!order?.length) return tiles;

    const rank = ({ id }: T) => {
        const at = order.indexOf(id);

        return at < 0 ? order.length : at;
    };

    return [...tiles].sort((a, b) => rank(a) - rank(b));
}
