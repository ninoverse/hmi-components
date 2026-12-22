/* @custom-elements-manifest/analyzer — `pnpm cem`. Reads the element classes
   and the base classes they inherit from (`shared/form.ts`, `shared/checkable.ts`,
   `shared/dialog.ts`, `shared/hover-panel.ts` and `shared/sized-chart.ts`), so
   the inherited `name`, `disabled`, `required`, `label`, `hint` and `error` are
   listed on each form element, the dialog group's `open`, `heading`,
   `description`, `actions` and `label` on each dialog, the hover panels' `open`
   on the tooltip and the hover card, and a sized chart's `width`, `height`,
   `aspect` and `fit-height` on each chart drawn at a size in px. Styles, wrappers, stories, tests and the other shared helpers
   carry no custom element declarations. Output:
   ./custom-elements.json (committed). */
export default {
    globs: ['src/elements/**/*.ts'],
    exclude: [
        '**/*.styles.ts',
        '**/*.react.ts',
        '**/*.stories.ts',
        '**/*.test.ts',
        'src/elements/shared/!(form|checkable|dialog|hover-panel|sized-chart).ts',
        'src/elements/index.ts',
    ],
    outdir: '.',
    litelement: true,
    packagejson: false,
    plugins: [
        {
            /* The analyzer emits modules in filesystem enumeration order, which
               differs between machines, so the committed manifest reordered
               itself on CI and failed `git diff --exit-code`. Sort by path with
               a plain codepoint comparison — not localeCompare, whose result
               depends on the environment's ICU data. */
            name: 'sort-modules-by-path',
            packageLinkPhase({ customElementsManifest }) {
                customElementsManifest.modules.sort((a, b) =>
                    a.path < b.path ? -1 : a.path > b.path ? 1 : 0,
                );
            },
        },
    ],
};
