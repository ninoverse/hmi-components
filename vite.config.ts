import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';
import { colorThemes } from './scripts/color-themes-plugin';
import { copyCss } from './scripts/copy-css-plugin';

const dirname = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
    plugins: [
        colorThemes(),
        react(),
        dts({
            tsconfigPath: './tsconfig.app.json',
            include: ['src'],
            exclude: [
                'src/App.tsx',
                'src/main.tsx',
                'src/**/*.stories.tsx',
                'src/**/*.stories.ts',
                'src/**/*.test.ts',
            ],
            entryRoot: 'src',
        }),
        copyCss(),
    ],
    resolve: {
        alias: {
            '@': resolve(dirname, 'src'),
        },
    },
    // Standard decorators with `accessor` (the Lit elements) must be lowered by
    // esbuild before Rollup parses the output: at the default `esnext` target
    // esbuild passes them through and Rollup rejects the syntax.
    esbuild: { target: 'es2022' },
    build: {
        copyPublicDir: false,
        lib: {
            entry: {
                index: resolve(dirname, 'src/index.ts'),
                // Lit elements (dist/wc/*) and their React wrappers (dist/react/*).
                // Element PRs add 'wc/<kebab>' and 'react/<kebab>' here.
                'wc/index': resolve(dirname, 'src/elements/index.ts'),
                'react/index': resolve(dirname, 'src/react/index.ts'),
                'wc/accordion': resolve(
                    dirname,
                    'src/elements/accordion/accordion.ts',
                ),
                'react/accordion': resolve(
                    dirname,
                    'src/elements/accordion/accordion.react.ts',
                ),
                'wc/accordion-item': resolve(
                    dirname,
                    'src/elements/accordion-item/accordion-item.ts',
                ),
                'react/accordion-item': resolve(
                    dirname,
                    'src/elements/accordion-item/accordion-item.react.ts',
                ),
                'wc/alert': resolve(dirname, 'src/elements/alert/alert.ts'),
                'react/alert': resolve(
                    dirname,
                    'src/elements/alert/alert.react.ts',
                ),
                'wc/area-chart': resolve(
                    dirname,
                    'src/elements/area-chart/area-chart.ts',
                ),
                'react/area-chart': resolve(
                    dirname,
                    'src/elements/area-chart/area-chart.react.ts',
                ),
                'wc/aspect-ratio': resolve(
                    dirname,
                    'src/elements/aspect-ratio/aspect-ratio.ts',
                ),
                'react/aspect-ratio': resolve(
                    dirname,
                    'src/elements/aspect-ratio/aspect-ratio.react.ts',
                ),
                'wc/avatar': resolve(dirname, 'src/elements/avatar/avatar.ts'),
                'react/avatar': resolve(
                    dirname,
                    'src/elements/avatar/avatar.react.ts',
                ),
                'wc/avatar-stack': resolve(
                    dirname,
                    'src/elements/avatar-stack/avatar-stack.ts',
                ),
                'react/avatar-stack': resolve(
                    dirname,
                    'src/elements/avatar-stack/avatar-stack.react.ts',
                ),
                'wc/badge': resolve(dirname, 'src/elements/badge/badge.ts'),
                'react/badge': resolve(
                    dirname,
                    'src/elements/badge/badge.react.ts',
                ),
                'wc/banner': resolve(dirname, 'src/elements/banner/banner.ts'),
                'react/banner': resolve(
                    dirname,
                    'src/elements/banner/banner.react.ts',
                ),
                'wc/bar-chart': resolve(
                    dirname,
                    'src/elements/bar-chart/bar-chart.ts',
                ),
                'react/bar-chart': resolve(
                    dirname,
                    'src/elements/bar-chart/bar-chart.react.ts',
                ),
                'wc/blockquote': resolve(
                    dirname,
                    'src/elements/blockquote/blockquote.ts',
                ),
                'react/blockquote': resolve(
                    dirname,
                    'src/elements/blockquote/blockquote.react.ts',
                ),
                'wc/box': resolve(dirname, 'src/elements/box/box.ts'),
                'react/box': resolve(dirname, 'src/elements/box/box.react.ts'),
                'wc/breadcrumb-item': resolve(
                    dirname,
                    'src/elements/breadcrumb-item/breadcrumb-item.ts',
                ),
                'react/breadcrumb-item': resolve(
                    dirname,
                    'src/elements/breadcrumb-item/breadcrumb-item.react.ts',
                ),
                'wc/breadcrumbs': resolve(
                    dirname,
                    'src/elements/breadcrumbs/breadcrumbs.ts',
                ),
                'react/breadcrumbs': resolve(
                    dirname,
                    'src/elements/breadcrumbs/breadcrumbs.react.ts',
                ),
                'wc/bullet-chart': resolve(
                    dirname,
                    'src/elements/bullet-chart/bullet-chart.ts',
                ),
                'react/bullet-chart': resolve(
                    dirname,
                    'src/elements/bullet-chart/bullet-chart.react.ts',
                ),
                'wc/button': resolve(dirname, 'src/elements/button/button.ts'),
                'react/button': resolve(
                    dirname,
                    'src/elements/button/button.react.ts',
                ),
                'wc/card': resolve(dirname, 'src/elements/card/card.ts'),
                'react/card': resolve(
                    dirname,
                    'src/elements/card/card.react.ts',
                ),
                'wc/carousel': resolve(
                    dirname,
                    'src/elements/carousel/carousel.ts',
                ),
                'react/carousel': resolve(
                    dirname,
                    'src/elements/carousel/carousel.react.ts',
                ),
                'wc/carousel-item': resolve(
                    dirname,
                    'src/elements/carousel-item/carousel-item.ts',
                ),
                'react/carousel-item': resolve(
                    dirname,
                    'src/elements/carousel-item/carousel-item.react.ts',
                ),
                'wc/chart-data': resolve(
                    dirname,
                    'src/elements/shared/chart-data.ts',
                ),
                'wc/chart-tooltip': resolve(
                    dirname,
                    'src/elements/chart-tooltip/chart-tooltip.ts',
                ),
                'react/chart-tooltip': resolve(
                    dirname,
                    'src/elements/chart-tooltip/chart-tooltip.react.ts',
                ),
                'wc/checkbox': resolve(
                    dirname,
                    'src/elements/checkbox/checkbox.ts',
                ),
                'react/checkbox': resolve(
                    dirname,
                    'src/elements/checkbox/checkbox.react.ts',
                ),
                'wc/checkbox-group': resolve(
                    dirname,
                    'src/elements/checkbox-group/checkbox-group.ts',
                ),
                'react/checkbox-group': resolve(
                    dirname,
                    'src/elements/checkbox-group/checkbox-group.react.ts',
                ),
                'wc/chip': resolve(dirname, 'src/elements/chip/chip.ts'),
                'react/chip': resolve(
                    dirname,
                    'src/elements/chip/chip.react.ts',
                ),
                'wc/code': resolve(dirname, 'src/elements/code/code.ts'),
                'react/code': resolve(
                    dirname,
                    'src/elements/code/code.react.ts',
                ),
                'wc/color-picker': resolve(
                    dirname,
                    'src/elements/color-picker/color-picker.ts',
                ),
                'react/color-picker': resolve(
                    dirname,
                    'src/elements/color-picker/color-picker.react.ts',
                ),
                'wc/combobox': resolve(
                    dirname,
                    'src/elements/combobox/combobox.ts',
                ),
                'react/combobox': resolve(
                    dirname,
                    'src/elements/combobox/combobox.react.ts',
                ),
                'wc/command-palette': resolve(
                    dirname,
                    'src/elements/command-palette/command-palette.ts',
                ),
                'react/command-palette': resolve(
                    dirname,
                    'src/elements/command-palette/command-palette.react.ts',
                ),
                'wc/confirm-dialog': resolve(
                    dirname,
                    'src/elements/confirm-dialog/confirm-dialog.ts',
                ),
                'react/confirm-dialog': resolve(
                    dirname,
                    'src/elements/confirm-dialog/confirm-dialog.react.ts',
                ),
                'wc/context-menu': resolve(
                    dirname,
                    'src/elements/context-menu/context-menu.ts',
                ),
                'react/context-menu': resolve(
                    dirname,
                    'src/elements/context-menu/context-menu.react.ts',
                ),
                'wc/date-picker': resolve(
                    dirname,
                    'src/elements/date-picker/date-picker.ts',
                ),
                'react/date-picker': resolve(
                    dirname,
                    'src/elements/date-picker/date-picker.react.ts',
                ),
                'wc/divider': resolve(
                    dirname,
                    'src/elements/divider/divider.ts',
                ),
                'react/divider': resolve(
                    dirname,
                    'src/elements/divider/divider.react.ts',
                ),
                'wc/donut-chart': resolve(
                    dirname,
                    'src/elements/donut-chart/donut-chart.ts',
                ),
                'react/donut-chart': resolve(
                    dirname,
                    'src/elements/donut-chart/donut-chart.react.ts',
                ),
                'wc/drawer': resolve(dirname, 'src/elements/drawer/drawer.ts'),
                'react/drawer': resolve(
                    dirname,
                    'src/elements/drawer/drawer.react.ts',
                ),
                'wc/empty-state': resolve(
                    dirname,
                    'src/elements/empty-state/empty-state.ts',
                ),
                'react/empty-state': resolve(
                    dirname,
                    'src/elements/empty-state/empty-state.react.ts',
                ),
                'wc/file-upload': resolve(
                    dirname,
                    'src/elements/file-upload/file-upload.ts',
                ),
                'react/file-upload': resolve(
                    dirname,
                    'src/elements/file-upload/file-upload.react.ts',
                ),
                'wc/flex': resolve(dirname, 'src/elements/flex/flex.ts'),
                'react/flex': resolve(
                    dirname,
                    'src/elements/flex/flex.react.ts',
                ),
                'wc/form-control': resolve(
                    dirname,
                    'src/elements/form-control/form-control.ts',
                ),
                'react/form-control': resolve(
                    dirname,
                    'src/elements/form-control/form-control.react.ts',
                ),
                'wc/funnel-chart': resolve(
                    dirname,
                    'src/elements/funnel-chart/funnel-chart.ts',
                ),
                'react/funnel-chart': resolve(
                    dirname,
                    'src/elements/funnel-chart/funnel-chart.react.ts',
                ),
                'wc/gauge': resolve(dirname, 'src/elements/gauge/gauge.ts'),
                'react/gauge': resolve(
                    dirname,
                    'src/elements/gauge/gauge.react.ts',
                ),
                'wc/grid': resolve(dirname, 'src/elements/grid/grid.ts'),
                'react/grid': resolve(
                    dirname,
                    'src/elements/grid/grid.react.ts',
                ),
                'wc/heading': resolve(
                    dirname,
                    'src/elements/heading/heading.ts',
                ),
                'react/heading': resolve(
                    dirname,
                    'src/elements/heading/heading.react.ts',
                ),
                'wc/heatmap': resolve(
                    dirname,
                    'src/elements/heatmap/heatmap.ts',
                ),
                'react/heatmap': resolve(
                    dirname,
                    'src/elements/heatmap/heatmap.react.ts',
                ),
                'wc/hover-card': resolve(
                    dirname,
                    'src/elements/hover-card/hover-card.ts',
                ),
                'react/hover-card': resolve(
                    dirname,
                    'src/elements/hover-card/hover-card.react.ts',
                ),
                'wc/image': resolve(dirname, 'src/elements/image/image.ts'),
                'react/image': resolve(
                    dirname,
                    'src/elements/image/image.react.ts',
                ),
                'wc/input': resolve(dirname, 'src/elements/input/input.ts'),
                'react/input': resolve(
                    dirname,
                    'src/elements/input/input.react.ts',
                ),
                'wc/kbd': resolve(dirname, 'src/elements/kbd/kbd.ts'),
                'react/kbd': resolve(dirname, 'src/elements/kbd/kbd.react.ts'),
                'wc/legend': resolve(dirname, 'src/elements/legend/legend.ts'),
                'react/legend': resolve(
                    dirname,
                    'src/elements/legend/legend.react.ts',
                ),
                'wc/line-chart': resolve(
                    dirname,
                    'src/elements/line-chart/line-chart.ts',
                ),
                'react/line-chart': resolve(
                    dirname,
                    'src/elements/line-chart/line-chart.react.ts',
                ),
                'wc/link': resolve(dirname, 'src/elements/link/link.ts'),
                'react/link': resolve(
                    dirname,
                    'src/elements/link/link.react.ts',
                ),
                'wc/list': resolve(dirname, 'src/elements/list/list.ts'),
                'react/list': resolve(
                    dirname,
                    'src/elements/list/list.react.ts',
                ),
                'wc/menu': resolve(dirname, 'src/elements/menu/menu.ts'),
                'react/menu': resolve(
                    dirname,
                    'src/elements/menu/menu.react.ts',
                ),
                'wc/menu-group': resolve(
                    dirname,
                    'src/elements/menu-group/menu-group.ts',
                ),
                'react/menu-group': resolve(
                    dirname,
                    'src/elements/menu-group/menu-group.react.ts',
                ),
                'wc/menu-item': resolve(
                    dirname,
                    'src/elements/menu-item/menu-item.ts',
                ),
                'react/menu-item': resolve(
                    dirname,
                    'src/elements/menu-item/menu-item.react.ts',
                ),
                'wc/menu-separator': resolve(
                    dirname,
                    'src/elements/menu-separator/menu-separator.ts',
                ),
                'react/menu-separator': resolve(
                    dirname,
                    'src/elements/menu-separator/menu-separator.react.ts',
                ),
                'wc/meter': resolve(dirname, 'src/elements/meter/meter.ts'),
                'react/meter': resolve(
                    dirname,
                    'src/elements/meter/meter.react.ts',
                ),
                'wc/modal': resolve(dirname, 'src/elements/modal/modal.ts'),
                'react/modal': resolve(
                    dirname,
                    'src/elements/modal/modal.react.ts',
                ),
                'wc/multi-input': resolve(
                    dirname,
                    'src/elements/multi-input/multi-input.ts',
                ),
                'react/multi-input': resolve(
                    dirname,
                    'src/elements/multi-input/multi-input.react.ts',
                ),
                'wc/navbar': resolve(dirname, 'src/elements/navbar/navbar.ts'),
                'react/navbar': resolve(
                    dirname,
                    'src/elements/navbar/navbar.react.ts',
                ),
                'wc/navbar-item': resolve(
                    dirname,
                    'src/elements/navbar-item/navbar-item.ts',
                ),
                'react/navbar-item': resolve(
                    dirname,
                    'src/elements/navbar-item/navbar-item.react.ts',
                ),
                'wc/number-input': resolve(
                    dirname,
                    'src/elements/number-input/number-input.ts',
                ),
                'react/number-input': resolve(
                    dirname,
                    'src/elements/number-input/number-input.react.ts',
                ),
                'wc/pagination': resolve(
                    dirname,
                    'src/elements/pagination/pagination.ts',
                ),
                'react/pagination': resolve(
                    dirname,
                    'src/elements/pagination/pagination.react.ts',
                ),
                'wc/password-input': resolve(
                    dirname,
                    'src/elements/password-input/password-input.ts',
                ),
                'react/password-input': resolve(
                    dirname,
                    'src/elements/password-input/password-input.react.ts',
                ),
                'wc/popover': resolve(
                    dirname,
                    'src/elements/popover/popover.ts',
                ),
                'react/popover': resolve(
                    dirname,
                    'src/elements/popover/popover.react.ts',
                ),
                'wc/progress': resolve(
                    dirname,
                    'src/elements/progress/progress.ts',
                ),
                'react/progress': resolve(
                    dirname,
                    'src/elements/progress/progress.react.ts',
                ),
                'wc/radar-chart': resolve(
                    dirname,
                    'src/elements/radar-chart/radar-chart.ts',
                ),
                'react/radar-chart': resolve(
                    dirname,
                    'src/elements/radar-chart/radar-chart.react.ts',
                ),
                'wc/radio': resolve(dirname, 'src/elements/radio/radio.ts'),
                'react/radio': resolve(
                    dirname,
                    'src/elements/radio/radio.react.ts',
                ),
                'wc/radio-group': resolve(
                    dirname,
                    'src/elements/radio-group/radio-group.ts',
                ),
                'react/radio-group': resolve(
                    dirname,
                    'src/elements/radio-group/radio-group.react.ts',
                ),
                'wc/scatter-plot': resolve(
                    dirname,
                    'src/elements/scatter-plot/scatter-plot.ts',
                ),
                'react/scatter-plot': resolve(
                    dirname,
                    'src/elements/scatter-plot/scatter-plot.react.ts',
                ),
                'wc/scroll-area': resolve(
                    dirname,
                    'src/elements/scroll-area/scroll-area.ts',
                ),
                'react/scroll-area': resolve(
                    dirname,
                    'src/elements/scroll-area/scroll-area.react.ts',
                ),
                'wc/search-input': resolve(
                    dirname,
                    'src/elements/search-input/search-input.ts',
                ),
                'react/search-input': resolve(
                    dirname,
                    'src/elements/search-input/search-input.react.ts',
                ),
                'wc/segmented-control': resolve(
                    dirname,
                    'src/elements/segmented-control/segmented-control.ts',
                ),
                'react/segmented-control': resolve(
                    dirname,
                    'src/elements/segmented-control/segmented-control.react.ts',
                ),
                'wc/select': resolve(dirname, 'src/elements/select/select.ts'),
                'react/select': resolve(
                    dirname,
                    'src/elements/select/select.react.ts',
                ),
                'wc/sidebar': resolve(
                    dirname,
                    'src/elements/sidebar/sidebar.ts',
                ),
                'react/sidebar': resolve(
                    dirname,
                    'src/elements/sidebar/sidebar.react.ts',
                ),
                'wc/sidebar-group': resolve(
                    dirname,
                    'src/elements/sidebar-group/sidebar-group.ts',
                ),
                'react/sidebar-group': resolve(
                    dirname,
                    'src/elements/sidebar-group/sidebar-group.react.ts',
                ),
                'wc/sidebar-item': resolve(
                    dirname,
                    'src/elements/sidebar-item/sidebar-item.ts',
                ),
                'react/sidebar-item': resolve(
                    dirname,
                    'src/elements/sidebar-item/sidebar-item.react.ts',
                ),
                'wc/skeleton': resolve(
                    dirname,
                    'src/elements/skeleton/skeleton.ts',
                ),
                'react/skeleton': resolve(
                    dirname,
                    'src/elements/skeleton/skeleton.react.ts',
                ),
                'wc/slider': resolve(dirname, 'src/elements/slider/slider.ts'),
                'react/slider': resolve(
                    dirname,
                    'src/elements/slider/slider.react.ts',
                ),
                'wc/spacer': resolve(dirname, 'src/elements/spacer/spacer.ts'),
                'react/spacer': resolve(
                    dirname,
                    'src/elements/spacer/spacer.react.ts',
                ),
                'wc/sparkline': resolve(
                    dirname,
                    'src/elements/sparkline/sparkline.ts',
                ),
                'react/sparkline': resolve(
                    dirname,
                    'src/elements/sparkline/sparkline.react.ts',
                ),
                'wc/spinner': resolve(
                    dirname,
                    'src/elements/spinner/spinner.ts',
                ),
                'react/spinner': resolve(
                    dirname,
                    'src/elements/spinner/spinner.react.ts',
                ),
                'wc/stat': resolve(dirname, 'src/elements/stat/stat.ts'),
                'react/stat': resolve(
                    dirname,
                    'src/elements/stat/stat.react.ts',
                ),
                'wc/stepper': resolve(
                    dirname,
                    'src/elements/stepper/stepper.ts',
                ),
                'react/stepper': resolve(
                    dirname,
                    'src/elements/stepper/stepper.react.ts',
                ),
                'wc/stepper-item': resolve(
                    dirname,
                    'src/elements/stepper-item/stepper-item.ts',
                ),
                'react/stepper-item': resolve(
                    dirname,
                    'src/elements/stepper-item/stepper-item.react.ts',
                ),
                'wc/switch': resolve(dirname, 'src/elements/switch/switch.ts'),
                'react/switch': resolve(
                    dirname,
                    'src/elements/switch/switch.react.ts',
                ),
                'wc/tab': resolve(dirname, 'src/elements/tab/tab.ts'),
                'react/tab': resolve(dirname, 'src/elements/tab/tab.react.ts'),
                'wc/tab-panel': resolve(
                    dirname,
                    'src/elements/tab-panel/tab-panel.ts',
                ),
                'react/tab-panel': resolve(
                    dirname,
                    'src/elements/tab-panel/tab-panel.react.ts',
                ),
                'wc/table': resolve(dirname, 'src/elements/table/table.ts'),
                'react/table': resolve(
                    dirname,
                    'src/elements/table/table.react.ts',
                ),
                'wc/tabs': resolve(dirname, 'src/elements/tabs/tabs.ts'),
                'react/tabs': resolve(
                    dirname,
                    'src/elements/tabs/tabs.react.ts',
                ),
                'wc/text': resolve(dirname, 'src/elements/text/text.ts'),
                'react/text': resolve(
                    dirname,
                    'src/elements/text/text.react.ts',
                ),
                'wc/textarea': resolve(
                    dirname,
                    'src/elements/textarea/textarea.ts',
                ),
                'react/textarea': resolve(
                    dirname,
                    'src/elements/textarea/textarea.react.ts',
                ),
                'wc/theme': resolve(dirname, 'src/elements/shared/theme.ts'),
                'wc/timeline': resolve(
                    dirname,
                    'src/elements/timeline/timeline.ts',
                ),
                'react/timeline': resolve(
                    dirname,
                    'src/elements/timeline/timeline.react.ts',
                ),
                'wc/timeline-item': resolve(
                    dirname,
                    'src/elements/timeline-item/timeline-item.ts',
                ),
                'react/timeline-item': resolve(
                    dirname,
                    'src/elements/timeline-item/timeline-item.react.ts',
                ),
                'wc/toast': resolve(dirname, 'src/elements/toast/toast.ts'),
                'react/toast': resolve(
                    dirname,
                    'src/elements/toast/toast.react.ts',
                ),
                'wc/toggle-group': resolve(
                    dirname,
                    'src/elements/toggle-group/toggle-group.ts',
                ),
                'react/toggle-group': resolve(
                    dirname,
                    'src/elements/toggle-group/toggle-group.react.ts',
                ),
                'wc/toolbar': resolve(
                    dirname,
                    'src/elements/toolbar/toolbar.ts',
                ),
                'react/toolbar': resolve(
                    dirname,
                    'src/elements/toolbar/toolbar.react.ts',
                ),
                'wc/tooltip': resolve(
                    dirname,
                    'src/elements/tooltip/tooltip.ts',
                ),
                'react/tooltip': resolve(
                    dirname,
                    'src/elements/tooltip/tooltip.react.ts',
                ),
                'wc/tree': resolve(dirname, 'src/elements/tree/tree.ts'),
                'react/tree': resolve(
                    dirname,
                    'src/elements/tree/tree.react.ts',
                ),
                'wc/tree-item': resolve(
                    dirname,
                    'src/elements/tree-item/tree-item.ts',
                ),
                'react/tree-item': resolve(
                    dirname,
                    'src/elements/tree-item/tree-item.react.ts',
                ),
                'wc/value-scale-selector': resolve(
                    dirname,
                    'src/elements/value-scale-selector/value-scale-selector.ts',
                ),
                'react/value-scale-selector': resolve(
                    dirname,
                    'src/elements/value-scale-selector/value-scale-selector.react.ts',
                ),
                'wc/visually-hidden': resolve(
                    dirname,
                    'src/elements/visually-hidden/visually-hidden.ts',
                ),
                'react/visually-hidden': resolve(
                    dirname,
                    'src/elements/visually-hidden/visually-hidden.react.ts',
                ),
                accordion: resolve(dirname, 'src/components/accordion.tsx'),
                alert: resolve(dirname, 'src/components/alert.tsx'),
                areaChart: resolve(dirname, 'src/components/areaChart.tsx'),
                aspectRatio: resolve(dirname, 'src/components/aspectRatio.tsx'),
                avatar: resolve(dirname, 'src/components/avatar.tsx'),
                avatarStack: resolve(dirname, 'src/components/avatarStack.tsx'),
                badge: resolve(dirname, 'src/components/badge.tsx'),
                banner: resolve(dirname, 'src/components/banner.tsx'),
                barChart: resolve(dirname, 'src/components/barChart.tsx'),
                blockquote: resolve(dirname, 'src/components/blockquote.tsx'),
                box: resolve(dirname, 'src/components/box.tsx'),
                breadcrumbs: resolve(dirname, 'src/components/breadcrumbs.tsx'),
                bulletChart: resolve(dirname, 'src/components/bulletChart.tsx'),
                button: resolve(dirname, 'src/components/button.tsx'),
                card: resolve(dirname, 'src/components/card.tsx'),
                carousel: resolve(dirname, 'src/components/carousel.tsx'),
                cartesianGrid: resolve(
                    dirname,
                    'src/components/cartesianGrid.tsx',
                ),
                chartTooltip: resolve(
                    dirname,
                    'src/components/chartTooltip.tsx',
                ),
                checkbox: resolve(dirname, 'src/components/checkbox.tsx'),
                chip: resolve(dirname, 'src/components/chip.tsx'),
                code: resolve(dirname, 'src/components/code.tsx'),
                colorPicker: resolve(dirname, 'src/components/colorPicker.tsx'),
                combobox: resolve(dirname, 'src/components/combobox.tsx'),
                commandPalette: resolve(
                    dirname,
                    'src/components/commandPalette.tsx',
                ),
                confirmDialog: resolve(
                    dirname,
                    'src/components/confirmDialog.tsx',
                ),
                contextMenu: resolve(dirname, 'src/components/contextMenu.tsx'),
                datePicker: resolve(dirname, 'src/components/datePicker.tsx'),
                divider: resolve(dirname, 'src/components/divider.tsx'),
                donutChart: resolve(dirname, 'src/components/donutChart.tsx'),
                drawer: resolve(dirname, 'src/components/drawer.tsx'),
                emptyState: resolve(dirname, 'src/components/emptyState.tsx'),
                fileUpload: resolve(dirname, 'src/components/fileUpload.tsx'),
                flex: resolve(dirname, 'src/components/flex.tsx'),
                formControl: resolve(dirname, 'src/components/formControl.tsx'),
                funnelChart: resolve(dirname, 'src/components/funnelChart.tsx'),
                gauge: resolve(dirname, 'src/components/gauge.tsx'),
                grid: resolve(dirname, 'src/components/grid.tsx'),
                heading: resolve(dirname, 'src/components/heading.tsx'),
                heatmap: resolve(dirname, 'src/components/heatmap.tsx'),
                hoverCard: resolve(dirname, 'src/components/hoverCard.tsx'),
                image: resolve(dirname, 'src/components/image.tsx'),
                input: resolve(dirname, 'src/components/input.tsx'),
                kbd: resolve(dirname, 'src/components/kbd.tsx'),
                legend: resolve(dirname, 'src/components/legend.tsx'),
                lineChart: resolve(dirname, 'src/components/lineChart.tsx'),
                link: resolve(dirname, 'src/components/link.tsx'),
                list: resolve(dirname, 'src/components/list.tsx'),
                menu: resolve(dirname, 'src/components/menu.tsx'),
                meter: resolve(dirname, 'src/components/meter.tsx'),
                modal: resolve(dirname, 'src/components/modal.tsx'),
                multiInput: resolve(dirname, 'src/components/multiInput.tsx'),
                navbar: resolve(dirname, 'src/components/navbar.tsx'),
                numberInput: resolve(dirname, 'src/components/numberInput.tsx'),
                pagination: resolve(dirname, 'src/components/pagination.tsx'),
                passwordInput: resolve(
                    dirname,
                    'src/components/passwordInput.tsx',
                ),
                popover: resolve(dirname, 'src/components/popover.tsx'),
                progress: resolve(dirname, 'src/components/progress.tsx'),
                radarChart: resolve(dirname, 'src/components/radarChart.tsx'),
                radio: resolve(dirname, 'src/components/radio.tsx'),
                radioGroup: resolve(dirname, 'src/components/radioGroup.tsx'),
                responsiveContainer: resolve(
                    dirname,
                    'src/components/responsiveContainer.tsx',
                ),
                scatterPlot: resolve(dirname, 'src/components/scatterPlot.tsx'),
                scrollArea: resolve(dirname, 'src/components/scrollArea.tsx'),
                searchInput: resolve(dirname, 'src/components/searchInput.tsx'),
                segmentedControl: resolve(
                    dirname,
                    'src/components/segmentedControl.tsx',
                ),
                select: resolve(dirname, 'src/components/select.tsx'),
                sidebar: resolve(dirname, 'src/components/sidebar.tsx'),
                skeleton: resolve(dirname, 'src/components/skeleton.tsx'),
                slider: resolve(dirname, 'src/components/slider.tsx'),
                spacer: resolve(dirname, 'src/components/spacer.tsx'),
                sparkline: resolve(dirname, 'src/components/sparkline.tsx'),
                spinner: resolve(dirname, 'src/components/spinner.tsx'),
                stat: resolve(dirname, 'src/components/stat.tsx'),
                stepper: resolve(dirname, 'src/components/stepper.tsx'),
                switch: resolve(dirname, 'src/components/switch.tsx'),
                table: resolve(dirname, 'src/components/table.tsx'),
                tabs: resolve(dirname, 'src/components/tabs.tsx'),
                text: resolve(dirname, 'src/components/text.tsx'),
                textarea: resolve(dirname, 'src/components/textarea.tsx'),
                theme: resolve(dirname, 'src/theme.tsx'),
                timeline: resolve(dirname, 'src/components/timeline.tsx'),
                toast: resolve(dirname, 'src/components/toast.tsx'),
                tooltip: resolve(dirname, 'src/components/tooltip.tsx'),
                tree: resolve(dirname, 'src/components/tree.tsx'),
                valueScaleSelector: resolve(
                    dirname,
                    'src/components/valueScaleSelector.tsx',
                ),
                visuallyHidden: resolve(
                    dirname,
                    'src/components/visuallyHidden.tsx',
                ),
            },
            formats: ['es'],
            cssFileName: 'style',
        },
        rollupOptions: {
            external: [
                'react',
                'react-dom',
                'react/jsx-runtime',
                /^lit(\/|$)/,
                /^@lit\//,
                /^@lit-labs\//,
            ],
            output: {
                preserveModules: false,
                entryFileNames: '[name].js',
                // The `@lit/react` wrappers use hooks, so each react/* entry
                // starts with 'use client' and a Next.js Server Component can
                // import it. Rollup drops a directive written in a source
                // module, so it goes in as a banner, which lands after
                // minification. `pnpm check:use-client` checks the output.
                banner: (chunk) =>
                    chunk.isEntry && chunk.name.startsWith('react/')
                        ? "'use client';"
                        : '',
                // Code that several entries share, such as a class another
                // element extends, lands here; sideEffects in package.json
                // lists this directory, so a bare import of one entry keeps
                // the `customElements.define` it reaches.
                chunkFileNames: 'chunks/[name]-[hash].js',
                assetFileNames: (assetInfo) => {
                    const name = assetInfo.names?.[0] ?? '';
                    return name.endsWith('.css')
                        ? '[name][extname]'
                        : 'assets/[name]-[hash][extname]';
                },
            },
        },
        sourcemap: true,
        minify: 'esbuild',
        cssCodeSplit: false,
    },
});
