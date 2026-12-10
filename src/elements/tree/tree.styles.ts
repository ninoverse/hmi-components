import { css } from 'lit';

/* Tree: a column of hmi-tree-item nodes. Each node draws its own row and the
   group of its children; the tree only lays them out. */
export const styles = css`
    :host {
        display: block;
        min-width: 0;
    }

    .tree {
        display: flex;
        flex-direction: column;
        font-family: var(--font-default);
        color: var(--on-panel, var(--on-background));
    }
`;
