import type { Metadata } from "next";
import { SkipLink } from "@krizaka/ui/skip-link";
import { getDictionary, LOCALES } from "@/lib/i18n";
import Missing from "./components/Missing";
import SiteFoot from "./components/SiteFoot";
import SiteRoot, { CONTENT, Top } from "./components/SiteRoot";

/* The page of an unknown address. A static host serves one 404.html for the site, so it holds both languages, each in its own frame:
   the address says which one is shown, before the first paint (`data-address`, globals.css). Without JavaScript both messages are
   shown, in the English frame. */
export const metadata: Metadata = { title: "404 · Krizaka TypeScript", robots: { index: false } };

/** The address's prefix picks the language, as `splitLocale` reads it (lib/locale.ts). */
const PICK_LANGUAGE = String.raw`(function(d){var fr=/^\/fr(\/|$)/.test(location.pathname);d.lang=fr?"fr":"en";d.dataset.address=d.lang})(document.documentElement)`;

export default function GlobalNotFound() {
  return (
    <SiteRoot locale="en" head={<script dangerouslySetInnerHTML={{ __html: PICK_LANGUAGE }} />}>
      <SkipLink href={`#${CONTENT}`}>
        {LOCALES.map((locale) => (
          <span key={locale} lang={locale} data-frame={locale}>
            {getDictionary(locale).bar.skip}
          </span>
        ))}
      </SkipLink>
      {LOCALES.map((locale) => (
        <div key={locale} lang={locale} data-frame={locale} className="contents">
          <Top locale={locale} lost />
        </div>
      ))}
      <main id={CONTENT}>
        {LOCALES.map((locale) => (
          <div key={locale} lang={locale} data-message={locale}>
            <Missing locale={locale} />
          </div>
        ))}
      </main>
      {LOCALES.map((locale) => (
        <div key={locale} lang={locale} data-frame={locale} className="contents">
          <SiteFoot locale={locale} />
        </div>
      ))}
    </SiteRoot>
  );
}
