import { org } from "@krizaka/org";
import { SiteFooter, SiteFooterLink } from "@krizaka/ui/site-footer";
import { format, getDictionary, type Locale } from "@/lib/i18n";
import { LICENSE, LICENSE_URL, NPM_ORG_URL, REPOSITORY_URL } from "@/lib/site";
import FamilyStrip from "./FamilyStrip";

/** The footer of the boards, three rows on a desktop: the family, this site's own links, the legal line of @krizaka/org. No version:
    each package has its own. `wide`: on the documentation's width. */
export default function SiteFoot({ locale, wide = false }: Readonly<{ locale: Locale; wide?: boolean }>) {
  const words = getDictionary(locale).footer;
  const own = [
    { label: words.source, href: REPOSITORY_URL },
    { label: format(words.license, { license: LICENSE }), href: LICENSE_URL },
    { label: words.npm, href: NPM_ORG_URL },
  ];
  return (
    <SiteFooter
      current="ts"
      variant={wide ? "docs" : "site"}
      className="kz-site-foot"
      config={{
        label: words.aria,
        columns: [],
        legal: {
          legalName: org.company.legalName,
          neq: org.company.neq,
          city: org.company.city,
          showVersion: false,
          links: org.footer.legal.map((link) => ({
            label: link.label[locale],
            href: link.url[locale],
            external: true,
          })),
        },
        social: org.links.social.map((account) => ({ id: account.id, label: account.label, href: account.url })),
      }}
    >
      <FamilyStrip words={words} />
      <nav aria-label={words.own} className="col-span-full min-w-0">
        <ul className="m-0 -mx-2 flex list-none flex-wrap gap-x-2 gap-y-0 p-0">
          {own.map((link) => (
            <li key={link.href}>
              <SiteFooterLink href={link.href} className="inline-flex min-h-11 min-w-11 items-center px-2">
                {link.label}
              </SiteFooterLink>
            </li>
          ))}
        </ul>
      </nav>
    </SiteFooter>
  );
}
