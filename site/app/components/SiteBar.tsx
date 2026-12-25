"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SearchIcon } from "@krizaka/icons";
import { ProductLogo } from "@krizaka/ui";
import { Button } from "@krizaka/ui/button";
import { languageNames } from "@krizaka/ui/language-switch";
import { NavBar } from "@krizaka/ui/nav-bar";
import { Page } from "@krizaka/ui/page";
import { ThemeToggle } from "@krizaka/ui/theme";
import { LOCALES, localizedPath, splitLocale, type Locale } from "@/lib/locale";
import type { TranslationDictionary } from "@/lib/i18n";
import { REPOSITORY_URL } from "@/lib/site";
import type { GuideGroup } from "@/lib/source";
import type { SearchWords } from "./SearchDialog";

/** The palette and the search engine come when a reader first opens the search. */
const SearchDialog = dynamic(() => import("./SearchDialog"), { ssr: false });

type SearchProps = Readonly<{ locale: Locale; words: SearchWords; guides: readonly GuideGroup[] }>;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable]") !== null;

/** The search button, and its keys: « / », ⌘K or Ctrl K. The 404 holds a bar per language (app/global-not-found.tsx): the one of the
    document's language answers. */
function Search(props: SearchProps) {
  const { locale } = props;
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(false);
  const show = (next: boolean) => {
    setAsked(true);
    setOpen(next);
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const palette = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      if (!palette && (event.key !== "/" || isTyping(event.target))) return;
      if (document.documentElement.lang !== locale) return;
      event.preventDefault();
      show(true);
    };
    globalThis.addEventListener("keydown", onKey);
    return () => globalThis.removeEventListener("keydown", onKey);
  }, [locale]);
  return (
    <>
      <Button
        variant="ghost"
        className="size-11 px-0"
        aria-label={props.words.label}
        aria-keyshortcuts="/ Meta+K Control+K"
        onClick={() => show(true)}
      >
        <SearchIcon size={18} aria-hidden />
      </Button>
      {asked && <SearchDialog {...props} open={open} onOpenChange={show} />}
    </>
  );
}

type SiteBarProps = Readonly<{
  locale: Locale;
  name: string;
  words: TranslationDictionary["bar"];
  search: SearchProps["words"];
  guides: SearchProps["guides"];
  /** On the documentation's width. */
  wide?: boolean;
  /** The page of an unknown address: the other language has no such page either, so the switch leads to its home. */
  lost?: boolean;
}>;

/** The floating bar of the boards: the mark and the name, this site's own sections, the search, the source, the theme and the
    language; on a phone, the search and one menu. */
export default function SiteBar({ locale, name, words, search, guides, wide = false, lost = false }: SiteBarProps) {
  const { path } = splitLocale(usePathname() ?? "/");
  const page = lost ? "/" : path;
  const home = localizedPath(locale, "/");
  const links = [
    { href: localizedPath(locale, "/start"), label: words.start },
    { href: `${home}#packages`, label: words.packages },
  ].map((link) => ({ ...link, active: !lost && link.href === localizedPath(locale, page) }));
  const languages = LOCALES.map((code) => ({
    code,
    name: languageNames[code] ?? code,
    href: localizedPath(code, page),
  }));
  const theme = <ThemeToggle variant="ghost" label={words.theme} className="size-11" />;
  const language = <NavBar.Language label={words.language} current={locale} languages={languages} linkAs={Link} />;
  return (
    <Page size={wide ? "wide" : undefined} className="kz-site-bar sticky top-3 z-40 pt-3">
      <NavBar.Root label={words.aria} compactAfter={false} className="max-w-none">
        <NavBar.Brand asChild className="min-h-11">
          <Link href={home}>
            <ProductLogo id="krizaka" size={24} animated={false} aria-hidden="true" />
            {name}
          </Link>
        </NavBar.Brand>
        <NavBar.Items>
          {links.map((link) => (
            <NavBar.Link key={link.href} asChild active={link.active} className="h-11">
              <Link href={link.href}>{link.label}</Link>
            </NavBar.Link>
          ))}
        </NavBar.Items>
        <NavBar.Actions>
          <Search locale={locale} words={search} guides={guides} />
          <span className="hidden items-center gap-1 md:inline-flex">
            <NavBar.Repo href={REPOSITORY_URL} label={words.githubAria} className="size-11" />
            {theme}
            {language}
          </span>
          <NavBar.Mobile openLabel={words.open} closeLabel={words.close}>
            {links.map((link) => (
              <NavBar.MobileLink key={link.href} asChild active={link.active}>
                <Link href={link.href}>{link.label}</Link>
              </NavBar.MobileLink>
            ))}
            <NavBar.MobileLink href={REPOSITORY_URL}>{words.githubAria}</NavBar.MobileLink>
            <NavBar.MobilePreferences label={words.preferences}>
              {theme}
              {language}
            </NavBar.MobilePreferences>
          </NavBar.Mobile>
        </NavBar.Actions>
      </NavBar.Root>
    </Page>
  );
}
