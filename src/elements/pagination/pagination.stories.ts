import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html, nothing } from 'lit';
import '../card/card.js';
import './pagination.js';
import type {
    HmiPagination,
    PaginationChangeDetail,
    PaginationNavDetail,
} from './pagination.js';

type Args = Pick<
    HmiPagination,
    | 'page'
    | 'total'
    | 'siblings'
    | 'href'
    | 'label'
    | 'prevLabel'
    | 'nextLabel'
    | 'pageLabel'
>;

const meta = {
    title: 'Components/Navigation/Pagination',
    component: 'hmi-pagination',
    tags: ['autodocs'],
    args: {
        page: 8,
        total: 20,
        siblings: 1,
        href: '',
        label: 'Pagination',
        prevLabel: 'Previous page',
        nextLabel: 'Next page',
        pageLabel: 'Page {page}',
    },
    argTypes: {
        page: { control: { type: 'number', min: 1 } },
        total: { control: { type: 'number', min: 0 } },
        siblings: { control: { type: 'number', min: 0 } },
        href: { control: 'text' },
    },
    // Without href the element owns `page`: a click moves it, then fires
    // `hmi-change`. With href the pages are links; the story cancels
    // `hmi-nav` and logs it, so the frame stays.
    render: (args) =>
        html`<hmi-pagination
            .page=${args.page}
            .total=${args.total}
            .siblings=${args.siblings}
            href=${args.href || nothing}
            label=${args.label}
            prev-label=${args.prevLabel}
            next-label=${args.nextLabel}
            page-label=${args.pageLabel}
            @hmi-change=${(e: CustomEvent<PaginationChangeDetail>) =>
                console.log('hmi-change', e.detail)}
            @hmi-nav=${(e: CustomEvent<PaginationNavDetail>) => {
                e.preventDefault();
                console.log('hmi-nav', e.detail);
            }}
        ></hmi-pagination>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Pagination } from \'@ninoverse/hmi-components/react/pagination\'` — `<Pagination page={page} total={20} onChange={(e) => setPage(e.detail.value)} />`, or with `href="?page={page}"` and `onNav` for a router.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** Up to seven pages are all shown. */
export const Short: Story = { args: { page: 3, total: 5 } };

/** The window keeps seven slots, so the arrows stay put as the page moves. */
export const FirstPage: Story = { args: { page: 1 } };

export const LastPage: Story = { args: { page: 20 } };

/** Below two pages, nothing renders. */
export const OnePage: Story = { args: { page: 1, total: 1 } };

/** `siblings="0"` keeps only the current page between the ends, for a narrow column. */
export const NoSiblings: Story = { args: { siblings: 0 } };

/** With `href`, each page is a link; a plain click fires the cancelable `hmi-nav`. */
export const Links: Story = { args: { href: '?page={page}' } };

/** The names are properties, so they can be translated. */
export const Translated: Story = {
    args: {
        label: 'Pagination des résultats',
        prevLabel: 'Page précédente',
        nextLabel: 'Page suivante',
        pageLabel: 'Page {page}',
    },
};

/** In right to left, Previous is on the right and the arrows point outward. */
export const RightToLeft: Story = {
    render: (args) => html`<div dir="rtl">${meta.render(args)}</div>`,
};

/** In an ink or accent card, the pager takes the card's colours. */
export const InCards: Story = {
    render: (args) =>
        html`<div style="display: grid; gap: 16px; max-width: 400px">
            <hmi-card variant="ink">${meta.render(args)}</hmi-card>
            <hmi-card variant="accent">${meta.render(args)}</hmi-card>
        </div>`,
};
