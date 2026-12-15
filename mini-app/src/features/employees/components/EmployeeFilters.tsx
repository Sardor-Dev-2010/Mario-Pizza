/**Server-side filter controls for the employee directory.*/

import { Search } from "lucide-react";

import { Input, Label, Select } from "@/components/ui/input";
import type { EmployeeDirectoryParams } from "../types";

export function EmployeeFilters({
  params,
  onChange,
  branches,
}: {
  params: EmployeeDirectoryParams;
  onChange: (next: EmployeeDirectoryParams) => void;
  branches: { id: string; name: string }[];
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end">
      <div className="relative col-span-2 min-w-0 sm:min-w-56 sm:flex-1">
        <Label htmlFor="employee-search">Qidirish</Label>
        <Search size={16} className="absolute left-3 top-9 text-ink-600" />
        <Input
          id="employee-search"
          value={params.search ?? ""}
          onChange={(event) => onChange({ ...params, search: event.target.value, page: 1 })}
          placeholder="Ism, username yoki xodim ID"
          className="pl-9"
          aria-label="Xodim qidirish"
        />
      </div>
      <div className="min-w-0">
        <Label htmlFor="employee-branch">Filial</Label>
        <Select
          id="employee-branch"
          value={params.branch_id ?? ""}
          onChange={(event) =>
            onChange({ ...params, branch_id: event.target.value || undefined, page: 1 })
          }
          className="w-full sm:w-44"
        >
          <option value="">Barchasi</option>
          {branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="min-w-0">
        <Label htmlFor="employee-role">Rol</Label>
        <Select
          id="employee-role"
          value={params.role ?? ""}
          onChange={(event) =>
            onChange({ ...params, role: event.target.value || undefined, page: 1 })
          }
          className="w-full sm:w-40"
        >
          <option value="">Barchasi</option>
          <option value="EMPLOYEE">Xodim</option>
          <option value="MANAGER">Menejer</option>
          <option value="OWNER">Biznes egasi</option>
        </Select>
      </div>
      <div className="min-w-0">
        <Label htmlFor="employee-status">Ish holati</Label>
        <Select
          id="employee-status"
          value={params.employment_status ?? ""}
          onChange={(event) =>
            onChange({ ...params, employment_status: event.target.value || undefined, page: 1 })
          }
          className="w-full sm:w-44"
        >
          <option value="">Barchasi</option>
          <option value="ACTIVE">Faol</option>
          <option value="INACTIVE">Faol emas</option>
          <option value="SUSPENDED">To‘xtatilgan</option>
          <option value="TERMINATED">Ishdan chiqarilgan</option>
        </Select>
      </div>
      <div className="min-w-0">
        <Label htmlFor="employee-ordering">Tartib</Label>
        <Select
          id="employee-ordering"
          value={params.ordering ?? "full_name"}
          onChange={(event) => onChange({ ...params, ordering: event.target.value, page: 1 })}
          className="w-full sm:w-44"
        >
          <option value="full_name">Ism A dan Z ga</option>
          <option value="-full_name">Ism Z dan A ga</option>
          <option value="date_joined">Qo‘shilgan (eski)</option>
          <option value="-date_joined">Qo‘shilgan (yangi)</option>
        </Select>
      </div>
    </div>
  );
}
