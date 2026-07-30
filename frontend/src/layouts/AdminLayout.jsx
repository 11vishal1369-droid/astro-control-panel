import { Outlet, NavLink, useLocation } from "react-router-dom";
import { SECTIONS } from "@/lib/sections";
import { MoonStars, MagnifyingGlass, Bell, SignOut } from "@phosphor-icons/react";

const AdminLayout = () => {
  const location = useLocation();
  const active = SECTIONS.find((s) => location.pathname.startsWith(`/${s.slug}`));

  return (
    <div className="min-h-screen flex bg-background text-foreground" data-testid="admin-shell">
      {/* Sidebar */}
      <aside
        className="fixed inset-y-0 left-0 w-64 border-r border-border/70 bg-[hsl(240_6%_4%)] flex flex-col z-30"
        data-testid="sidebar"
      >
        <div className="h-16 px-5 flex items-center gap-3 border-b border-border/70">
          <div className="h-9 w-9 rounded-md bg-primary/15 border border-primary/40 flex items-center justify-center">
            <MoonStars size={20} weight="duotone" className="text-primary" />
          </div>
          <div className="leading-tight">
            <div className="text-[15px] font-semibold tracking-tight">Astro<span className="text-primary">Admin</span></div>
            <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Control Center</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
          <div className="px-3 pt-2 pb-3 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Manage
          </div>
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            return (
              <NavLink
                key={s.slug}
                to={`/${s.slug}`}
                data-testid={`sidebar-link-${s.slug}`}
                className={({ isActive }) =>
                  [
                    "group flex items-center gap-3 px-3 py-2.5 rounded-md text-sm relative",
                    "transition-colors duration-200 ease-out",
                    isActive
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
                  ].join(" ")
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={[
                        "absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-full",
                        isActive ? "bg-primary" : "bg-transparent",
                      ].join(" ")}
                    />
                    <Icon
                      size={18}
                      weight={isActive ? "fill" : "regular"}
                      className={isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground"}
                    />
                    <span className={isActive ? "font-medium" : ""}>{s.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-border/70">
          <div className="flex items-center gap-3 p-2 rounded-md hover:bg-secondary/60 transition-colors">
            <img
              alt="admin"
              className="h-9 w-9 rounded-full object-cover border border-border"
              src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?crop=entropy&cs=srgb&fm=jpg&q=85&w=200"
            />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">Aditya Rao</div>
              <div className="text-xs text-muted-foreground truncate">Super Admin</div>
            </div>
            <button
              data-testid="signout-btn"
              className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
              title="Sign out"
            >
              <SignOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="ml-64 flex-1 min-h-screen flex flex-col">
        {/* Top header */}
        <header
          className="sticky top-0 z-20 h-16 border-b border-border/70 backdrop-blur-xl bg-background/80 flex items-center px-6 gap-4"
          data-testid="top-header"
        >
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Admin</span>
            <span className="text-muted-foreground/60">/</span>
            <span className="font-medium">{active?.label ?? "Dashboard"}</span>
          </div>

          <div className="ml-auto flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 h-9 px-3 rounded-md border border-border bg-secondary/60 w-72">
              <MagnifyingGlass size={16} className="text-muted-foreground" />
              <input
                data-testid="global-search"
                placeholder="Search users, gurujis, orders…"
                className="bg-transparent outline-none text-sm flex-1 placeholder:text-muted-foreground"
              />
              <span className="text-[10px] px-1.5 py-0.5 rounded border border-border text-muted-foreground">⌘K</span>
            </div>

            <button
              data-testid="notifications-btn"
              className="relative h-9 w-9 rounded-md border border-border bg-secondary/60 hover:bg-secondary flex items-center justify-center transition-colors"
            >
              <Bell size={16} className="text-foreground" />
              <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-primary" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8">
          <Outlet />
        </main>

        <footer className="px-6 lg:px-8 py-4 text-xs text-muted-foreground border-t border-border/70">
          © {new Date().getFullYear()} AstroAdmin • Cosmic Admin Console v0.1
        </footer>
      </div>
    </div>
  );
};

export default AdminLayout;
