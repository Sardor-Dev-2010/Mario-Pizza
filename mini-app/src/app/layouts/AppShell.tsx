/**Responsive navigation shell: sidebar, tablet rail, mobile bottom bar.*/

import { ChevronDown, LogOut } from "lucide-react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { itemsForRole, mobileTabPaths, navigation } from "@/app/navigation";
import { Button } from "@/components/ui/button";
import { asRows } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";
import { toast } from "@/stores/ui";
import { cn } from "@/utils/cn";
import { formatDate, initials } from "@/utils/format";

export function AppShell({
  children,
  panel,
}: {
  children: React.ReactNode;
  panel?: "owner" | "manager" | "employee";
}) {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const activeBranch = useBranchStore((s) => s.activeBranchId);
  const setBranch = useBranchStore((s) => s.setBranch);
  const navigate = useNavigate();
  const location = useLocation();

  const { data: branches } = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
    enabled: Boolean(user),
  });
  const branchList = asRows(branches);
  const items = itemsForRole(user?.role ?? "EMPLOYEE");

  return (
    <div className="flex min-h-dvh flex-col bg-background md:flex-row">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-btn focus:bg-indigo focus:px-4 focus:py-2 focus:text-white"
      >
        Asosiy mazmunga o‘tish
      </a>

      <aside className="hidden w-[248px] shrink-0 border-r border-fog bg-ice md:flex md:min-h-dvh md:w-[72px] md:flex-col lg:w-[248px]">
        <div className="px-5 py-5">
          <span className="wordmark hidden lg:inline">MARIO PIZZA</span>
          <span className="wordmark lg:hidden" aria-label="Mario Pizza">
            MP
          </span>
          <p className="mt-1 hidden text-caption text-ink-600 lg:block">
            WorkTime{panel ? ` · ${panel}` : ""}
          </p>
        </div>
        <nav aria-label="Asosiy menyu" className="flex-1 space-y-1 px-3">
          {items.map((item) => (
            <NavItemLink key={item.path} item={item} />
          ))}
        </nav>
        <div className="border-t border-fog p-3">
          <div className="flex items-center gap-2 px-2 py-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-powder font-bold text-ink">
              {initials(user?.full_name ?? "")}
            </span>
            <div className="min-w-0 flex-1">
              <p className="hidden truncate text-label text-ink lg:block">{user?.full_name}</p>
              <p className="hidden truncate text-caption text-ink-600 lg:block">
                {user?.email ?? user?.username}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Chiqish"
              onClick={() => void logout().then(() => navigate("/login"))}
            >
              <LogOut size={18} />
            </Button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-fog bg-white px-4 py-3 md:px-6">
          <div className="mx-auto flex max-w-page items-center justify-between gap-3">
            <div className="flex items-center gap-2 md:hidden">
              <span className="wordmark">MARIO PIZZA</span>
            </div>
            <BranchSelect branches={branchList} active={activeBranch} onChange={setBranch} />
            <span className="hidden text-label text-ink-600 sm:block">
              {formatDate(new Date().toISOString())}
            </span>
          </div>
        </header>

        <main
          id="main"
          className="mx-auto w-full max-w-page flex-1 px-4 pb-28 pt-5 md:px-6 md:pb-8"
        >
          {children}
        </main>

        <nav
          aria-label="Mobil menyu"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-fog bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          <div className="mx-auto grid max-w-page grid-cols-5">
            {mobileTabPaths.map((path) => {
              const item = navigation.find(
                (nav) => nav.path === path && nav.roles.includes(user?.role ?? "EMPLOYEE"),
              );
              if (!item) return <span key={path} />;
              const Icon = item.icon;
              const active =
                location.pathname === path || (path !== "/" && location.pathname.startsWith(path));
              return (
                <NavLink
                  key={path}
                  to={path}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-caption",
                    active ? "text-indigo" : "text-ink-600",
                  )}
                  aria-current={active ? "page" : undefined}
                  title={item.label}
                >
                  <Icon size={20} strokeWidth={1.75} />
                  <span className="max-w-full truncate text-center">
                    {item.mobileLabel ?? item.label}
                  </span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}

function NavItemLink({
  item,
  compact = false,
}: {
  item: (typeof navigation)[number];
  compact?: boolean;
}) {
  return (
    <NavLink
      to={item.path}
      end={item.end}
      className={({ isActive }) =>
        cn(
          "flex min-h-11 items-center gap-3 rounded-input px-3 text-label font-semibold transition-colors",
          isActive ? "bg-indigo text-white" : "text-ink-600 hover:bg-mist",
          compact && "whitespace-nowrap px-3",
        )
      }
    >
      <item.icon size={20} strokeWidth={1.75} />
      <span className="hidden lg:inline">{item.label}</span>
    </NavLink>
  );
}

function BranchSelect({
  branches,
  active,
  onChange,
}: {
  branches: { id: string; name: string }[];
  active: string | null;
  onChange: (id: string | null) => void;
}) {
  if (branches.length <= 1) {
    return (
      <div className="flex items-center gap-1 text-label font-semibold text-ink">
        <span className="h-2 w-2 rounded-pill bg-ok" />
        {branches[0]?.name ?? "Filial yo‘q"}
      </div>
    );
  }
  return (
    <label className="relative flex items-center gap-1">
      <span className="sr-only">Faol filial</span>
      <select
        value={active ?? ""}
        onChange={(event) => {
          onChange(event.target.value || null);
          toast.info("Faol filial o‘zgartirildi");
        }}
        className="min-h-11 appearance-none rounded-input border border-fog bg-white pl-3 pr-8 text-label font-semibold text-ink"
      >
        {branches.map((branch) => (
          <option key={branch.id} value={branch.id}>
            {branch.name}
          </option>
        ))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-2 text-ink-600" />
    </label>
  );
}
