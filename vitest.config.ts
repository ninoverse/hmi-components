import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
import type { BrowserCommand } from 'vitest/node';
import { colorThemes } from './scripts/color-themes-plugin';

/* `renderOnServer(strings, values, modules)`, for the browser tests: renders
   the template `strings` and `values` would make with @lit-labs/ssr in Node,
   after importing the element modules it names (paths from the repository
   root), and returns the HTML a server would send. The values cross as JSON.
   `shared/hydration.test.ts` hydrates it in the browser. */
const renderOnServer: BrowserCommand<
    [strings: string[], values: unknown[], modules: string[]]
> = async ({ project }, strings, values, modules) => {
    const { render } = await import('@lit-labs/ssr');
    const { collectResult } = await import(
        '@lit-labs/ssr/lib/render-result.js'
    );
    const { html } = await import('lit');
    for (const module of modules) await project.import(`/${module}`);
    const template = Object.assign([...strings], { raw: [...strings] });
    return collectResult(render(html(template, ...values)));
};

/** A node of the accessibility tree, as `accessibilityTree` returns it. */
interface AxNode {
    role: string;
    name: string;
    description?: string;
    value?: string;
    /** The range of a meter or the like: `valuemin` and `valuemax`. */
    min?: number;
    max?: number;
    children: AxNode[];
}

/* `accessibilityTree(selector)`, for the browser tests: the accessibility tree
   Chromium builds for the first element `selector` matches in the test's page,
   shadow roots included and the nodes it ignores left out. Playwright's own
   aria snapshot works roles out from the DOM, so it misses what the browser
   itself gives assistive technology. */
const accessibilityTree: BrowserCommand<[selector: string]> = async (
    context,
    selector,
) => {
    if (context.provider.name !== 'playwright') {
        throw new Error('accessibilityTree needs the Playwright provider');
    }
    const { page } = context as unknown as {
        page: import('playwright').Page;
    };
    const frame = await (
        context as unknown as { frame(): Promise<import('playwright').Frame> }
    ).frame();
    const cdp = await page.context().newCDPSession(page);
    try {
        type DomNode = {
            nodeId: number;
            frameId?: string;
            contentDocument?: DomNode;
            children?: DomNode[];
            shadowRoots?: DomNode[];
        };
        type FrameTree = {
            frame: { id: string; url: string };
            childFrames?: FrameTree[];
        };
        const { frameTree } = (await cdp.send('Page.getFrameTree')) as {
            frameTree: FrameTree;
        };
        const findFrame = (tree: FrameTree): string | undefined =>
            tree.frame.url === frame.url()
                ? tree.frame.id
                : tree.childFrames?.map(findFrame).find(Boolean);
        const frameId = findFrame(frameTree);
        if (!frameId) throw new Error('No frame for the test page');
        const { root } = (await cdp.send('DOM.getDocument', {
            depth: -1,
            pierce: true,
        })) as { root: DomNode };
        const findDocument = (node: DomNode): DomNode | undefined => {
            if (node.frameId === frameId && node.contentDocument)
                return node.contentDocument;
            for (const child of [
                ...(node.children ?? []),
                ...(node.shadowRoots ?? []),
                ...(node.contentDocument ? [node.contentDocument] : []),
            ]) {
                const found = findDocument(child);
                if (found) return found;
            }
            return undefined;
        };
        const doc = findDocument(root) ?? root;
        const { nodeId } = (await cdp.send('DOM.querySelector', {
            nodeId: doc.nodeId,
            selector,
        })) as { nodeId: number };
        if (!nodeId) throw new Error(`No element matches ${selector}`);
        const { node } = (await cdp.send('DOM.describeNode', { nodeId })) as {
            node: { backendNodeId: number };
        };
        type Raw = {
            nodeId: string;
            ignored: boolean;
            role?: { value: string };
            name?: { value: string };
            description?: { value: string };
            value?: { value: string | number };
            properties?: { name: string; value: { value: unknown } }[];
            childIds?: string[];
            backendDOMNodeId?: number;
        };
        const { nodes } = (await cdp.send('Accessibility.getFullAXTree', {
            frameId,
        })) as { nodes: Raw[] };
        const byId = new Map(nodes.map((n) => [n.nodeId, n]));
        const build = (raw: Raw): AxNode[] => {
            const children = (raw.childIds ?? []).flatMap((id) => {
                const child = byId.get(id);
                return child ? build(child) : [];
            });
            const role = raw.role?.value ?? '';
            if (raw.ignored || role === 'none' || role === 'InlineTextBox')
                return children;
            const property = (name: string) =>
                raw.properties?.find((p) => p.name === name)?.value.value;
            const out: AxNode = {
                role,
                name: raw.name?.value ?? '',
                children,
            };
            if (raw.description?.value) out.description = raw.description.value;
            if (raw.value?.value !== undefined && raw.value.value !== '')
                out.value = String(raw.value.value);
            const min = property('valuemin');
            const max = property('valuemax');
            if (typeof min === 'number') out.min = min;
            if (typeof max === 'number') out.max = max;
            return [out];
        };
        const start = nodes.find(
            (n) => n.backendDOMNodeId === node.backendNodeId,
        );
        if (!start) throw new Error(`No accessibility node for ${selector}`);
        return build(start);
    } finally {
        await cdp.detach();
    }
};

/* Two projects:
   - browser: `*.test.ts` under src/elements and src/react run in real Chromium
     (Playwright).
   - ssr: `*.ssr.test.ts` run in Node against @lit-labs/ssr, and the tests
     of the scripts in scripts/, which run in Node too.
   `pnpm test` / `pnpm test:ssr` select one project each. */
export default defineConfig({
    // The colour themes' CSS, generated from their seeds, which the tests read.
    plugins: [colorThemes()],
    test: {
        passWithNoTests: true,
        projects: [
            {
                // Pre-bundle what every browser test imports so Vite does not
                // discover them mid-run and reload the tests.
                optimizeDeps: {
                    include: [
                        'lit',
                        'lit/decorators.js',
                        'lit/directives/if-defined.js',
                        'lit/directives/live.js',
                        'lit/directives/repeat.js',
                        'lit/directives/style-map.js',
                        '@lit/react',
                        'react',
                        'react-dom',
                        'react-dom/client',
                        'react/jsx-dev-runtime',
                    ],
                },
                test: {
                    name: 'browser',
                    include: [
                        'src/elements/**/*.test.ts',
                        'src/react/**/*.test.ts',
                    ],
                    exclude: ['**/*.ssr.test.ts'],
                    browser: {
                        enabled: true,
                        headless: true,
                        provider: playwright(),
                        instances: [{ browser: 'chromium' }],
                        screenshotFailures: false,
                        commands: { renderOnServer, accessibilityTree },
                    },
                },
            },
            {
                test: {
                    name: 'ssr',
                    include: [
                        'src/elements/**/*.ssr.test.ts',
                        'src/react/**/*.ssr.test.ts',
                        'scripts/*.test.ts',
                    ],
                    environment: 'node',
                },
            },
        ],
    },
});
