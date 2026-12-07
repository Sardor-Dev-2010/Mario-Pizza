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
  const create = useMutation({
    mutationFn: () =>
      api.post("/recruitment/candidates/", {
        ...form,
        ...(activeBranch ? { branch: activeBranch } : {}),
      }),
    onSuccess: () => {
      toast.success("Nomzod qo'shildi");
      void client.invalidateQueries({ queryKey: ["recruitment"] });
      setOpen(false);
    },
  });

  return (
    <section className="space-y-5">
      <PageHeader title="Ishga qabul qilish" description="Faqat o'z filialingizdagi nomzodlar." />
      <div className="flex justify-end">
        <Button onClick={() => setOpen(true)}>
          <Plus size={18} /> Nomzod qo'shish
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
          <Button
            className="w-full"
            disabled={create.isPending || !form.full_name.trim()}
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
            <EmptyState title="Nomzod yo'q" description="Birinchi nomzodni qo'shing." />
          )}
          {list.data && list.data.results.length > 0 && (
            <ul className="divide-y divide-fog">
              {list.data.results.map((c) => (
                <li key={c.id} className="flex flex-wrap justify-between gap-2 py-3 text-label">
                  <span className="text-ink">
                    {c.full_name} · {c.position}
                  </span>
                  <span className="text-ink-600">
                    {c.phone} · {c.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
