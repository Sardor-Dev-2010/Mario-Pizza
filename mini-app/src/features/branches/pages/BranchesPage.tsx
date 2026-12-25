/**Branch management: list and authorized detail with geofences/policies.*/

import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  LocateFixed,
  MapPin,
  MinusCircle,
  Plus,
  Store,
} from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { StatusBadge } from "@/components/ui/badge";
import { toast } from "@/stores/ui";
import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { asRows } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { errorMessage } from "@/services/api/client";
import { useAuthStore } from "@/stores/auth";
import { formatDistance, EMPTY_TEXT } from "@/utils/format";
import { geocodeAddress } from "@/utils/geocode";
import { currentCoordinates } from "@/utils/geo";
import type { Branch } from "@/types/api";

import { LocationPicker } from "../components/LocationPicker";

const EMPTY_GEOFENCE = { name: "", latitude: "", longitude: "", radius: "100" };
const EMPTY_POLICY = { grace: "10", requireGps: true, accuracy: "100" };

export function BranchesPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: "", timezone: "Asia/Tashkent", address: "" });
  // Exact location picked on the map at creation time; becomes the first geofence.
  const [location, setLocation] = useState({ latitude: "", longitude: "", radius: "100" });
  const [geofenceOpen, setGeofenceOpen] = useState(false);
  const [geofenceForm, setGeofenceForm] = useState(EMPTY_GEOFENCE);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [policyForm, setPolicyForm] = useState(EMPTY_POLICY);
  const queryClient = useQueryClient();
  // Employees never manage branches; the backend allows creation to OWNER only.
  const role = useAuthStore((s) => s.user?.role);
  const canCreateBranch = role === "OWNER";
  // Geofence/policy writes require manager access on the branch (OWNER or MANAGER).
  const canManageBranch = role === "OWNER" || role === "MANAGER";
  const invalidateBranches = () => void queryClient.invalidateQueries({ queryKey: ["branches"] });
  const create = useMutation({
    mutationFn: async () => {
      const branch = await branchesApi.create(form);
      if (location.latitude && location.longitude) {
        await branchesApi.createGeofence(branch.id, {
          name: "Asosiy bino",
          latitude: location.latitude,
          longitude: location.longitude,
          radius_meters: Number(location.radius) || 100,
        });
      }
      return branch;
    },
    onSuccess: () => {
      toast.success("Filial yaratildi");
      invalidateBranches();
      setCreateOpen(false);
      setForm({ name: "", timezone: "Asia/Tashkent", address: "" });
      setLocation({ latitude: "", longitude: "", radius: "100" });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const branches = useQuery({ queryKey: ["branches", "list"], queryFn: () => branchesApi.list() });
  const detail = useQuery({
    queryKey: ["branches", "detail", selected],
    queryFn: () => branchesApi.detail(selected!),
    enabled: Boolean(selected),
  });
  // The API contract returns both collections, but an older/partial deployment may omit one.
  const geofences = detail.data?.geofences ?? [];
  const policy = detail.data?.policies?.[0];

  const closeDetail = () => {
    setSelected(null);
    setGeofenceOpen(false);
    setGeofenceForm(EMPTY_GEOFENCE);
    setPolicyOpen(false);
    setPolicyForm(EMPTY_POLICY);
  };
  const openDetail = (id: string) => {
    setSelected(id);
    setGeofenceOpen(false);
    setGeofenceForm(EMPTY_GEOFENCE);
    setPolicyOpen(false);
    setPolicyForm(EMPTY_POLICY);
  };
  const openPolicyForm = () => {
    setPolicyForm({
      grace: String(policy?.grace_period_minutes ?? 10),
      requireGps: policy?.require_gps ?? true,
      accuracy: String(policy?.max_gps_accuracy_meters ?? 100),
    });
    setPolicyOpen((open) => !open);
  };

  const createGeofence = useMutation({
    mutationFn: () =>
      branchesApi.createGeofence(selected!, {
        name: geofenceForm.name.trim(),
        latitude: geofenceForm.latitude.trim(),
        longitude: geofenceForm.longitude.trim(),
        radius_meters: Number(geofenceForm.radius),
      }),
    onSuccess: () => {
      toast.success("Geofens qo‘shildi");
      invalidateBranches();
      setGeofenceOpen(false);
      setGeofenceForm(EMPTY_GEOFENCE);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const toggleGeofence = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      branchesApi.updateGeofence(selected!, id, { is_active: isActive }),
    onSuccess: () => {
      toast.success("Geofens holati yangilandi");
      invalidateBranches();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const savePolicy = useMutation({
    mutationFn: () =>
      branchesApi.createPolicy(selected!, {
        grace_period_minutes: Number(policyForm.grace),
        require_gps: policyForm.requireGps,
        max_gps_accuracy_meters: Number(policyForm.accuracy),
      }),
    onSuccess: () => {
      toast.success("Davomat siyosati yangilandi");
      invalidateBranches();
      setPolicyOpen(false);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const columns: Column<Branch>[] = [
    {
      key: "name",
      header: "Filial",
      cell: (row) => (
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-input bg-mist text-brand-600"
          >
            <Store size={16} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="block truncate font-semibold text-ink">{row.name}</span>
            <span className="block truncate text-caption text-ink-600">
              {row.address || EMPTY_TEXT}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "timezone",
      header: "Vaqt mintaqasi",
      hideOnMobile: true,
      cell: (row) => <span className="font-mono text-label">{row.timezone}</span>,
    },
    {
      key: "employees",
      header: "Xodimlar",
      cell: (row) => row.employee_count ?? 0,
      numeric: true,
    },
    {
      key: "geofences",
      header: "Geofenslar",
      cell: (row) => row.geofence_count ?? 0,
      numeric: true,
    },
    {
      key: "status",
      header: "Holat",
      cell: (row) => (
        <StatusBadge
          tone={row.is_active ? "present" : "off"}
          icon={
            row.is_active ? (
              <CheckCircle2 size={14} aria-hidden="true" />
            ) : (
              <MinusCircle size={14} aria-hidden="true" />
            )
          }
        >
          {row.is_active ? "Faol" : "Faol emas"}
        </StatusBadge>
      ),
    },
    {
      key: "action",
      header: <span className="sr-only">Harakatlar</span>,
      cell: (row) => (
        <div className="flex justify-end">
          <Button variant="ghost" size="sm" onClick={() => openDetail(row.id)}>
            Ko‘rish <ArrowRight size={16} aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Filiallar"
        description="Ruxsat doirasidagi filiallar, geofenslar va davomat siyosati."
        actions={
          canCreateBranch ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus size={18} aria-hidden="true" /> Yangi filial
            </Button>
          ) : undefined
        }
      />

      {canCreateBranch && (
        <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="Yangi filial">
          <div className="space-y-4">
            <Field label="Nomi" htmlFor="branch-name" required>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Masalan: Chilonzor filiali…"
              />
            </Field>
            <Field
              label="Vaqt mintaqasi"
              htmlFor="branch-tz"
              hint="IANA nomi, masalan Asia/Tashkent."
            >
              <Input
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
              />
            </Field>
            <Field label="Manzil" htmlFor="branch-addr">
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Shahar, tuman, ko‘cha…"
              />
            </Field>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-label text-ink-600">Aniq joylashuv (xaritada)</p>
                <Button
                  variant="secondary"
                  size="sm"
                  type="button"
                  onClick={async () => {
                    const result = await geocodeAddress(form.address);
                    if (!result) {
                      toast.error("Manzil topilmadi. Nuqtani xaritada tanlang.");
                      return;
                    }
                    setLocation((previous) => ({
                      ...previous,
                      latitude: result.latitude,
                      longitude: result.longitude,
                    }));
                  }}
                >
                  <MapPin size={16} aria-hidden="true" /> Manzildan topish
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  type="button"
                  onClick={async () => {
                    const point = await currentCoordinates();
                    if (!point) {
                      toast.error(
                        "Joriy joylashuv aniqlanmadi. Ruxsatni tekshiring yoki nuqtani xaritada tanlang.",
                      );
                      return;
                    }
                    setLocation((previous) => ({ ...previous, ...point }));
                    toast.success("Joriy joylashuv qo‘yildi. Radiusni tekshiring.");
                  }}
                >
                  <LocateFixed size={16} aria-hidden="true" /> Joriy joylashuvim
                </Button>
              </div>
              <LocationPicker
                latitude={location.latitude}
                longitude={location.longitude}
                radius={Number(location.radius) || 0}
                onChange={(latitude, longitude) =>
                  setLocation((previous) => ({ ...previous, latitude, longitude }))
                }
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Kenglik" htmlFor="branch-lat">
                  <Input
                    id="branch-lat"
                    inputMode="decimal"
                    value={location.latitude}
                    onChange={(e) => setLocation({ ...location, latitude: e.target.value })}
                  />
                </Field>
                <Field label="Uzunlik" htmlFor="branch-lng">
                  <Input
                    id="branch-lng"
                    inputMode="decimal"
                    value={location.longitude}
                    onChange={(e) => setLocation({ ...location, longitude: e.target.value })}
                  />
                </Field>
                <p className="text-caption text-ink-600 sm:col-span-2">
                  Koordinata va radius filial hududini belgilaydi. Ular kiritilmasa, xodim davomati
                  filial chegarasi bo‘yicha avtomatik tekshirilmaydi - har biri menejer
                  tasdiqlashiga tushadi.
                </p>
                <Field label="Radius (metr)" htmlFor="branch-radius">
                  <Input
                    id="branch-radius"
                    type="number"
                    min={1}
                    value={location.radius}
                    onChange={(e) => setLocation({ ...location, radius: e.target.value })}
                  />
                </Field>
              </div>
              <p className="text-caption text-ink-600">
                Nuqta tanlansa, filial yaratilganda shu joy uchun geofens ham ochiladi.
              </p>
            </div>
            <DialogFooter className="mt-0">
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>
                Bekor qilish
              </Button>
              <Button
                loading={create.isPending}
                disabled={!form.name.trim()}
                onClick={() => create.mutate()}
              >
                Yaratish
              </Button>
            </DialogFooter>
          </div>
        </Dialog>
      )}

      {branches.isError && (
        <ErrorState error={branches.error} onRetry={() => void branches.refetch()} />
      )}
      {!branches.isError && (
        <DataTable
          columns={columns}
          rows={asRows(branches.data)}
          loading={branches.isLoading}
          caption="Filiallar ro‘yxati"
          empty={
            <EmptyState
              title="Filial yo‘q"
              description="Sizga filial biriktirilmagan."
              icon={<Store size={32} strokeWidth={1.75} aria-hidden="true" />}
            />
          }
        />
      )}

      <Dialog open={Boolean(selected)} onClose={closeDetail} title="Filial tafsiloti" size="lg">
        {detail.isLoading && <LoadingState />}
        {detail.isError && (
          <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
        )}
        {detail.data && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sub text-ink">{detail.data.name}</h3>
                <p className="mt-1 text-base text-ink-600">{detail.data.address || EMPTY_TEXT}</p>
              </div>
              <StatusBadge
                tone={detail.data.is_active ? "present" : "off"}
                icon={
                  detail.data.is_active ? (
                    <CheckCircle2 size={14} aria-hidden="true" />
                  ) : (
                    <MinusCircle size={14} aria-hidden="true" />
                  )
                }
              >
                {detail.data.is_active ? "Faol" : "Faol emas"}
              </StatusBadge>
            </div>

            <dl className="grid gap-x-4 gap-y-3 rounded-input bg-mist p-4 sm:grid-cols-2">
              <div>
                <dt className="text-label text-ink-600">Vaqt mintaqasi</dt>
                <dd className="mt-0.5 font-mono text-label text-ink">{detail.data.timezone}</dd>
              </div>
              <div>
                <dt className="text-label text-ink-600">Xodimlar</dt>
                <dd className="mt-0.5 text-base font-semibold tabular-nums text-ink">
                  {detail.data.employee_count}
                </dd>
              </div>
            </dl>

            <section className="space-y-3" aria-label="Geofenslar">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-label text-ink-600">Geofenslar</h3>
                {canManageBranch && (
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-expanded={geofenceOpen}
                    onClick={() => setGeofenceOpen((open) => !open)}
                  >
                    <Plus size={16} aria-hidden="true" /> Qo‘shish
                  </Button>
                )}
              </div>
              {canManageBranch && geofenceOpen && (
                <div className="space-y-3 rounded-input border border-fog bg-white p-3">
                  <Field label="Nomi" htmlFor="geofence-name" required>
                    <Input
                      id="geofence-name"
                      value={geofenceForm.name}
                      onChange={(e) => setGeofenceForm({ ...geofenceForm, name: e.target.value })}
                      placeholder="Masalan: Asosiy bino…"
                    />
                  </Field>
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-label text-ink-600">Joylashuv</p>
                      <Button
                        variant="secondary"
                        size="sm"
                        type="button"
                        onClick={async () => {
                          const result = await geocodeAddress(detail.data?.address ?? "");
                          if (!result) {
                            toast.error("Manzil topilmadi. Nuqtani xaritada tanlang.");
                            return;
                          }
                          setGeofenceForm((previous) => ({
                            ...previous,
                            latitude: result.latitude,
                            longitude: result.longitude,
                          }));
                        }}
                      >
                        <MapPin size={16} aria-hidden="true" /> Manzildan topish
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        type="button"
                        onClick={async () => {
                          const point = await currentCoordinates();
                          if (!point) {
                            toast.error(
                              "Joriy joylashuv aniqlanmadi. Ruxsatni tekshiring yoki nuqtani xaritada tanlang.",
                            );
                            return;
                          }
                          setGeofenceForm((previous) => ({ ...previous, ...point }));
                          toast.success("Joriy joylashuv qo‘yildi.");
                        }}
                      >
                        <LocateFixed size={16} aria-hidden="true" /> Joriy joylashuvim
                      </Button>
                    </div>
                    <LocationPicker
                      latitude={geofenceForm.latitude}
                      longitude={geofenceForm.longitude}
                      radius={Number(geofenceForm.radius) || 0}
                      onChange={(latitude, longitude) =>
                        setGeofenceForm((previous) => ({ ...previous, latitude, longitude }))
                      }
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Kenglik (latitude)" htmlFor="geofence-lat" required>
                      <Input
                        id="geofence-lat"
                        inputMode="decimal"
                        value={geofenceForm.latitude}
                        onChange={(e) =>
                          setGeofenceForm({ ...geofenceForm, latitude: e.target.value })
                        }
                        placeholder="41.311081"
                      />
                    </Field>
                    <Field label="Uzunlik (longitude)" htmlFor="geofence-lng" required>
                      <Input
                        id="geofence-lng"
                        inputMode="decimal"
                        value={geofenceForm.longitude}
                        onChange={(e) =>
                          setGeofenceForm({ ...geofenceForm, longitude: e.target.value })
                        }
                        placeholder="69.240562"
                      />
                    </Field>
                  </div>
                  <Field label="Radius (metr)" htmlFor="geofence-radius" required>
                    <Input
                      id="geofence-radius"
                      type="number"
                      min={1}
                      value={geofenceForm.radius}
                      onChange={(e) => setGeofenceForm({ ...geofenceForm, radius: e.target.value })}
                    />
                  </Field>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setGeofenceOpen(false);
                        setGeofenceForm(EMPTY_GEOFENCE);
                      }}
                    >
                      Bekor qilish
                    </Button>
                    <Button
                      size="sm"
                      loading={createGeofence.isPending}
                      disabled={
                        !geofenceForm.name.trim() ||
                        !geofenceForm.latitude.trim() ||
                        !geofenceForm.longitude.trim() ||
                        Number(geofenceForm.radius) < 1
                      }
                      onClick={() => createGeofence.mutate()}
                    >
                      Saqlash
                    </Button>
                  </div>
                </div>
              )}
              <ul className="space-y-2">
                {geofences.map((gf) => (
                  <li
                    key={gf.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-input border border-fog bg-white p-3 text-label"
                  >
                    <span className="flex items-center gap-2 text-ink">
                      <MapPin size={16} className="text-brand-600" aria-hidden="true" /> {gf.name}
                      {!gf.is_active && (
                        <span className="text-caption text-ink-600">(o‘chirilgan)</span>
                      )}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="font-mono tabular-nums text-ink-600">
                        {formatDistance(String(gf.radius_meters))}
                      </span>
                      {canManageBranch && (
                        <Button
                          variant="ghost"
                          size="sm"
                          loading={
                            toggleGeofence.isPending && toggleGeofence.variables?.id === gf.id
                          }
                          onClick={() =>
                            toggleGeofence.mutate({ id: gf.id, isActive: !gf.is_active })
                          }
                        >
                          {gf.is_active ? "O‘chirish" : "Yoqish"}
                        </Button>
                      )}
                    </span>
                  </li>
                ))}
                {!geofences.length && <li className="text-base text-ink-600">Geofens yo‘q.</li>}
              </ul>
            </section>

            <section className="space-y-3" aria-label="Davomat siyosati">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-label text-ink-600">Davomat siyosati</h3>
                {canManageBranch && (
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-expanded={policyOpen}
                    onClick={openPolicyForm}
                  >
                    <Clock3 size={16} aria-hidden="true" /> Yangilash
                  </Button>
                )}
              </div>
              <p className="flex items-start gap-2 rounded-input bg-mist p-3 text-base text-ink-600">
                <Clock3 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                {policy
                  ? `Kechikish ${policy.grace_period_minutes} daqiqa · GPS: ${policy.require_gps ? "talab qilinadi" : "talab qilinmaydi"}`
                  : "Siyosat belgilanmagan."}
              </p>
              {canManageBranch && policyOpen && (
                <div className="space-y-3 rounded-input border border-fog bg-white p-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Kechikish (daqiqa)" htmlFor="policy-grace">
                      <Input
                        id="policy-grace"
                        type="number"
                        min={0}
                        max={240}
                        value={policyForm.grace}
                        onChange={(e) => setPolicyForm({ ...policyForm, grace: e.target.value })}
                      />
                    </Field>
                    <Field
                      label="Maksimal GPS xatolik (m)"
                      htmlFor="policy-accuracy"
                      hint="Qurilma aniqligi shu chegaradan oshsa, davomat avtomatik tasdiqlanmay, menejer tekshiruviga tushadi. Telefon uchun 100–200 m odatiy; qat’iy 100 m ko‘p qurilmalarda yetmaydi."
                    >
                      <Input
                        id="policy-accuracy"
                        type="number"
                        min={1}
                        value={policyForm.accuracy}
                        onChange={(e) => setPolicyForm({ ...policyForm, accuracy: e.target.value })}
                      />
                    </Field>
                  </div>
                  <Switch
                    id="policy-require-gps"
                    checked={policyForm.requireGps}
                    onChange={(checked) => setPolicyForm({ ...policyForm, requireGps: checked })}
                    label="GPS talab qilinsin"
                  />
                  <div className="flex justify-end gap-2">
                    <Button variant="secondary" size="sm" onClick={() => setPolicyOpen(false)}>
                      Bekor qilish
                    </Button>
                    <Button
                      size="sm"
                      loading={savePolicy.isPending}
                      disabled={
                        Number(policyForm.grace) < 0 ||
                        Number(policyForm.grace) > 240 ||
                        Number(policyForm.accuracy) < 1
                      }
                      onClick={() => savePolicy.mutate()}
                    >
                      Saqlash
                    </Button>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </Dialog>
    </Page>
  );
}
