import {
  SquaresFour,
  UsersThree,
  Sparkle,
  CalendarBlank,
  ShoppingBagOpen,
  ClipboardText,
  CurrencyInr,
  Translate,
  LifebuoyIcon,
  GearSix,
} from "@phosphor-icons/react";

export const SECTIONS = [
  { slug: "dashboard",     label: "Dashboard",                    icon: SquaresFour },
  { slug: "users",         label: "Users",                        icon: UsersThree },
  { slug: "gurujis",       label: "Gurujis",                      icon: Sparkle },
  { slug: "schedule",      label: "Schedule",                     icon: CalendarBlank },
  { slug: "ecommerce",     label: "E-commerce",                   icon: ShoppingBagOpen },
  { slug: "consultations", label: "Consultation Reports",         icon: ClipboardText },
  { slug: "payments",      label: "Payments & Payouts",           icon: CurrencyInr },
  { slug: "content",       label: "Content & Language",           icon: Translate },
  { slug: "support",       label: "Support & Notifications",      icon: LifebuoyIcon },
  { slug: "settings",      label: "System Settings",              icon: GearSix },
];
