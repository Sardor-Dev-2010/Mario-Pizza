/**Owner header: sticky context bar with branch scope, search and account actions.*/

import { Bell, LogOut, Search } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";

import { findNavLabel } from "@/app/navigation";
import { Tooltip } from "@/components/ui/tooltip";
import { asRows } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";
import { initials } from "@/utils/format";

import { BranchSelect } from "./BranchSelect";
import { MobileNavDrawer } from "./MobileNavDrawer";

const iconButton =
  "flex min-h-11 min-w-11 items-center justify-center rounded-btn text-ink-600 transition-colors duration-brand hover:bg-mist hover:text-ink";

export function OwnerHeader() {
  const location = useLocation();
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);
  const branchId = useBranchStore((s) => s.activeBranchId);
  const setBranch = useBranchStore((s) => s.setBranch);
  const branches = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
  });
  const [search, setSearch] = useState("");
  const currentLabel = findNavLabel("OWNER", location.pathname);

  return (
    <header className="sticky top-0 z-20 border-b border-fog bg-white px-4 py-2.5 md:px-6">
      <div className="mx-auto flex max-w-page items-center gap-2">
        <MobileNavDrawer role="OWNER" />
        <div className="min-w-0 flex-1">
          <nav aria-label="Breadcrumb" className="truncate text-caption text-ink-600">
            OWNER / {currentLabel}
          </nav>
          <p className="truncate text-label font-semibold text-ink">{currentLabel}</p>
        </div>
        <BranchSelect branches={asRows(branches.data)} active={branchId} onChange={setBranch} />
        <label className="relative hidden lg:block">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-3.5 text-ink-400"
            aria-hidden="true"
          />
          <input
            id="owner-global-search"
            name="search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && search.trim()) {
                navigate(`/owner/employees?search=${encodeURIComponent(search.trim())}`);
              }
            }}
            placeholder="Xodim qidirish"
            aria-label="Global qidiruv"
            className="min-h-11 w-52 rounded-input border border-fog bg-white pl-9 pr-3 text-base text-ink placeholder:text-ink-500 focus:border-indigo focus:outline-none focus:ring-4 focus:ring-cornflower"
          />
        </label>
        <Tooltip content="Bildirishnomalar">
          <button
            type="button"
            aria-label="Bildirishnomalar"
            onClick={() => navigate("/owner/notifications")}
            className={iconButton}
          >
            <Bell size={20} aria-hidden="true" />
          </button>
        </Tooltip>
        <Tooltip content="Profil va sozlamalar">
          <button
            type="button"
            onClick={() => navigate("/owner/settings")}
            className={`${iconButton} gap-2 px-2`}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-pill bg-powder text-label font-bold text-brand-700">
              {initials(user?.full_name ?? "")}
            </span>
            <span className="hidden text-label text-ink xl:inline">{user?.full_name}</span>
          </button>
        </Tooltip>
        <Tooltip content="Chiqish">
          <button
            type="button"
            aria-label="Chiqish"
            onClick={() => void logout()}
            className={iconButton}
          >
            <LogOut size={18} aria-hidden="true" />
          </button>
        </Tooltip>
      </div>
    </header>
  );
}
