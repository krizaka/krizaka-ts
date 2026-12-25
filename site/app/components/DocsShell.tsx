import type { ReactNode } from "react";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import { localizedPath, getDictionary, type Locale } from "@/lib/i18n";
import { treeOf } from "@/lib/source";
import { Frame } from "./SiteRoot";

/* The documentation: Fumadocs' layout (the sidebar of content/docs, the table of contents) inside the site's frame, until
   krizaka-internal#8139 draws it. The home (app/(en)/page.tsx) is outside it: a landing page has no sidebar. Both languages' (docs)
   layouts are this. */
export default function DocsShell({ locale, children }: Readonly<{ locale: Locale; children: ReactNode }>) {
  const t = getDictionary(locale);
  return (
    <Frame locale={locale} docs>
      <DocsLayout
        tree={treeOf(locale)}
        nav={{ title: t.site.name, url: localizedPath(locale, "/") }}
        themeSwitch={{ enabled: false }}
        searchToggle={{ enabled: false }}
        containerProps={{ className: "kz-docs" }}
      >
        {children}
      </DocsLayout>
    </Frame>
  );
}
