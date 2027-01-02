declare module 'virtual:letforge-catalog' {
  export const catalog: import('@letforge/cli/registry').Catalog;
  /** 原本の tokens.css。 */
  export const tokensCss: string;
  export const version: string;
}
