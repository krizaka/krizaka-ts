import { CDN, org, ORG_SCHEMA_URL } from "./org";
import {
  ACTION_KINDS,
  AUDIENCE_MAX,
  MASCOT_BIRDS,
  PRODUCT_STATUS,
  PROOF_KINDS,
  STEP_STATES,
  STEPS_MAX,
} from "./org.types";

const localized = {
  type: "object",
  additionalProperties: false,
  required: ["fr", "en"],
  properties: { fr: { type: "string", minLength: 1 }, en: { type: "string", minLength: 1 } },
} as const;
const httpsUrl = { type: "string", format: "uri", pattern: "^https://" } as const;
const mark = {
  type: "object",
  additionalProperties: false,
  required: ["svg", "png64", "png256", "png512", "png1024"],
  properties: { svg: httpsUrl, png64: httpsUrl, png256: httpsUrl, png512: httpsUrl, png1024: httpsUrl },
} as const;
const slug = { type: "string", pattern: "^[a-z0-9]+(-[a-z0-9]+)*$" } as const;
const themed = {
  type: "object",
  additionalProperties: false,
  required: ["dark", "light"],
  properties: { dark: mark, light: mark },
} as const;
const date = { type: "string", pattern: String.raw`^\d{4}-\d{2}-\d{2}$` } as const;
const semver = { type: "string", pattern: String.raw`^\d+\.\d+\.\d+$` } as const;

const mascotWear = {
  type: "object",
  additionalProperties: false,
  required: ["bird", "tone"],
  properties: { bird: { enum: [...MASCOT_BIRDS] }, tone: { enum: ["own", "brand"] } },
} as const;
const familyGroup = { enum: ["krizaka", "products", "open-source", "github"] } as const;
const nullableUrl = { anyOf: [httpsUrl, { type: "null" }] } as const;

const footerSite = {
  type: "object",
  additionalProperties: false,
  required: ["families", "social", "source", "license", "legal", "version"],
  properties: {
    families: { type: "array", uniqueItems: true, items: familyGroup },
    social: { type: "array", uniqueItems: true, items: { enum: org.links.social.map((s) => s.id) } },
    source: { anyOf: [httpsUrl, { type: "null" }] },
    license: { type: "boolean" },
    legal: { type: "array", uniqueItems: true, items: { enum: ["privacy", "terms"] } },
    version: { type: "boolean" },
  },
} as const;

/** The home of a member (krizaka-internal#4214): both languages everywhere, the rules of the design § 4. */
const home = {
  type: "object",
  additionalProperties: false,
  required: ["audience", "action"],
  properties: {
    audience: {
      type: "object",
      additionalProperties: false,
      required: ["fr", "en"],
      properties: {
        fr: { type: "string", minLength: 1, maxLength: AUDIENCE_MAX },
        en: { type: "string", minLength: 1, maxLength: AUDIENCE_MAX },
      },
    },
    steps: {
      type: "array",
      maxItems: STEPS_MAX,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["text", "state"],
        properties: { text: localized, state: { enum: [...STEP_STATES] } },
      },
    },
    proofs: {
      type: "array",
      uniqueItems: true,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["kind", "ref"],
        properties: { kind: { enum: [...PROOF_KINDS] }, ref: { type: "string", minLength: 1 } },
      },
    },
    action: {
      type: "object",
      additionalProperties: false,
      required: ["kind"],
      properties: {
        kind: { enum: [...ACTION_KINDS] },
        href: { type: "string", minLength: 1 },
        install: { type: "string", minLength: 1 },
      },
      if: { properties: { kind: { const: "install" } }, required: ["kind"] },
      then: { required: ["install"] },
    },
  },
} as const;

const defaultItems = {
  type: "array",
  minItems: 1,
  uniqueItems: true,
  items: {
    type: "object",
    additionalProperties: false,
    required: ["id", "alt", "urls"],
    properties: {
      id: slug,
      alt: localized,
      disabled: { const: true },
      urls: {
        type: "object",
        additionalProperties: false,
        required: ["webp"],
        properties: {
          svg: httpsUrl,
          webp: {
            type: "object",
            minProperties: 1,
            propertyNames: { pattern: String.raw`^\d+$` },
            additionalProperties: httpsUrl,
          },
        },
      },
    },
  },
} as const;

