import { Button } from "@krizaka/ui/button";
import { ErrorPage } from "@krizaka/ui/error-page";
import { getDictionary, localizedPath, type Locale } from "@/lib/i18n";

/* Gap S8 (it ends with krizaka-internal#8094): `ErrorPage` is written around a bird and draws its code as a large outline, centred.
   Here it has no bird, the code is a small figure in ink above the title, and the block starts on the frame's left edge
   (`.lib-missing`, globals.css). */
export default function Missing({ locale }: Readonly<{ locale: Locale }>) {
  const t = getDictionary(locale).notFound;
  return (
    <ErrorPage
      className="lib-missing"
      code="404"
      title={t.title}
      text={t.body}
      actions={
        <Button asChild variant="primary" size="lg" className="mt-4">
          <a href={localizedPath(locale, "/")}>{t.back}</a>
        </Button>
      }
    />
  );
}
