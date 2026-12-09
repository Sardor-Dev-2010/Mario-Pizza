import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Select } from "@/components/ui/input";
import { api } from "@/services/api/client";

interface Candidate {
  id: string;
  full_name: string;
  phone: string;
  position: string;
  status: string;
  branch: string;
}

const STATUSES = ["NEW", "REVIEWING", "INTERVIEW", "APPROVED", "REJECTED", "HIRED"];

export function OwnerRecruitmentPage() {
  const client = useQueryClient();
  const list = useQuery({
    queryKey: ["recruitment", "candidates", "owner"],
    queryFn: () => api.get<{ results: Candidate[] }>("/recruitment/candidates/"),
  });
  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/recruitment/candidates/${id}/`, { status }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ["recruitment"] }),
  });

  return (
    <section className="space-y-5">
      <PageHeader
        title="Ishga qabul qilish"
        description="Barcha filiallardagi nomzodlar va ularning bosqichi."
      />
      <Card>
        <CardHeader>
          <CardTitle>Nomzodlar</CardTitle>
        </CardHeader>
        <CardContent>
          {list.isPending && <LoadingState />}
          {list.isError && <ErrorState error={list.error} onRetry={() => void list.refetch()} />}
          {list.data?.results.length === 0 && (
            <EmptyState title="Nomzod yo‘q" description="Hali nomzod qo‘shilmagan." />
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