/** The JSON Schema of `org/v1/org.json`. Nothing outside it is allowed (`additionalProperties: false` everywhere): a new fact is a new line here first. */
export const orgSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: ORG_SCHEMA_URL,
  title: "Krizaka organisation — public facts",
  type: "object",
  additionalProperties: false,
  required: [
    "$schema",
    "schemaVersion",
    "version",
    "updatedAt",
    "company",
    "brand",
    "mascot",
    "people",
    "defaults",
    "products",
    "sites",
    "family",
    "members",
    "contact",
    "links",
    "footer",
  ],
  properties: {
    $schema: { type: "string" },
    schemaVersion: { enum: [1, 2] },
    mascot: { enum: [...MASCOT_BIRDS] },
    version: semver,
    updatedAt: date,
    company: {
      type: "object",
      additionalProperties: false,
      required: ["legalName", "tradeName", "neq", "city", "region", "country", "license", "madeIn"],
      properties: {
        legalName: { type: "string", minLength: 1 },
        tradeName: { type: "string", minLength: 1 },
        neq: { type: "string", pattern: String.raw`^\d{10}$` },
        city: { type: "string", minLength: 1 },
        region: { type: "string", minLength: 1 },
        country: { type: "string", pattern: "^[A-Z]{2}$" },
        license: { type: "string", minLength: 1 },
        madeIn: localized,
      },
    },
    brand: {
      type: "object",
      additionalProperties: false,
      required: ["name", "logo", "mark", "favicon", "appleTouchIcon", "socialPreview", "manifest"],
      properties: {
        name: { type: "string", minLength: 1 },
        logo: themed,
        mark: themed,
        favicon: httpsUrl,
        appleTouchIcon: httpsUrl,
        socialPreview: httpsUrl,
        manifest: httpsUrl,
      },
    },
    people: {
      type: "object",
      additionalProperties: false,
      required: ["defaults", "banners"],
      properties: {
        defaults: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["id", "kind", "svg", "webp256", "webp512", "alt"],
            properties: {
              id: slug,
              kind: { enum: ["person", "plain"] },
              svg: httpsUrl,
              webp256: httpsUrl,
              webp512: httpsUrl,
              alt: localized,
            },
          },
        },
        banners: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["id", "url", "alt"],
            properties: { id: slug, url: httpsUrl, alt: localized },
          },
        },
      },
    },
    defaults: {
      type: "object",
      additionalProperties: false,
      required: ["version", "base", "rule", "kinds"],
      properties: {
        version: { type: "string", pattern: String.raw`^v\d+$` },
        base: httpsUrl,
        rule: {
          type: "object",
          additionalProperties: false,
          required: ["pick", "description"],
          properties: { pick: { const: "fnv1a32-modulo" }, description: { type: "string", minLength: 1 } },
        },
        kinds: {
          type: "object",
          additionalProperties: false,
          required: ["person", "folder", "organisation", "shop", "banner"],
          properties: Object.fromEntries(
            ["person", "folder", "organisation", "shop", "banner"].map((kind) => [kind, defaultItems]),
          ),
        },
      },
    },
    products: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "name", "status", "url", "repo", "mascot"],
        properties: {
          id: slug,
          name: { type: "string", minLength: 1 },
          status: { enum: [...PRODUCT_STATUS] },
          url: httpsUrl,
          repo: httpsUrl,
          mascot: { enum: [...MASCOT_BIRDS] },
        },
      },
    },
    sites: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "name", "url", "kind", "mascot", "description"],
        properties: {
          id: slug,
          name: { type: "string", minLength: 1 },
          url: httpsUrl,
          kind: { enum: ["company", "product", "docs", "lab"] },
          mascot: mascotWear,
          description: localized,
          aliases: { type: "array", items: slug, uniqueItems: true },
        },
      },
    },
    family: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "name", "short", "group", "status", "url", "repo"],
        properties: {
          id: slug,
          name: { type: "string", minLength: 1 },
          short: { type: "string", minLength: 1 },
          group: familyGroup,
          status: { enum: ["released", "development"] },
          releasedAt: { type: "string", pattern: String.raw`^\d{4}-\d{2}-\d{2}$` },
          url: httpsUrl,
          repo: nullableUrl,
        },
      },
    },
    members: {
      type: "array",
      minItems: 1,
      uniqueItems: true,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "name", "short", "kind", "group", "order", "status", "visibility", "urls", "mark", "words"],
        properties: {
          id: slug,
          name: { type: "string", minLength: 1 },
          short: { type: "string", minLength: 1 },
          kind: { enum: ["company", "blog", "product", "method", "library", "lab", "github"] },
          group: familyGroup,
          order: { type: "integer", minimum: 1 },
          status: { enum: [...PRODUCT_STATUS, "released", "retired"] },
          releasedAt: date,
          visibility: { const: "public" },
          urls: {
            type: "object",
            additionalProperties: false,
            required: ["site", "siteLive", "repo"],
            properties: {
              site: nullableUrl,
              siteLive: { type: "boolean" },
              repo: nullableUrl,
              dev: httpsUrl,
              app: httpsUrl,
              shop: httpsUrl,
            },
          },
          siteName: { type: "string", minLength: 1 },
          aliases: { type: "array", items: slug, uniqueItems: true },
          mascot: mascotWear,
          mark: {
            type: "object",
            additionalProperties: false,
            required: ["light", "dark"],
            properties: { light: { type: "string", minLength: 1 }, dark: { type: "string", minLength: 1 } },
          },
          words: {
            type: "object",
            additionalProperties: false,
            required: ["line"],
            properties: { line: localized },
          },
          home,
        },
        // A product, or the method, that carries a home says how it works.
        if: { properties: { kind: { enum: ["product", "method"] } }, required: ["kind", "home"] },
        then: { properties: { home: { required: ["steps"] } } },
      },
    },
    contact: {
      type: "object",
      additionalProperties: false,
      required: ["page", "email"],
      properties: {
        page: {
          type: "object",
          additionalProperties: false,
          required: ["fr", "en"],
          properties: { fr: httpsUrl, en: httpsUrl },
        },
        email: { type: ["string", "null"], format: "email" },
      },
    },
    links: {
      type: "object",
      additionalProperties: false,
      required: ["social"],
      properties: {
        social: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["id", "label", "url"],
            properties: {
              id: { type: "string", pattern: "^[a-z][a-z0-9-]*$" },
              label: { type: "string", minLength: 1 },
              url: httpsUrl,
            },
          },
        },
      },
    },
    footer: {
      type: "object",
      additionalProperties: false,
      required: ["line", "legal", "sites"],
      properties: {
        line: localized,
        sites: { type: "object", additionalProperties: footerSite, propertyNames: slug, minProperties: 1 },
        legal: {
          type: "array",
          minItems: 1,
          items: {
            type: "object",
            additionalProperties: false,
            required: ["id", "label", "url"],
            properties: {
              id: { enum: ["privacy", "terms"] },
              label: localized,
              url: {
                type: "object",
                additionalProperties: false,
                required: ["fr", "en"],
                properties: { fr: httpsUrl, en: httpsUrl },
              },
            },
          },
        },
      },
    },
  },
} as const;

/** The JSON Schema of `apps/<product>.json`. */
export const appSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: `${CDN}/org/v1/app.schema.json`,
  title: "Krizaka mobile app — public runtime config",
  type: "object",
  additionalProperties: false,
  required: ["$schema", "schemaVersion", "app", "apiBaseUrl", "features", "minAppVersion", "updatedAt"],
  properties: {
    $schema: { type: "string" },
    schemaVersion: { const: 1 },
    app: slug,
    apiBaseUrl: {
      type: "object",
      additionalProperties: false,
      required: ["dev", "production"],
      properties: { dev: { anyOf: [httpsUrl, { type: "null" }] }, production: { anyOf: [httpsUrl, { type: "null" }] } },
    },
    features: { type: "object", additionalProperties: { type: "boolean" } },
    minAppVersion: semver,
    updatedAt: date,
  },
} as const;
