/**Active branch selector shared by the owner, manager and employee shells.*/

import { ChevronDown } from "lucide-react";

import { toast } from "@/stores/ui";

export function BranchSelect({
  branches,
  active,
  onChange,
}: {
  branches: { id: string; name: string }[];
  active: string | null;
  onChange: (id: string | null) => void;
}) {
  if (branches.length === 0) {
    return (
      <div className="flex items-center gap-1 text-label font-semibold text-ink-600">
        <span className="h-2 w-2 rounded-pill bg-ink-400" />
        Filial yo‘q
      </div>
    );
  }
  if (branches.length === 1) {
    return (
      <div className="flex items-center gap-1 text-label font-semibold text-ink">
        <span className="h-2 w-2 rounded-pill bg-ok" />
        {branches[0].name}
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
