/**
 * @krizaka/docs — the user guide of a Krizaka product, one page per task, in French and in English (krizaka-internal#8394).
 *
 * This entry is for the server and the pages themselves. A browser file imports `@krizaka/docs/link` alone, and a test
 * `@krizaka/docs/check`.
 */
export {
  defineHelp,
  type Help,
  HELP_LOCALES,
  HELP_WORDS,
  type HelpDocument,
  type HelpLocale,
  helpRoutes,
  type HelpTask,
  type HelpText,
  type LabelOf,
  task,
} from "./help";
