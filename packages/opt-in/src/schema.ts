import { defineModule } from "@krizaka/db";

/**
 * The tables of « opt_in », created in the product's own database. `members` holds a person only after the confirmation link was
 * opened, with the proof of consent; leaving deletes the row. `departures` holds a
 * keyed hash of who left, until the links made before are expired. `requests` holds counts, never an address.
 */
export const optInSchema = defineModule({
  module: "opt_in",
  migrations: [
    {
      version: 1,
      name: "opt_in_members",
      sql: (c) => `
CREATE TABLE ${c.schema}.members (
  list         text        NOT NULL CHECK (char_length(list) BETWEEN 1 AND 60),
  email        text        NOT NULL CHECK (email = lower(email) AND char_length(email) <= 254),
  locale       text        NOT NULL CHECK (locale IN ('en', 'fr')),
  source       text        NOT NULL CHECK (char_length(source) BETWEEN 1 AND 60),
  consented_at timestamptz NOT NULL,
  PRIMARY KEY (list, email)
);
CREATE TABLE ${c.schema}.departures (
  list      text        NOT NULL CHECK (char_length(list) BETWEEN 1 AND 60),
  mark      text        NOT NULL CHECK (mark ~ '^[0-9a-f]{64}$'),
  left_at   timestamptz NOT NULL,
  forget_at timestamptz NOT NULL,
  PRIMARY KEY (list, mark)
);
CREATE INDEX departures_forget_at ON ${c.schema}.departures (forget_at);
CREATE TABLE ${c.schema}.requests (
  list   text   NOT NULL CHECK (char_length(list) BETWEEN 1 AND 60),
  source text   NOT NULL CHECK (char_length(source) BETWEEN 1 AND 60),
  count  bigint NOT NULL CHECK (count >= 1),
  PRIMARY KEY (list, source)
);`,
    },
  ],
});
