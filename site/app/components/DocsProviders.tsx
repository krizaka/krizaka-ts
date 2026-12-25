"use client";

import type { ReactNode } from "react";
import { RootProvider } from "fumadocs-ui/provider/next";
import { useI18n } from "./I18nProvider";

/* Fumadocs' providers for the documentation's layout, with its interface texts from the site's messages. The theme is the site's
   (ThemeProvider, html.light) and so is the search (SearchDialog.tsx): Fumadocs' own are off. */
export function DocsProviders({ children }: Readonly<{ children: ReactNode }>) {
  const { locale, t } = useI18n();
  const c = t.chrome;
  const translations: Record<string, string> = {
    "On this page(table of contents)": c.onThisPage,
    "No Headings(table of contents)": c.noHeadings,
    "Next Page(pagination)": c.nextPage,
    "Previous Page(pagination)": c.previousPage,
    "Copy Text(code block)(aria-label)": c.copy,
    "Copied Text(code block)(aria-label)": c.copied,
    "Open Sidebar(sidebar)(aria-label)": c.openSidebar,
    "Close Sidebar(sidebar)(aria-label)": c.closeSidebar,
    "Close Sidebar(aria-label)": c.closeSidebar,
    "Collapse Sidebar(sidebar)(aria-label)": c.collapseSidebar,
    "Last updated on(page footer)": c.lastUpdated,
  };
  return (
    <RootProvider theme={{ enabled: false }} search={{ enabled: false }} i18n={{ locale, translations }}>
      {children}
    </RootProvider>
  );
}
