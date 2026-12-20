"use client";

import { useLocale, useTranslations } from "next-intl";
import { UserButton, useUser } from "@clerk/nextjs";
import { CircleUser, ShieldCheck } from "lucide-react";
import { scopesOf } from "@/lib/admin-users";

/**
 * Clerk's avatar menu: the one way in to an account, wherever the layout puts
 * it.
 *
 * It lives in its own file because two places need exactly this menu and only
 * one of them is ever on screen — the header's bar from `md` up, the phone
 * dock below it. Two copies would have drifted the moment one of them gained
 * an item.
 *
 * "Profile" is in the menu rather than beside it. The dock used to spend a
 * fifth of its width on a /dashboard link, which on a signed-in phone sat
 * next to this avatar and did very nearly the same thing; folded in here it
 * costs nothing and is still one tap away.
 *
 * The admin item is tidiness only — /admin checks again on the server via
 * `getAdminUser`. The links are built as an array rather than with `&&`
 * because Clerk reads `UserButton.MenuItems`' children by type and warns on
 * anything else, `false` included.
 *
 * Clerk renders its links as plain navigations, outside next-intl's `Link`,
 * so the locale prefix is added here by hand.
 *
 * This reads ClerkProvider context, which the layout mounts only when keys
 * are present — so every caller has to keep it behind the same
 * `clerkConfigured` flag or it throws on a keyless deploy.
 */
export function AccountMenu({ avatarClassName = "h-8 w-8" }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const { user } = useUser();
  /* Any access at all, not just a full admin: a gate volunteer granted one
     screen needs the same door into /admin, which then shows them that screen
     and nothing else. */
  const isAdmin = scopesOf(user).length > 0;

  return (
    <UserButton appearance={{ elements: { avatarBox: avatarClassName } }}>
      <UserButton.MenuItems>
        {[
          <UserButton.Link
            key="profile"
            label={t("profile")}
            labelIcon={<CircleUser className="size-4" aria-hidden="true" />}
            href={`/${locale}/dashboard`}
          />,
          ...(isAdmin
            ? [
                <UserButton.Link
                  key="admin"
                  label={t("admin")}
                  labelIcon={<ShieldCheck className="size-4" aria-hidden="true" />}
                  href={`/${locale}/admin`}
                />,
              ]
            : []),
        ]}
      </UserButton.MenuItems>
    </UserButton>
  );
}
