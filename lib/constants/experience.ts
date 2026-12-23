export function xpShare(amount: number, count: number, split: boolean): number {
    if (!split || count <= 1) return amount;

    return Math.sign(amount) * Math.floor(Math.abs(amount) / count);
}

export function addExperience(current: number, delta: number): number {
    return Math.max(0, current + delta);
}
