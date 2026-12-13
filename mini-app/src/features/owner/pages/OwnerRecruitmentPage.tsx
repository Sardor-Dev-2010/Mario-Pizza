import { Plus } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Input, Label, Select } from "@/components/ui/input";
import { api } from "@/services/api/client";
import { toast } from "@/stores/ui";
import { humanizedCopy } from "@/utils/copy";

interface Candidate {
  id: string;
  full_name: string;
  phone: string;
  position: string;
  status: string;
  branch: string;
}

interface BranchOption {
  id: string;
  name: string;
}

const STATUSES = ["NEW", "REVIEWING", "INTERVIEW", "APPROVED", "REJECTED", "HIRED"];
const EMPTY_FORM = { full_name: "", phone: "", position: "", status: "NEW", branch: "" };

export function OwnerRecruitmentPage() {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const list = useQuery({
    queryKey: ["recruitment", "candidates", "owner"],
    queryFn: () => api.get<{ results: Candidate[] }>("/recruitment/candidates/"),
  });
  const branches = useQuery({
    queryKey: ["branches", "list", "recruitment"],
    queryFn: () => api.get<BranchOption[] | { results: BranchOption[] }>("/branches/"),
  });
  const branchOptions = Array.isArray(branches.data)
    ? branches.data
    : (branches.data?.results ?? []);

  const invalidate = () => void client.invalidateQueries({ queryKey: ["recruitment"] });
  const create = useMutation({
    mutationFn: () =>
      api.post("/recruitment/candidates/", {
        full_name: form.full_name,
        phone: form.phone,
        position: form.position,
        status: form.status,
        branch: form.branch,
      }),
    onSuccess: () => {
      toast.success("Nomzod qo‘shildi");
      setForm(EMPTY_FORM);
      setOpen(false);
      invalidate();
    },
    onError: () => toast.error("Nomzodni saqlab bo‘lmadi."),
  });
  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/recruitment/candidates/${id}/`, { status }),
    onSuccess: () => {
      toast.success("Bosqich yangilandi");
      invalidate();
    },
    onError: () => toast.error("Bosqichni yangilab bo‘lmadi."),
  });

  return (
    <section className="space-y-5">
      <PageHeader
        title="Ishga qabul qilish"
        description="Barcha filiallardagi nomzodlar va ularning bosqichi."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus size={18} /> Nomzod qo‘shish
          </Button>
        }
      />
      <Dialog open={open} onClose={() => setOpen(false)} title="Yangi nomzod">
        <div className="space-y-3">
          <div>
            <Label htmlFor="owner-cand-name">Ism va familiya</Label>
            <Input
              id="owner-cand-name"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="owner-cand-phone">Telefon</Label>
            <Input
              id="owner-cand-phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="owner-cand-pos">Lavozim</Label>
            <Input
              id="owner-cand-pos"
              value={form.position}
              onChange={(e) => setForm({ ...form, position: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="owner-cand-branch">Filial</Label>
            <Select
              id="owner-cand-branch"
              value={form.branch}
              onChange={(e) => setForm({ ...form, branch: e.target.value })}
            >
              <option value="">Filialni tanlang</option>
              {branchOptions.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="owner-cand-status">Bosqich</Label>
            <Select
              id="owner-cand-status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              {STATUSES.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </Select>
          </div>
          {create.isError && (
            <p className="text-label text-absent" role="alert">
              Nomzodni saqlab bo‘lmadi.
            </p>
          )}
          <Button
            className="w-full"
            disabled={
              create.isPending ||
              !form.full_name.trim() ||
              !form.phone.trim() ||
              !form.position.trim() ||
              !form.branch
            }
            onClick={() => create.mutate()}
          >
            Saqlash
          </Button>
        </div>
      </Dialog>
      <Card>
        <CardHeader>
          <CardTitle>Nomzodlar</CardTitle>
        </CardHeader>
        <CardContent>
          {list.isPending && <LoadingState label="Nomzodlar yuklanmoqda…" />}
          {list.isError && <ErrorState error={list.error} onRetry={() => void list.refetch()} />}
          {list.data?.results.length === 0 && (
            <EmptyState
              title={humanizedCopy.noCandidate}
              description="Birinchi nomzodni qo‘shing."
            />
          )}
          {list.data && list.data.results.length > 0 && (
            <ul className="divide-y divide-fog">
              {list.data.results.map((candidate) => (
                <li
                  key={candidate.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-label"
                >
                  <span className="text-ink">
                    {candidate.full_name}, {candidate.position}
                  </span>
                  <span className="text-ink-600">{candidate.phone}</span>
                  <Select
                    aria-label={`${candidate.full_name} bosqichi`}
                    value={candidate.status}
                    disabled={update.isPending}
                    onChange={(event) =>
                      update.mutate({ id: candidate.id, status: event.target.value })
                    }
                  >
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </Select>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
