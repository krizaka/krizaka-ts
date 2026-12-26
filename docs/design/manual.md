# Design — the user guide of a product, by task

Issue: krizaka-internal#8394 · decision: UI-011 (`krizaka-internal` docs/adr/krizaka-ui/ADR-011-product-help.md) · package:
[`packages/docs`](../../packages/docs#readme)

The first version (krizaka-internal#3644) built a manual by screen from the code: routes, input fields, error codes. It was always
right and answered no question a person asks, and no product used it. A person who opens the help wants to finish a task.

## What a person writes, what the product gives

| Part                                               | Source                           | Why                                          |
| -------------------------------------------------- | -------------------------------- | -------------------------------------------- |
| The task, its result, its steps, its limits        | written, in `help/<page>.ts`     | nothing in the code says them                |
| The words on a button or in a hint                 | the product's dictionary, by key | a retyped label is wrong at its first change |
| The guide's own words (« Aide », the contact line) | the package                      | the same in every product                    |

Pages are typed files, not Markdown: a text without its French does not compile, and a page is reviewed with the code it describes.

## From a screen to its page

- A page lists its `screens`; `helpRoutes` turns that round, `{ [screen]: page }`. Only this map goes to the browser: no text, no label.
- `helpHref` matches the address segment by segment; a literal segment wins over a dynamic one.
- Two pages on one screen: neither is right for everyone, so the help entry opens the contents.
- The map does not know the screens that no page names. `/invoices/new` then reads as an address of `/invoices/[id]` and opens the
  wrong page. The browser cannot see it, the product's tests can: `helpProblems` names the screen, and the product says which page it
  belongs to.

## What is checked, and where

`helpProblems(help, appDir)` runs in the product's tests. It reads the folders of the app router, so no list of screens is kept by
hand. It throws when it does not find the app or the help folder: an empty answer always means that something was read.

Whether a text is clear or its steps are right is not checked: the review of the page does that.

## What it leaves out

- No page per screen, no API field, no error catalogue: an error message explains itself where it appears.
- No drawing: `DocsHubPage`, `DocsArticlePage` and `Markdown` of `@krizaka/ui` do it.
- No other field in a page until a product needs one.
