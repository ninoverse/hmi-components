/* The pure part of the charts' data model: the shapes the charts take and the
   helpers that read them, with no Lit and no DOM, so `chart-data.ts` can share
   them and still run in a Server Component or in Node. `chart.ts` re-exports
   them for the charts. */

/** A value with its category, so a series can carry its own categories. */
export interface CategoryValue {
    /** The category: an x-axis label, a radar axis or a heatmap column. */
    label: string;
    /** The value. `null` or `NaN` is a gap. */
    value: number | null;
}

/** One series of a category chart: a value per category. */
export interface CategorySeries {
    /** The series name. */
    label: string;
    /**
     * The values: either one per category, in the order of the chart's
     * `labels`, where `null`, `NaN` or a missing value is a gap; or each with
     * its category, `{ label, value }`, where a category the series has no
     * value for is a gap. The plain list sends about half as much for large
     * data.
     */
    data: readonly (number | null)[] | readonly CategoryValue[];
    /** The series colour: any CSS colour, including a token such as `var(--primary)`. Defaults to the series' chart colour, `--chart-1` for the first. */
    color?: string;
}

/** A category chart's data, lined up by category. */
export interface CategoryData {
    /**
     * The categories: the chart's `labels`, then each category a value names
     * that they don't, in the order it first appears.
     */
    labels: string[];
    /** Each series' values, one per category. */
    values: (readonly (number | null)[])[];
    /** How many categories there are: the most of the labels and the longest series. */
    count: number;
    /** Whether there are no series, or only empty ones: then there is nothing to draw. */
    empty: boolean;
}

const isCategoryValue = (entry: unknown): entry is CategoryValue =>
    typeof entry === 'object' && entry !== null;

/**
 * Lines the series up by category. A plain list is placed by position, and a
 * `{ label, value }` by its category, which joins the end of `labels` if they
 * don't name it.
 */
export function categoryData(
    series: readonly CategorySeries[],
    labels: readonly string[],
): CategoryData {
    const names = [...labels];
    const labelled = series.map((s) => s.data.some(isCategoryValue));
    // Only a value that names its category looks it up.
    const index = new Map<string, number>();
    if (labelled.includes(true)) {
        names.forEach((name, i) => {
            if (!index.has(name)) index.set(name, i);
        });
    }
    series.forEach((s, si) => {
        if (!labelled[si]) return;
        for (const entry of s.data) {
            if (isCategoryValue(entry) && !index.has(entry.label)) {
                index.set(entry.label, names.length);
                names.push(entry.label);
            }
        }
    });
    let count = names.length;
    let empty = true;
    const values = series.map((s, si) => {
        if (s.data.length > 0) empty = false;
        if (!labelled[si]) {
            count = Math.max(count, s.data.length);
            return s.data as readonly (number | null)[];
        }
        const row: (number | null)[] = Array.from(
            { length: names.length },
            () => null,
        );
        s.data.forEach((entry, i) => {
            if (!isCategoryValue(entry)) {
                row[i] = entry;
                return;
            }
            const at = index.get(entry.label);
            if (at !== undefined) row[at] = entry.value;
        });
        count = Math.max(count, row.length);
        return row;
    });
    return { labels: names, values, count, empty };
}

/** Whether `value` can be drawn: a finite number. `null`, `NaN` and a missing value are gaps. */
export const isValue = (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value);
