/**OWNER recruitment: branch-wide candidate pipeline with stage counts and inline stage changes.*/

import { CheckCircle2, Plus, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { Input, Label, Select } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { CandidateConvertDialog } from "@/features/recruitment/components/CandidateConvertDialog";
import { api } from "@/services/api/client";
import { endpoints } from "@/services/api/endpoints";
import { toast } from "@/stores/ui";
import { humanizedCopy } from "@/utils/copy";
import { statusLabel } from "@/utils/labels";

interface Candidate {
  id: string;
  full_name: string;
  phone: string;
  position: string;
  status: string;
  branch: string;
  converted_employee?: string | null;
}

interface BranchOption {
  id: string;
  name: string;
}

const STATUSES = ["NEW", "REVIEWING", "INTERVIEW", "APPROVED", "REJECTED", "HIRED"];
const EMPTY_FORM = { full_name: "", phone: "", position: "", status: "NEW", branch: "" };

function statusTone(status: string): "present" | "late" | "absent" | "off" | "info" {
  if (status === "APPROVED" || status === "HIRED") return "present";
  if (status === "REJECTED") return "absent";
  if (status === "REVIEWING" || status === "INTERVIEW") return "late";
  if (status === "NEW") return "info";
  return "off";
}

export function OwnerRecruitmentPage() {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [form, setForm] = useState(EMPTY_FORM);
  const [convertTarget, setConvertTarget] = useState<Candidate | null>(null);
  const list = useQuery({
    queryKey: ["recruitment", "candidates", "owner"],
    queryFn: () => api.get<{ results: Candidate[] }>(endpoints.recruitment.candidates),
  });
  const branches = useQuery({
    queryKey: ["branches", "list", "recruitment"],
    queryFn: () => api.get<BranchOption[] | { results: BranchOption[] }>(endpoints.branches.list),
  });
  const branchOptions = Array.isArray(branches.data)
    ? branches.data
    : (branches.data?.results ?? []);
  const candidates = useMemo(() => list.data?.results ?? [], [list.data]);

  const counts = useMemo(() => {
    const next: Record<string, number> = { ALL: candidates.length };
    STATUSES.forEach((status) => {
      next[status] = candidates.filter((candidate) => candidate.status === status).length;
    });
    return next;
  }, [candidates]);
  const visible =
    statusFilter === "ALL"
      ? candidates
      : candidates.filter((candidate) => candidate.status === statusFilter);

  const invalidate = () => void client.invalidateQueries({ queryKey: ["recruitment"] });
  const create = useMutation({
    mutationFn: () =>
      api.post(endpoints.recruitment.candidates, {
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
    <Page>
      <PageHeader
        title="Ishga qabul qilish"
        description="Nomzodlar qaysi bosqichda ekanini ko‘ring."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus size={18} aria-hidden="true" /> Nomzod qo‘shish
          </Button>
        }
      />

      <Dialog open={open} onClose={() => setOpen(false)} title="Yangi nomzod">
        <div className="space-y-3">
          <Field label="Ism va familiya" htmlFor="owner-cand-name" required>
            <Input
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            />
          </Field>
          <Field label="Telefon" htmlFor="owner-cand-phone" required>
            <Input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </Field>
          <Field label="Lavozim" htmlFor="owner-cand-pos" required>
            <Input
              value={form.position}
              onChange={(e) => setForm({ ...form, position: e.target.value })}
            />
          </Field>
          <Field label="Filial" htmlFor="owner-cand-branch" required>
            <Select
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
          </Field>
          <Field label="Bosqich" htmlFor="owner-cand-status">
            <Select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </Select>
          </Field>
          {create.isError && (
            <p className="text-label text-absent" role="alert">
              Nomzodni saqlab bo‘lmadi.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Bekor qilish
          </Button>
          <Button
            loading={create.isPending}
            disabled={
              !form.full_name.trim() || !form.phone.trim() || !form.position.trim() || !form.branch
            }
            onClick={() => create.mutate()}
          >
            Saqlash
          </Button>
        </DialogFooter>
      </Dialog>

      <SegmentedControl
        ariaLabel="Nomzod bosqichi"
        value={statusFilter}
        onChange={setStatusFilter}
        options={[
          { value: "ALL", label: "Barchasi", count: counts.ALL },
          ...STATUSES.filter((status) => counts[status] > 0).map((status) => ({
            value: status,
            label: statusLabel(status),
            count: counts[status],
          })),
        ]}
      />

      <Card>
        <CardHeader>
          <CardTitle>Nomzodlar</CardTitle>
          <span className="text-caption text-ink-600">{visible.length} ta</span>
        </CardHeader>
        <CardContent>
          {list.isPending && <LoadingState label="Nomzodlar yuklanmoqda…" />}
          {list.isError && <ErrorState error={list.error} onRetry={() => void list.refetch()} />}
          {!list.isPending && !list.isError && visible.length === 0 && (
            <EmptyState
              title={humanizedCopy.noCandidate}
              description={
                candidates.length === 0
                  ? "Birinchi nomzodni qo‘shing."
                  : "Bu bosqichda nomzod yo‘q. Filtrni o‘zgartirib ko‘ring."
              }
            />
          )}
          {visible.length > 0 && (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {visible.map((candidate) => (
                <article
                  key={candidate.id}
                  className="rounded-card border border-fog bg-white p-4 shadow-1"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-semibold text-ink">
                        {candidate.full_name}
                      </h3>
                      <p className="truncate text-label text-ink-600">{candidate.position}</p>
                    </div>
                    <StatusBadge tone={statusTone(candidate.status)}>
                      {statusLabel(candidate.status)}
                    </StatusBadge>
                  </div>
                  <dl className="mt-3 space-y-1 text-label text-ink-600">
                    <div className="flex justify-between gap-2">
                      <dt>Telefon</dt>
                      <dd className="font-mono text-ink">{candidate.phone}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt>Filial</dt>
                      <dd className="truncate text-ink">
                        {branchOptions.find((branch) => branch.id === candidate.branch)?.name ??
                          "Ko‘rsatilmagan"}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-3">
                    <Label htmlFor={`owner-cand-stage-${candidate.id}`}>Bosqich</Label>
                    <Select
                      id={`owner-cand-stage-${candidate.id}`}
                      value={candidate.status}
                      disabled={update.isPending}
                      onChange={(event) =>
                        update.mutate({ id: candidate.id, status: event.target.value })
                      }
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {statusLabel(status)}
                        </option>
                      ))}
                    </Select>
                  </div>
                  {candidate.status === "HIRED" &&
                    (candidate.converted_employee ? (
                      <p className="mt-3 flex items-center gap-1.5 text-label text-ink-600">
                        <CheckCircle2 size={14} aria-hidden="true" /> Xodim yaratilgan
                      </p>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="mt-3 w-full"
                        onClick={() => setConvertTarget(candidate)}
                      >
                        <UserPlus size={16} aria-hidden="true" /> Xodimga o‘tkazish
                      </Button>
                    ))}
                </article>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <CandidateConvertDialog
        key={convertTarget?.id ?? "convert"}
        candidate={convertTarget}
        onClose={() => setConvertTarget(null)}
        onConverted={invalidate}
      />
    </Page>
  );
}
