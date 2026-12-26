/**
 * Purpose:         Hold the built-in 3-day sample CSV used on first load.
 * Requirement IDs: REQ-SURFACES
 * Invariants:      Sample text stays the locked recording that scores CDI 0.708.
 * Failure Modes:   Callers treat the constant as read-only input.
 */
export const SAMPLE_CSV = `day 1	day 2	day 3
45	35	24
65	65	24
56	35	35
56	24	14
54	54	35
32	24	24
32	15	35
56	45	45
43	43	43
67	67	35
54	35	35
33	33	35
45	35	35
33	6	6
23	6	6
3	3	3
4	4	4
5	5	5
1	1	1
2	2	2
3	3	3
67	56	56
78	78	78
65	65	65`;
