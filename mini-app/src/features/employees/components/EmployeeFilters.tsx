/**Server-side filter controls for the employee directory.*/

import { Search } from "lucide-react";

import { Field } from "@/components/ui/field";
import { Input, Label, Select } from "@/components/ui/input";
import type { EmployeeDirectoryParams } from "../types";

export function EmployeeFilters({
  params,
  onChange,
  branches,
  fixedRole,
}: {
  params: EmployeeDirectoryParams;
  onChange: (next: EmployeeDirectoryParams) => void;
  branches: { id: string; name: string }[];
  /**The page is dedicated to one role: hide the role filter that could show
   * managers in the employee directory (and the reverse). */
  fixedRole?: "EMPLOYEE" | "MANAGER";
}) {
  return (
    <div className="space-y-3">
      <div>
        <Label htmlFor="employee-search">Qidirish</Label>
        <div className="relative">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500"
          />
          <Input
            id="employee-search"
            value={params.search ?? ""}
            onChange={(event) => onChange({ ...params, search: event.target.value, page: 1 })}
            placeholder="Ism, username yoki xodim ID…"
            className="pl-9"
            aria-label="Xodim qidirish"
          />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Field label="Filial" htmlFor="employee-branch">
          <Select
            value={params.branch_id ?? ""}
            onChange={(event) =>
              onChange({ ...params, branch_id: event.target.value || undefined, page: 1 })
            }
          >
            <option value="">Barchasi</option>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </Select>
        </Field>
        {!fixedRole && (
          <Field label="Rol" htmlFor="employee-role">
            <Select
              value={params.role ?? ""}
              onChange={(event) =>
                onChange({ ...params, role: event.target.value || undefined, page: 1 })
              }
            >
              <option value="">Barchasi</option>
              <option value="EMPLOYEE">Xodim</option>
              <option value="MANAGER">Menejer</option>
              <option value="OWNER">Biznes egasi</option>
            </Select>
          </Field>
        )}
        <Field label="Ish holati" htmlFor="employee-status">
          <Select
            value={params.is_active === true ? "account-active" : (params.employment_status ?? "")}
            onChange={(event) => {
              const value = event.target.value;
              onChange({
                ...params,
                is_active: value === "account-active" ? true : undefined,
                employment_status: value && value !== "account-active" ? value : undefined,
                page: 1,
              });
            }}
          >
            <option value="">Barchasi</option>
            <option value="account-active">Faol hisoblar</option>
            <option value="ACTIVE">Faol</option>
            <option value="INACTIVE">Faol emas</option>
            <option value="SUSPENDED">To‘xtatilgan</option>
            <option value="TERMINATED">Ishdan chiqarilgan</option>
          </Select>
        </Field>
        <Field label="Tartib" htmlFor="employee-ordering">
          <Select
            value={params.ordering ?? "full_name"}
            onChange={(event) => onChange({ ...params, ordering: event.target.value, page: 1 })}
          >
            <option value="full_name">Ism A dan Z ga</option>
            <option value="-full_name">Ism Z dan A ga</option>
            <option value="date_joined">Qo‘shilgan (eski)</option>
            <option value="-date_joined">Qo‘shilgan (yangi)</option>
          </Select>
        </Field>
      </div>
    </div>
  );
}
