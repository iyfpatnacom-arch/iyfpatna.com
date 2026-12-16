"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { toggleFlag } from "@/app/[locale]/admin/flags/actions";

export function FlagsTable({ flags }) {
  const t = useTranslations("admin");
  const [items, setItems] = useState(flags);
  const [isPending, startTransition] = useTransition();

  function handleToggle(key, enabled) {
    setItems((prev) =>
      prev.map((f) => (f.key === key ? { ...f, enabled } : f))
    );
    startTransition(async () => {
      try {
        await toggleFlag(key, enabled);
      } catch {
        toast.error("Failed to update flag");
        setItems((prev) =>
          prev.map((f) => (f.key === key ? { ...f, enabled: !enabled } : f))
        );
      }
    });
  }

  return (
    <div className="mt-8 overflow-x-auto rounded-xl border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="text-muted-foreground">{t("flag_key")}</TableHead>
            <TableHead className="text-muted-foreground">{t("flag_scope")}</TableHead>
            <TableHead className="text-muted-foreground">{t("flag_status")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((flag) => (
            <TableRow key={flag.key} className="align-top">
              <TableCell className="text-xs text-foreground">
                <span className="font-mono">{flag.key}</span>
                {flag.temporary && (
                  <Badge variant="secondary" className="ml-2 text-[10px]">
                    temporary
                  </Badge>
                )}
                {/* Declared in the code but not yet in this database. The
                    switch still works — the first flip writes the row. */}
                {flag.pending && (
                  <Badge variant="outline" className="ml-2 text-[10px]">
                    not seeded
                  </Badge>
                )}
                {/* The note from the flag catalog. A column of bare keys asks
                    whoever is on the page to already know what
                    `donations.nitya_test_tier` does, and the one person most
                    likely to be looking at this screen is the one who does
                    not. */}
                {flag.meta?.note && (
                  <p className="mt-1 max-w-md font-sans text-xs leading-relaxed whitespace-normal text-muted-foreground">
                    {flag.meta.note}
                  </p>
                )}
              </TableCell>
              <TableCell className="text-muted-foreground">{flag.scope}</TableCell>
              <TableCell>
                <Switch
                  checked={flag.enabled}
                  disabled={isPending}
                  onCheckedChange={(v) => handleToggle(flag.key, v)}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
