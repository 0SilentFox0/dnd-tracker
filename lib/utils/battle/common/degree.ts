/** 0 critical failure, 1 failure, 2 success, 3 critical success */
export type Degree = 0 | 1 | 2 | 3;

export const isPass = (d: Degree): boolean => d >= 2;
