import type { CSSProperties } from "react";
import Link from "next/link";
import { Button } from "@krizaka/ui/button";
import { CodeBlock } from "@krizaka/ui/code-block";
import { DescriptionList, type DescriptionItem } from "@krizaka/ui/description-list";
import { Section } from "@krizaka/ui/page";
import { PageHero } from "@krizaka/ui/page-hero";
import example from "@/lib/generated/example.json";
import { asked } from "@/lib/guide";
import { factsOf, packagesOf, stateOf } from "@/lib/home";
import { format, getDictionary, localizedPath, type Locale, type TranslationDictionary } from "@/lib/i18n";
import { HERO_PACKAGE } from "@/lib/install";
import { packages } from "@/lib/packages";
import { REPOSITORY_URL } from "@/lib/site";
import InstallTabs from "./InstallTabs";
import PackageRows from "./PackageRows";
import { Sentences, Split, State } from "./parts";
import { Frame } from "./SiteRoot";

/* The home of ts.krizaka.com, as on the boards: the promise and the state of the library, the line that installs a package with its
   facts, an example that is a test's own lines, the public packages, what a package asks (the guide's own lines), the way in. Every
   word is a message or the guide's; every figure is read (lib/home.ts). */

type Words = TranslationDictionary["home"];

/** The room above and under the hero, by the knobs of `PageHero`. */
const HERO_ROOM = { "--kz-hero-top": "clamp(2.5rem, 7vw, 5rem)", "--kz-hero-bottom": "0.5rem" } as CSSProperties;

/** The one action of the page, the same in the hero and at the end. */
function Start({ locale, label }: Readonly<{ locale: Locale; label: string }>) {
  return (
    <Button asChild variant="primary" size="lg" className="justify-self-start">
      <Link href={localizedPath(locale, "/start")}>{label}</Link>
    </Button>
  );
}

function Hero({ locale, words, state }: Readonly<{ locale: Locale; words: Words["hero"]; state: readonly string[] }>) {
  return (
    <PageHero
      className="lib-hero"
      backdrop="none"
      style={HERO_ROOM}
      title={
        <>
          <span className="block">{words.promise}</span> <span className="block">{words.result}</span>
        </>
      }
      aside={
        <div className="grid max-w-120 gap-4">
          <p className="m-0 text-body-lg text-fg-secondary">{words.lead}</p>
          <State sentences={state} />
          <Start locale={locale} label={words.action} />
        </div>
      }
    />
  );
}

/** The line to copy, and beside it what the build read of that package. */
function InstallLine({
  locale,
  label,
  facts,
}: Readonly<{ locale: Locale; label: string; facts: readonly DescriptionItem[] }>) {
  return (
    <Section aria-labelledby="install" spacing="sm">
      <h2 id="install" className="sr-only">
        {label}
      </h2>
      <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]" data-block="install">
        <div className="min-w-0">
          <InstallTabs names={HERO_PACKAGE} locale={locale} />
        </div>
        {/* Gap 13 (krizaka-internal#8090): DescriptionList has one size, made for a details panel; the pairs take the page's reading sizes. */}
        <DescriptionList
          aria-label={HERO_PACKAGE}
          className="gap-0 self-start divide-y divide-border-default border-y border-border-default [&>div]:py-3.5 [&_dd]:mt-1 [&_dd]:text-body-lg [&_dt]:text-body-sm"
          items={facts}
        />
      </div>
    </Section>
  );
}

/** The lines of the test, linked to where they are at the commit being built (scripts/gen-example.mjs). */
function Example({ words, copy }: Readonly<{ words: Words["example"]; copy: TranslationDictionary["install"] }>) {
  const source = `${REPOSITORY_URL}/blob/${example.commit}/${example.path}#L${example.first}-L${example.last}`;
  return (
    <Split id="example" title={words.title} lead={words.lead}>
      <figure className="m-0">
        <CodeBlock
          code={example.code}
          language="ts"
          file={example.file}
          copyLabel={copy.copy}
          copiedLabel={copy.copied}
        />
        <figcaption className="mt-3 max-w-[70ch] text-caption text-fg-secondary">
          <a href={source} className="text-accent-text underline underline-offset-2 hover:text-fg">
            {format(words.source, { package: example.package, file: example.file })}
          </a>
        </figcaption>
      </figure>
    </Split>
  );
}

export default function Home({ locale }: Readonly<{ locale: Locale }>) {
  const dictionary = getDictionary(locale);
  const { hero, example: exampleWords, closing } = dictionary.home;
  const listed = packages();
  const state = stateOf(hero, listed);
  const { title, lead, note, columns, rows } = packagesOf(dictionary, listed, locale);
  const { title: asksTitle, lines } = asked(locale);
  return (
    <Frame locale={locale}>
      <Hero locale={locale} words={hero} state={state} />
      <InstallLine locale={locale} label={dictionary.install.label} facts={factsOf(dictionary, listed)} />
      <Example words={exampleWords} copy={dictionary.install} />
      <Section id="packages" title={title} lead={lead}>
        <PackageRows title={title} columns={columns} rows={rows} />
        <p className="mt-4 mb-0 max-w-[70ch] text-caption text-fg-secondary">{note}</p>
      </Section>
      <Split id="asks" title={asksTitle}>
        <Sentences rows={lines} label={asksTitle} />
      </Split>
      <Section id="next" title={closing.title} lead={closing.lead}>
        <Start locale={locale} label={hero.action} />
        <State sentences={state} className="mt-5" />
      </Section>
    </Frame>
  );
}
