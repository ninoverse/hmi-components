/** A value's quality on a meter or a gauge with `low`, `high` and `optimum`. */
export type MeterLevel = 'optimal' | 'suboptimal' | 'poor';

/* The quality is how far the value's band (up to `low`, between, from `high`
   up) sits from the band `optimum` falls in. Not the native <meter>'s rule:
   see hmi-meter's class JSDoc. */
export function resolveLevel(
    value: number,
    low: number,
    high: number,
    optimum: number,
): MeterLevel {
    const band = (v: number): 0 | 1 | 2 => (v <= low ? 0 : v >= high ? 2 : 1);
    const distance = Math.abs(band(value) - band(optimum));
    return distance === 0 ? 'optimal' : distance === 1 ? 'suboptimal' : 'poor';
}
