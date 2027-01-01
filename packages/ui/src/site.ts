/** Both addresses can be changed for a build, to run the two sites together somewhere else. */
const { VITE_SITE_URL, VITE_DOCS_URL } = import.meta.env ?? {};

export const site = {
  name: "42space",
  url: (VITE_SITE_URL as string) ?? "https://42space.siglag.com",
  docs: (VITE_DOCS_URL as string) ?? "https://docs.42space.siglag.com",
  title: "42space: your setup, at every seat",
  description:
    "Log in to any 42 machine and find your tools, VS Code extensions, projects and secret files already there. No sudo, no dependencies.",
  repo: "https://github.com/DevRoots-Studio/42space",
};

/** Who builds 42space. */
export const devroots = {
  github: "https://github.com/DevRoots-Studio",
  youtube: "https://www.youtube.com/@devrootsstudio",
  instagram: "https://www.instagram.com/devroots_",
  selfhost: "https://github.com/DevRoots-Studio/SelfHost-Helper",
};

/** The address of a page of the documentation, such as "guide/introduction". */
export const docsPage = (page: string) => `${site.docs}/${page}`;
