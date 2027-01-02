import { type Connect, ident, type Query, transaction } from "@krizaka/db";

import { JOINED, type OptInStore, type Total } from "./port";

/**
 * The people and the counts in `opt_in.members` and `opt_in.requests` (see `optInSchema`).
 * @param connect opens a connection of the product's pool
 */
export function dbOptInStore(connect: Connect, options: { schema?: string } = {}): OptInStore {
  const schema = ident(options.schema ?? "opt_in");
  const members = `${schema}.members`;
  const requests = `${schema}.requests`;

  async function size(query: Query, list: string): Promise<number> {
    const [row] = await query<{ size: string }>(`SELECT count(*) AS size FROM ${members} WHERE list = $1`, [list]);
    return Number(row?.size ?? 0);
  }

  return {
    countRequest: (list, source) =>
      transaction(connect, async (query) => {
        await query(
          `INSERT INTO ${requests} AS r (list, source, count) VALUES ($1, $2, 1)
           ON CONFLICT (list, source) DO UPDATE SET count = r.count + 1`,
          [list, source],
        );
      }),

    isFull: (list, max) => transaction(connect, async (query) => (await size(query, list)) >= max),

    join: (member, max) =>
      transaction(connect, async (query) => {
        const { list, email, locale, source, consentedAt } = member;
        // One join at a time per list: the count below stays true until this person is written.
        await query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`krizaka.opt_in:${schema}:${list}`]);
        const renewed = await query(
          `UPDATE ${members} SET locale = $3, source = $4, consented_at = $5 WHERE list = $1 AND email = $2 RETURNING 1`,
          [list, email, locale, source, consentedAt],
        );
        if (renewed.length > 0) return JOINED.renewed;
        if ((await size(query, list)) >= max) return JOINED.full;
        await query(`INSERT INTO ${members} (list, email, locale, source, consented_at) VALUES ($1, $2, $3, $4, $5)`, [
          list,
          email,
          locale,
          source,
          consentedAt,
        ]);
        return JOINED.added;
      }),

    leave: (list, email) =>
      transaction(connect, async (query) => {
        const gone = await query(`DELETE FROM ${members} WHERE list = $1 AND email = $2 RETURNING 1`, [list, email]);
        return gone.length > 0;
      }),

    totals: () =>
      transaction(connect, async (query) => {
        const rows = await query<{ list: string; source: string; requested: string; confirmed: string }>(
          `SELECT list, source, sum(requested) AS requested, sum(confirmed) AS confirmed
             FROM (SELECT list, source, count AS requested, 0 AS confirmed FROM ${requests}
                   UNION ALL
                   SELECT list, source, 0, count(*) FROM ${members} GROUP BY list, source) AS counted
            GROUP BY list, source ORDER BY list, source`,
        );
        return rows.map((row): Total => ({
          list: row.list,
          source: row.source,
          requested: Number(row.requested),
          confirmed: Number(row.confirmed),
        }));
      }),
  };
}
