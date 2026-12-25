"use client";

import Link from "next/link";
import { DataTable, type DataTableColumn } from "@krizaka/ui/data-table";
import type { PackageRow, PackagesContent } from "@/lib/home";
import { Rows } from "./parts";

const NAME =
  "font-semibold text-fg no-underline hover:underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring";

/** The package's name, a link to its page. */
function Name({ row, className = "" }: Readonly<{ row: PackageRow; className?: string }>) {
  return (
    <Link href={row.href} className={`${NAME} ${className}`}>
      <code>{row.name}</code>
    </Link>
  );
}

/** The name in its cell of the table. */
const nameCell = (row: PackageRow) => <Name row={row} />;

/** The public packages as rows: the name, what it is, its version on npm. */
export default function PackageRows({ title, columns, rows }: Readonly<Omit<PackagesContent, "lead" | "note">>) {
  /* Gap L1: the `title` column of DataTable takes all the slack and squeezes a sentence beside it to three cut lines. Here the
     sentence is the wide column, and the name an untyped one with its own link. */
  const table: DataTableColumn<PackageRow>[] = [
    {
      id: "name",
      header: columns.name,
      value: (row) => row.name,
      card: "title",
      width: 344,
      cell: nameCell,
    },
    { id: "what", header: columns.what, value: (row) => row.what },
    { id: "version", header: columns.version, type: "number", align: "end", value: (row) => row.version },
  ];
  return (
    <Rows
      label={title}
      table={<DataTable rows={rows} columns={table} getRowId={(row) => row.name} caption={title} />}
      items={rows.map((row) => ({
        id: row.name,
        term: <Name row={row} className="inline-flex min-h-11 items-center" />,
        details: row.what,
        hint: row.hint,
      }))}
    />
  );
}
