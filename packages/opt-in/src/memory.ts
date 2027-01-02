import { type Departure, JOINED, type Member, type OptInStore, type Total } from "./port";

const keyOf = (list: string, name: string) => JSON.stringify([list, name]);

/** A list kept in this process, for tests and demos: it forgets everyone at a restart. */
export function memoryOptInStore(): OptInStore {
  const members = new Map<string, Member>();
  const departures = new Map<string, Departure>();
  const requests = new Map<string, { list: string; source: string; count: number }>();
  const size = (list: string) => [...members.values()].filter((member) => member.list === list).length;

  return {
    countRequest(list, source) {
      const key = keyOf(list, source);
      requests.set(key, { list, source, count: (requests.get(key)?.count ?? 0) + 1 });
      return Promise.resolve();
    },
    isFull: (list, max) => Promise.resolve(size(list) >= max),
    join(member, { max, askedAt, marks }) {
      const left = marks.map((mark) => departures.get(keyOf(member.list, mark)));
      if (left.some((departure) => departure && departure.leftAt >= askedAt)) return Promise.resolve(JOINED.outdated);
      const key = keyOf(member.list, member.email);
      const known = members.get(key);
      if (!known && size(member.list) >= max) return Promise.resolve(JOINED.full);
      members.set(key, known ? { ...known, locale: member.locale } : { ...member });
      return Promise.resolve(known ? JOINED.renewed : JOINED.added);
    },
    leave(departure) {
      const { list, email, mark, leftAt } = departure;
      for (const [key, old] of departures) if (old.list === list && old.forgetAt < leftAt) departures.delete(key);
      departures.set(keyOf(list, mark), { ...departure });
      return Promise.resolve(members.delete(keyOf(list, email)));
    },
    totals() {
      const totals = new Map<string, Total>();
      const at = (list: string, source: string) => {
        const key = keyOf(list, source);
        const total = totals.get(key) ?? { list, source, requested: 0, confirmed: 0 };
        totals.set(key, total);
        return total;
      };
      for (const { list, source, count } of requests.values()) at(list, source).requested = count;
      for (const { list, source } of members.values()) at(list, source).confirmed += 1;
      return Promise.resolve([...totals.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, total]) => total));
    },
  };
}
