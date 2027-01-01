declare const __VERCEL__: boolean;

declare module "virtual:docs/nav" {
  const nav: import("../plugins/docs.ts").NavItem[];
  export default nav;
}

declare module "virtual:docs/search" {
  const entries: import("../plugins/docs.ts").SearchEntry[];
  export default entries;
}

declare module "*.md" {
  const doc: import("../plugins/docs.ts").Doc;
  export default doc;
}
