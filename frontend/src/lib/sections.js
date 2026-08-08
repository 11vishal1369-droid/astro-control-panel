import {
  SquaresFour,
  UsersThree,
  Sparkle,
  CalendarBlank,
  ShoppingBagOpen,
  ClipboardText,
  CurrencyInr,
  Megaphone,
  LifebuoyIcon,
  GearSix,
} from "@phosphor-icons/react";

// `labelKey` maps into the i18n dictionary so the sidebar auto-translates
// with the language selected in Settings.
export const SECTIONS = [
  { slug: "dashboard",     labelKey: "nav.dashboard",     label: "Dashboard",              icon: SquaresFour },
  { slug: "users",         labelKey: "nav.users",         label: "Users",                  icon: UsersThree },
  { slug: "gurujis",       labelKey: "nav.gurujis",       label: "Gurujis",                icon: Sparkle },
  { slug: "schedule",      labelKey: "nav.schedule",      label: "Schedule",               icon: CalendarBlank },
  { slug: "shop",          labelKey: "nav.shop",          label: "Shop",                   icon: ShoppingBagOpen },
  { slug: "consultations", labelKey: "nav.consultations", label: "Consultation Reports",   icon: ClipboardText },
  { slug: "payments",      labelKey: "nav.payments",      label: "Payments & Payouts",     icon: CurrencyInr },
  { slug: "content",       labelKey: "nav.content",       label: "Content & Notifications",icon: Megaphone },
  { slug: "support",       labelKey: "nav.support",       label: "Support & Help",         icon: LifebuoyIcon },
  { slug: "settings",      labelKey: "nav.settings",      label: "Settings",               icon: GearSix },
];
