"use client";

import { useStaticSearch } from "fumadocs-core/search/client";
import { useRouter } from "next/navigation";
import { Command, CommandDialog } from "@krizaka/ui/command";
import type { Locale, TranslationDictionary } from "@/lib/i18n";
import { filterGuides, type ResultGroup, resultGroups } from "@/lib/search-results";
import type { GuideGroup } from "@/lib/source";

export type SearchWords = TranslationDictionary["search"];

type SearchDialogProps = Readonly<{
  locale: Locale;
  words: SearchWords;
  guides: readonly GuideGroup[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}>;

/* Gap S5: Krizaka UI draws the palette, and nothing feeds it a documentation's pages. This is the dialog of the boards: the pages
   by group, then, as soon as a word is typed, the pages whose text has it, read from the full-text index of this site
   (app/search.json) in the reader's language. When the index cannot be read, the titles are still searched. */
export default function SearchDialog({ locale, words, guides, open, onOpenChange }: SearchDialogProps) {
  const router = useRouter();
  const { search, onSearchChange, isLoading, data, error } = useStaticSearch({ from: "/search.json", locale });
  const titles = filterGuides(guides, search);
  const groups: readonly ResultGroup[] = search && !error ? resultGroups(data?.items ?? []) : titles;
  const go = (url: string) => {
    onOpenChange(false);
    router.push(url);
  };
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} label={words.label} shouldFilter={false}>
      <Command.Input placeholder={words.placeholder} value={search} onValueChange={onSearchChange} />
      <Command.List label={words.label} emptyLabel={isLoading ? "" : words.empty}>
        {groups.map((group) => (
          <Command.Group key={group.id} heading={group.title}>
            {group.items.map((item) => (
              <Command.Item key={item.id} value={item.id} onSelect={() => go(item.url)}>
                <span className="line-clamp-2 min-w-0 [overflow-wrap:anywhere]">{item.label}</span>
              </Command.Item>
            ))}
          </Command.Group>
        ))}
      </Command.List>
    </CommandDialog>
  );
}
