/**Manager header: page breadcrumb, assigned branch, search, profile, logout.*/

import { Bell, LogOut, Search, UserRound } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { findNavLabel } from "@/app/navigation";

import { BranchSelect } from "./BranchSelect";
import { MobileNavDrawer } from "./MobileNavDrawer";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";
import { branchesApi } from "@/services/api/branches";
import { asRows } from "@/hooks";

export function ManagerHeader() {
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
  const branchList = asRows(branches.data);
  const [search, setSearch] = useState("");
  const currentLabel = findNavLabel("MANAGER", location.pathname);

  return (
    <header className="sticky top-0 z-20 border-b border-fog bg-white px-4 py-3 md:px-6">
      <div className="flex flex-nowrap items-center gap-2 sm:gap-3">
        <MobileNavDrawer role="MANAGER" />
        <div className="min-w-0 flex-1">
          {/* On narrow phones the breadcrumb wraps into 3 lines and pushes the
              branch label down; keep it single-line and let the branch name
              truncate instead. */}
          <nav
            aria-label="Breadcrumb"
            className="truncate whitespace-nowrap text-caption text-ink-600"
          >
            Menejer / {currentLabel}
          </nav>
          <div className="mt-1 min-w-0">
            <BranchSelect branches={branchList} active={branchId} onChange={setBranch} />
          </div>
        </div>
        <label className="relative hidden sm:block">
          <Search size={16} className="absolute left-3 top-3 text-ink-400" aria-hidden="true" />
          <input
            id="manager-global-search"
            name="search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && search.trim())
                navigate(`/manager/employees?search=${encodeURIComponent(search.trim())}`);
            }}
            placeholder="Xodim qidirish…"
            aria-label="Global qidiruv"
            className="min-h-11 w-56 rounded-input border border-input bg-white pl-9 pr-3 text-base text-ink placeholder:text-ink-500 focus:border-indigo focus:outline-none focus:ring-4 focus:ring-cornflower"
          />
        </label>
        <Link
          to="/manager/notifications"
          aria-label="Bildirishnomalar"
          className="flex min-h-11 min-w-11 items-center justify-center rounded-btn text-indigo hover:bg-mist"
        >
          <Bell size={20} aria-hidden="true" />
        </Link>
        <Link
          to="/manager/settings"
          aria-label={`${user?.full_name ?? "Profil"} — profil va sozlamalar`}
          className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-btn px-2 text-label text-ink-600 hover:bg-mist"
        >
          <UserRound size={18} aria-hidden="true" />{" "}
          <span className="hidden md:inline">{user?.full_name}</span>
        </Link>
        <button
          type="button"
          aria-label="Chiqish"
          onClick={() => void logout()}
          className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-btn px-2 text-label font-semibold text-absent hover:bg-absent-bg"
        >
          <LogOut size={18} aria-hidden="true" /> <span className="hidden md:inline">Chiqish</span>
        </button>
      </div>
    </header>
  );
}
