import type { ReactNode } from "react";
import { cn } from "@krizaka/ui/cn";
import { SkipLink } from "@krizaka/ui/skip-link";
import { ThemeProvider, ThemeScript } from "@krizaka/ui/theme";
import { getDictionary, type Locale } from "@/lib/i18n";
import { guideGroups } from "@/lib/source";
import { textFace, titleFace } from "../fonts";
import { DocsProviders } from "./DocsProviders";
import { I18nProvider } from "./I18nProvider";
import SiteBar from "./SiteBar";
import SiteFoot from "./SiteFoot";
import "../globals.css";

/** The ground of the product register (`--kz-surface-0`) in each theme, for the browser's own bar: a meta cannot read a token. */
const GROUNDS = [
  { scheme: "light", colour: "#fbfbfa" },
  { scheme: "dark", colour: "#111318" },
];

/** Where the skip link leads: the content of the page, past the bar. */
export const CONTENT = "content";
/** The same in the documentation, past its sidebar: the id Fumadocs gives the article of a page. */
const DOCS_CONTENT = "nd-page";

type SiteRootProps = Readonly<{ locale: Locale; head?: ReactNode; children: ReactNode }>;

/* The document of one language (the two root layouts, app/(en) and app/fr, are this) in the product register: its two faces, no
   brand class, and the theme of the system unless the reader chose one (`kz-theme`, no flash). */
export default function SiteRoot({ locale, head, children }: SiteRootProps) {
  const { chrome } = getDictionary(locale);
  return (
    <html
      lang={locale}
      data-surface="product"
      className={cn(textFace.variable, titleFace.variable)}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <ThemeScript defaultMode="system" />
        {GROUNDS.map(({ scheme, colour }) => (
          <meta key={scheme} name="theme-color" media={`(prefers-color-scheme: ${scheme})`} content={colour} />
        ))}
        {head}
      </head>
      <body>
        <ThemeProvider defaultMode="system">
          <I18nProvider locale={locale} messages={{ chrome }}>
            <DocsProviders>{children}</DocsProviders>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

type FrameProps = Readonly<{
  locale: Locale;
  /** A documentation page: the wider frame of its two side columns, and its own `main` inside, after the sidebar. */
  docs?: boolean;
  children: ReactNode;
}>;

/** The frame of the boards around a page: the skip link, the bar, the content, the footer (see app/global-not-found.tsx for the page
    of an unknown address, which has one per language). */
export function Frame({ locale, docs = false, children }: FrameProps) {
  return (
    <>
      <SkipLink href={`#${docs ? DOCS_CONTENT : CONTENT}`}>{getDictionary(locale).bar.skip}</SkipLink>
      <Top locale={locale} wide={docs} />
      {docs ? children : <main id={CONTENT}>{children}</main>}
      <SiteFoot locale={locale} wide={docs} />
    </>
  );
}

/** The bar of a page, with its words and its pages. */
export function Top({ locale, wide, lost }: Readonly<{ locale: Locale; wide?: boolean; lost?: boolean }>) {
  const t = getDictionary(locale);
  return (
    <SiteBar
      locale={locale}
      name={t.site.name}
      words={t.bar}
      search={t.search}
      guides={guideGroups(locale)}
      wide={wide}
      lost={lost}
    />
  );
}
