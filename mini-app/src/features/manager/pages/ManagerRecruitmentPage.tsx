/**Manager recruitment: branch-scoped candidate pipeline (real API).*/

import { Plus } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Input, Label, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/data-display";
import { api } from "@/services/api/client";
import { useBranchStore } from "@/stores/branch";
import { toast } from "@/stores/ui";

interface Candidate {
  id: string;
  full_name: string;
  phone: string;
  position: string;
  status: string;
  branch: string;
}

const STATUSES = ["NEW", "REVIEWING", "INTERVIEW", "APPROVED", "REJECTED", "HIRED"];

import { humanizedCopy } from "@/utils/copy";

export function ManagerRecruitmentPage() {
  const activeBranch = useBranchStore((s) => s.activeBranchId);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ full_name: "", phone: "", position: "", status: "NEW" });
  const client = useQueryClient();
  const list = useQuery({
    queryKey: ["recruitment", "candidates", activeBranch],
    queryFn: () =>
      api.get<{ results: Candidate[] }>("/recruitment/candidates/", {
        params: activeBranch ? { branch_id: activeBranch } : undefined,
      }),
  });
  const invalidate = () => void client.invalidateQueries({ queryKey: ["recruitment"] });
  const create = useMutation({
    mutationFn: () =>
      api.post("/recruitment/candidates/", {
        ...form,
        ...(activeBranch ? { branch: activeBranch } : {}),
      }),
    onSuccess: () => {
      toast.success(humanizedCopy.addCandidate + " qo‘shildi");
      invalidate();
      setForm({ full_name: "", phone: "", position: "", status: "NEW" });
      setOpen(false);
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
      <PageHeader title="Ishga qabul qilish" description="Faqat o'z filialingizdagi nomzodlar." />
      <div className="flex justify-end">
        <Button onClick={() => setOpen(true)}>
          <Plus size={18} /> Nomzod qo‘shish
        </Button>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Yangi nomzod">
        <div className="space-y-3">
          <div>
            <Label htmlFor="cand-name">Ism</Label>
            <Input
              id="cand-name"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="cand-phone">Telefon</Label>
            <Input
              id="cand-phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="cand-pos">Lavozim</Label>
            <Input
              id="cand-pos"
              value={form.position}
              onChange={(e) => setForm({ ...form, position: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="cand-status">Bosqich</Label>
            <Select
              id="cand-status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </div>
          {create.isError && (
            <p className="text-label text-brand-600" role="alert">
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
              !activeBranch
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
          {list.data && list.data.results.length === 0 && (
            <EmptyState
              title={humanizedCopy.noCandidate}
              description="Birinchi nomzodni qo‘shing."
            />
          )}
          {list.data && list.data.results.length > 0 && (
            <ul className="divide-y divide-fog">
              {list.data.results.map((c) => (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-label"
                >
                  <span className="text-ink">
                    {c.full_name} · {c.position}
                  </span>
                  <span className="text-ink-600">{c.phone}</span>
                  <Select
                    aria-label={`${c.full_name} bosqichi`}
                    value={c.status}
                    disabled={update.isPending}
                    onChange={(e) => update.mutate({ id: c.id, status: e.target.value })}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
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
