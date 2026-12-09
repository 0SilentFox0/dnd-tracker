/** On success the unit die stands in for the SL when it is better */
export const unitsSlOf = (sl: number, roll: number, passed: boolean): number =>
    passed ? Math.max(sl, roll % 10) : sl;
