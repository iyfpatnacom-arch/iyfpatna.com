"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { KeyRound, Pencil, ShieldCheck, Trash2, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { SelectorChips } from "@/components/ui/selector-chips";
import { Panel } from "@/components/site/Panel";
import { revokeAccess, saveAccess } from "@/app/[locale]/admin/access/actions";

/**
 * Giving someone part of the admin area.
 *
 * The screen is built around one idea: access is a list of screens, not a
 * rank. So the control is the same set of chips everywhere — in the form that
 * adds somebody and in the row that edits them — and "full access" is a switch
 * that replaces them rather than a chip among them, because it is the one
 * grant that keeps growing on its own as screens are added.
 *
 * Granting is by email address, not by picking from a list of members: the
 * master admin knows the volunteer's address, not their Clerk id, and a
 * picker over every account on the site is a privacy problem in exchange for
 * nothing. The address must already have signed in once — Clerk has no user to
 * attach metadata to otherwise, and inviting them is a different job from
 * granting access, so the form says so instead of pretending.
 */
export function AccessManager({ accounts, scopes, truncated, failed }) {
  const t = useTranslations("admin");
  const [rows, setRows] = useState(accounts);
  const [isPending, startTransition] = useTransition();

  /* The add form. */
  const [email, setEmail] = useState("");
  const [newScopes, setNewScopes] = useState([]);
  const [newFull, setNewFull] = useState(false);
  const [error, setError] = useState(null);

  /* The row being edited, if any — one at a time, so a half-finished change
     cannot be left open on a row that has scrolled off screen. */
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState({ scopes: [], full: false });

  const chipOptions = scopes.map(({ key, label, hint }) => ({ id: key, label, hint }));

  function upsert(row) {
    setRows((prev) => {
      const without = prev.filter((item) => item.id !== row.id);
      /* A row with nothing granted has just been revoked and leaves the list. */
      if (!row.full && row.scopes.length === 0) return without;
      return [row, ...without];
    });
  }

  function handleGrant(event) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const result = await saveAccess({ email, full: newFull, scopes: newScopes });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        upsert(result.row);
        setEmail("");
        setNewScopes([]);
        setNewFull(false);
        toast.success(t("access_granted", { name: result.row.name }));
      } catch {
        toast.error(t("save_failed"));
      }
    });
  }

  function startEdit(row) {
    setEditing(row.id);
    setDraft({ scopes: row.scopes, full: row.full });
  }

  function handleSave(row) {
    startTransition(async () => {
      try {
        const result = await saveAccess({
          userId: row.id,
          full: draft.full,
          scopes: draft.scopes,
        });
        if (!result.ok) {
          toast.error(t(result.error));
          return;
        }
        upsert(result.row);
        setEditing(null);
        toast.success(t("access_updated", { name: result.row.name }));
      } catch {
        toast.error(t("save_failed"));
      }
    });
  }

  function handleRevoke(row) {
    if (!window.confirm(t("access_revoke_confirm", { name: row.name }))) return;
    startTransition(async () => {
      try {
        const result = await revokeAccess(row.id);
        if (!result.ok) {
          toast.error(t(result.error));
          return;
        }
        upsert(result.row);
        setEditing(null);
        toast.success(t("access_revoked", { name: row.name }));
      } catch {
        toast.error(t("save_failed"));
      }
    });
  }

  return (
    <>
      <Panel className="mt-8 p-6 md:p-8">
        <form onSubmit={handleGrant} className="flex flex-col gap-5">
          <div>
            <p className="flex items-center gap-2 font-semibold text-foreground">
              <UserPlus className="size-4 text-muted-foreground" aria-hidden="true" />
              {t("access_new")}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{t("access_new_hint")}</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="access-email" className="text-muted-foreground">
              {t("access_email")}
            </Label>
            <Input
              id="access-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder="volunteer@gmail.com"
              className="h-11"
              required
            />
          </div>

          <AccessPicker
            idPrefix="new"
            options={chipOptions}
            scopes={newScopes}
            full={newFull}
            onToggleScope={(key) =>
              setNewScopes((prev) =>
                prev.includes(key) ? prev.filter((s) => s !== key) : [...prev, key]
              )
            }
            onFull={setNewFull}
            t={t}
          />

          {error && (
            <p className="text-sm font-medium text-destructive" role="alert">
              {t(error)}
            </p>
          )}

          <div>
            <Button type="submit" size="lg" className="h-11 px-5" disabled={isPending}>
              {t("access_grant")}
            </Button>
          </div>
        </form>
      </Panel>

      <h2 className="mt-10 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {t("access_current", { count: rows.length })}
      </h2>

      {failed && (
        <Panel className="mt-4 border-destructive/30 p-5 text-sm text-muted-foreground">
          {t("access_list_failed")}
        </Panel>
      )}

      {!failed && rows.length === 0 && (
        <Panel className="mt-4 p-6 text-sm text-muted-foreground">{t("access_none")}</Panel>
      )}

      <div className="mt-4 flex flex-col gap-3">
        {rows.map((row) => (
          <Panel key={row.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-foreground">{row.name}</p>
                {row.email && (
                  <p className="truncate text-sm text-muted-foreground">{row.email}</p>
                )}
              </div>

              {row.locked ? (
                <Badge variant="outline" className="gap-1">
                  <ShieldCheck aria-hidden="true" />
                  {row.master ? t("access_badge_master") : t("access_badge_in_code")}
                </Badge>
              ) : editing === row.id ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditing(null)}
                  disabled={isPending}
                >
                  <X aria-hidden="true" />
                  {t("access_cancel")}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => startEdit(row)}
                  disabled={isPending}
                >
                  <Pencil aria-hidden="true" />
                  {t("access_edit")}
                </Button>
              )}
            </div>

            {editing === row.id ? (
              <div className="mt-4 flex flex-col gap-5">
                <AccessPicker
                  idPrefix={row.id}
                  options={chipOptions}
                  scopes={draft.scopes}
                  full={draft.full}
                  onToggleScope={(key) =>
                    setDraft((prev) => ({
                      ...prev,
                      scopes: prev.scopes.includes(key)
                        ? prev.scopes.filter((s) => s !== key)
                        : [...prev.scopes, key],
                    }))
                  }
                  onFull={(full) => setDraft((prev) => ({ ...prev, full }))}
                  t={t}
                />
                <div className="flex flex-wrap gap-3">
                  <Button
                    type="button"
                    size="lg"
                    className="h-11 px-5"
                    onClick={() => handleSave(row)}
                    disabled={isPending}
                  >
                    {t("save")}
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="lg"
                    className="h-11 px-5"
                    onClick={() => handleRevoke(row)}
                    disabled={isPending}
                  >
                    <Trash2 aria-hidden="true" />
                    {t("access_revoke")}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {row.full ? (
                  <Badge className="gap-1">
                    <KeyRound aria-hidden="true" />
                    {t("access_badge_full")}
                  </Badge>
                ) : (
                  row.scopes.map((key) => (
                    <Badge key={key} variant="secondary">
                      {scopes.find((scope) => scope.key === key)?.label || key}
                    </Badge>
                  ))
                )}
              </div>
            )}
          </Panel>
        ))}
      </div>

      {truncated && (
        <p className="mt-6 text-xs text-muted-foreground">{t("access_truncated")}</p>
      )}
    </>
  );
}

/**
 * "Everything" or a list of screens — the same control in the add form and in
 * a row, because they set the same thing and two near-identical pickers would
 * have drifted the first time a scope was added.
 *
 * The chips stay on screen while "full access" is on, greyed rather than
 * removed: the switch is a shortcut for a selection, and hiding what it
 * selected makes it look like a different kind of thing.
 */
function AccessPicker({ idPrefix, options, scopes, full, onToggleScope, onFull, t }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-muted/30 p-4">
        <div className="min-w-0">
          <Label htmlFor={`${idPrefix}-full`} className="font-semibold text-foreground">
            {t("access_full")}
          </Label>
          <p className="mt-0.5 text-sm text-muted-foreground">{t("access_full_hint")}</p>
        </div>
        <Switch id={`${idPrefix}-full`} checked={full} onCheckedChange={onFull} />
      </div>

      <fieldset disabled={full} className={full ? "opacity-45" : undefined}>
        <legend className="mb-2 text-sm font-medium text-muted-foreground">
          {t("access_scopes")}
        </legend>
        <SelectorChips options={options} value={full ? [] : scopes} onToggle={onToggleScope} />
      </fieldset>
    </div>
  );
}
