import { org } from "@krizaka/org";
import { ProductLogo } from "@krizaka/ui";
import { SiteFooter } from "@krizaka/ui/site-footer";
import { siteFooterConfig } from "@krizaka/ui/site-footer/config";
import { familyLabels } from "@krizaka/ui/sites";
import { format, getDictionary, type Locale } from "@/lib/i18n";
import { LICENSE, LICENSE_URL, NPM_ORG_URL, REPOSITORY_URL } from "@/lib/site";

/** The footer every Krizaka site shares: the family, this site's own links, the legal line of @krizaka/org. No version: each package
    has its own. `wide`: on the documentation's width. */
export default function SiteFoot({ locale, wide = false }: Readonly<{ locale: Locale; wide?: boolean }>) {
  const words = getDictionary(locale).footer;
  return (
    <SiteFooter
      current="ts"
      variant={wide ? "docs" : "site"}
      labels={familyLabels[locale]}
      config={siteFooterConfig(org, {
        labels: familyLabels[locale],
        mark: ProductLogo,
        links: {
          label: words.own,
          items: [
            { label: words.source, href: REPOSITORY_URL, external: true },
            { label: format(words.license, { license: LICENSE }), href: LICENSE_URL, external: true },
            { label: words.npm, href: NPM_ORG_URL, external: true },
          ],
        },
      })}
    />
  );
}
