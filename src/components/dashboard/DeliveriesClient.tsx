"use client";

import { useEffect, useMemo, useState } from "react";
import { Sidebar } from "@/components/dashboard/Sidebar";
import type { SessionUser } from "@/components/dashboard/types";

interface ProducerOption {
  producerId: number;
  firstName: string;
  lastName: string;
}

interface QualityOption {
  qualityId: number;
  qualityName: string;
}

interface DeliveryRow {
  deliveryId: number;
  producerId: number;
  deliveryDate: string;
  grossWeight: string | number;
  tareWeight: string | number;
  netWeight: string | number;
  qualityId: number | null;
  unitPrice: string | number | null;
  totalAmount: string | number;
  status: string;
  cancelReason: string | null;
  producer?: { producerId: number; firstName: string; lastName: string };
  quality?: { qualityId: number; qualityName: string } | null;
}

interface Props {
  initialUser: SessionUser;
  producers: ProducerOption[];
  qualityClasses: QualityOption[];
}

const DELIVERY_STATUSES = [
  "Taslak",
  "TartimTamamlandi",
  "KaliteBekliyor",
  "KaliteOnaylandi",
  "TeslimatOnaylandi",
  "ItirazBekliyor",
  "IptalEdildi",
] as const;

const EDITABLE_STATUSES = new Set(["Taslak", "TartimTamamlandi"]);
const APPROVABLE_STATUSES = new Set(["Taslak", "TartimTamamlandi", "KaliteOnaylandi"]);

export default function DeliveriesClient({ initialUser, producers, qualityClasses }: Props) {
  const role = initialUser.role;
  const [deliveries, setDeliveries] = useState<DeliveryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [producerId, setProducerId] = useState<string>(producers[0]?.producerId ? String(producers[0].producerId) : "");
  const [grossWeight, setGrossWeight] = useState("");
  const [tareWeight, setTareWeight] = useState("0");
  const [qualityId, setQualityId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [qualityModalRow, setQualityModalRow] = useState<DeliveryRow | null>(null);
  const [modalQualityId, setModalQualityId] = useState<string>("");
  const [modalApproveQuality, setModalApproveQuality] = useState(true);

  const canCreateOrEditDraft = role === "Yonetici" || role === "KantarPersoneli";
  const canSetQuality = role === "Yonetici" || role === "KalitePersoneli";
  const canApproveOrCancel = role === "Yonetici";

  async function loadDeliveries() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/deliveries", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Teslimatlar yüklenemedi.");
        return;
      }
      setDeliveries(data.deliveries ?? []);
    } catch {
      setError("Sunucu bağlantı hatası.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDeliveries();
  }, []);

  const filtered = useMemo(() => {
    return deliveries.filter((d) => {
      if (statusFilter !== "ALL" && d.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      const fullName = `${d.producer?.firstName ?? ""} ${d.producer?.lastName ?? ""}`.toLowerCase();
      return String(d.deliveryId).includes(q) || fullName.includes(q);
    });
  }, [deliveries, search, statusFilter]);

  function openCreateModal() {
    setEditingId(null);
    setProducerId(producers[0]?.producerId ? String(producers[0].producerId) : "");
    setGrossWeight("");
    setTareWeight("0");
    setQualityId("");
    setModalOpen(true);
  }

  function openEditModal(row: DeliveryRow) {
    setEditingId(row.deliveryId);
    setProducerId(String(row.producerId));
    setGrossWeight(String(row.grossWeight));
    setTareWeight(String(row.tareWeight));
    setQualityId(row.qualityId ? String(row.qualityId) : "");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        producerId: Number(producerId),
        grossWeight: Number(grossWeight),
        tareWeight: Number(tareWeight || 0),
      };
      if (canSetQuality) {
        payload.qualityId = qualityId ? Number(qualityId) : null;
      }
      const url = editingId ? `/api/deliveries/${editingId}` : "/api/deliveries";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "İşlem başarısız.");
        return;
      }
      setModalOpen(false);
      await loadDeliveries();
    } finally {
      setSubmitting(false);
    }
  }

  function openQualityModal(row: DeliveryRow) {
    setQualityModalRow(row);
    setModalQualityId(row.qualityId ? String(row.qualityId) : "");
  }

  async function handleSaveQuality(e: React.FormEvent) {
    e.preventDefault();
    if (!qualityModalRow) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/deliveries/${qualityModalRow.deliveryId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qualityId: modalQualityId ? Number(modalQualityId) : null,
          ...(modalApproveQuality ? { status: "KaliteOnaylandi" } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Kalite sınıfı güncellenemedi.");
        return;
      }
      setQualityModalRow(null);
      await loadDeliveries();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApprove(id: number) {
    setError(null);
    const res = await fetch(`/api/deliveries/${id}/approve`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Onaylanamadı.");
      return;
    }
    await loadDeliveries();
  }

  async function handleCancel(id: number) {
    const reason = window.prompt("İptal gerekçesini girin:");
    if (!reason || !reason.trim()) return;
    setError(null);
    const res = await fetch(`/api/deliveries/${id}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: reason.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "İptal edilemedi.");
      return;
    }
    await loadDeliveries();
  }

  const netPreview = Math.max(0, Number(grossWeight || 0) - Number(tareWeight || 0));

  return (
    <div className="flex min-h-screen bg-[#F6F8F7]">
      <Sidebar
        role={role}
        activeKey="deliveries"
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onBlockedNav={(label) => setError(`${label} bölümüne erişim yetkiniz bulunmuyor.`)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#E6ECE8] bg-white px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setMobileOpen(true)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm lg:hidden">Menü</button>
            <h1 className="text-lg font-bold text-slate-900">Teslimat İşlemleri</h1>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="whitespace-nowrap text-right">
              <div className="text-sm font-medium text-slate-900">{initialUser.fullName}</div>
              <div className="text-xs text-slate-500">{initialUser.role}</div>
            </div>
          </div>
        </header>

        <main className="flex-1 space-y-6 p-4 lg:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-500">
              Taslak teslimat kaydı, onay öncesi düzenleme ve yönetici onay/iptal akışı.
            </p>
            {canCreateOrEditDraft && (
              <button
                onClick={openCreateModal}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
              >
                + Teslimat Kaydı Oluştur
              </button>
            )}
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Üretici adı veya teslimat no ara..."
              className="w-72 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-400"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
            >
              <option value="ALL">Tüm Durumlar</option>
              {DELIVERY_STATUSES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[760px] text-left text-sm text-slate-900">
              <thead className="border-b border-slate-200 bg-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-700">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Üretici</th>
                  <th className="px-4 py-3">Kalite</th>
                  <th className="px-4 py-3">Net (kg)</th>
                  <th className="px-4 py-3">Tutar (TL)</th>
                  <th className="px-4 py-3">Durum</th>
                  <th className="px-4 py-3">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-900">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-slate-500">Yükleniyor...</td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-slate-500">Kayıt bulunamadı.</td>
                  </tr>
                ) : (
                  filtered.map((row) => (
                    <tr key={row.deliveryId} className="hover:bg-slate-50">
                      <td className="px-4 py-3.5 font-semibold tabular-nums text-slate-900">#{row.deliveryId}</td>
                      <td className="px-4 py-3">
                        {row.producer ? `${row.producer.firstName} ${row.producer.lastName}` : `#${row.producerId}`}
                      </td>
                      <td className="px-4 py-3">{row.quality?.qualityName ?? "-"}</td>
                      <td className="px-4 py-3.5 font-medium tabular-nums text-slate-900">{Number(row.netWeight).toLocaleString("tr-TR")}</td>
                      <td className="px-4 py-3.5 font-semibold tabular-nums text-slate-900">{Number(row.totalAmount).toLocaleString("tr-TR")}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-full border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-900">
                          {row.status}
                        </span>
                      </td>
                      <td className="flex flex-wrap gap-2 px-4 py-3">
                        {canSetQuality && row.status !== "IptalEdildi" && (
                      <button
                        type="button"
                        onClick={() => openQualityModal(row)}
                        className="rounded border border-amber-400 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        Kalite Ata
                      </button>
                    )}
                    {canCreateOrEditDraft && EDITABLE_STATUSES.has(row.status) && (
                          <button
                            onClick={() => openEditModal(row)}
                            className="rounded border border-slate-300 px-2.5 py-1 text-xs hover:bg-slate-100"
                          >
                            Düzenle
                          </button>
                        )}
                        {canApproveOrCancel && APPROVABLE_STATUSES.has(row.status) && (
                          <button
                            onClick={() => handleApprove(row.deliveryId)}
                            className="rounded bg-emerald-700 px-2.5 py-1 text-xs text-white hover:bg-emerald-800"
                          >
                            Onayla
                          </button>
                        )}
                        {canApproveOrCancel && row.status !== "IptalEdildi" && (
                          <button
                            onClick={() => handleCancel(row.deliveryId)}
                            className="rounded bg-red-600 px-2.5 py-1 text-xs text-white hover:bg-red-700"
                          >
                            İptal Et
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </main>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl"
          >
            <h2 className="text-lg font-bold">
              {editingId ? `Teslimat #${editingId} Düzenle` : "Yeni Teslimat Kaydı"}
            </h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Üretici</label>
              <select
                value={producerId}
                onChange={(e) => setProducerId(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
              >
                {producers.map((p) => (
                  <option key={p.producerId} value={p.producerId}>
                    {p.firstName} {p.lastName}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Brüt (kg)</label>
                <input
                  type="number"
                  step="0.001"
                  value={grossWeight}
                  onChange={(e) => setGrossWeight(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Dara (kg)</label>
                <input
                  type="number"
                  step="0.001"
                  value={tareWeight}
                  onChange={(e) => setTareWeight(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
                />
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
              Ön İzleme Net (Sunucu hesaplar): <strong>{netPreview.toFixed(3)} kg</strong>
            </div>
            {canSetQuality && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Kalite Sınıfı</label>
                <select
                  value={qualityId}
                  onChange={(e) => setQualityId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
                >
                  <option value="">Seçilmedi</option>
                  {qualityClasses.map((q) => (
                    <option key={q.qualityId} value={q.qualityId}>
                      {q.qualityName}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={modalApproveQuality}
                onChange={(e) => setModalApproveQuality(e.target.checked)}
                className="rounded border-slate-300"
              />
              KaliteOnaylandi durumuna geçir (Onay için hazırla)
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {submitting ? "Kaydediliyor..." : "Kaydet"}
              </button>
            </div>
          </form>
        </div>
      )}

      {qualityModalRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleSaveQuality}
            className="w-full max-w-sm space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl"
          >
            <h2 className="text-lg font-bold text-slate-900">
              Kalite Sınıfı Ata — #{qualityModalRow.deliveryId}
            </h2>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Kalite Sınıfı</label>
              <select
                value={modalQualityId}
                onChange={(e) => setModalQualityId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
              >
                <option value="">Seçilmedi</option>
                {qualityClasses.map((q) => (
                  <option key={q.qualityId} value={q.qualityId}>
                    {q.qualityName}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={modalApproveQuality}
                onChange={(e) => setModalApproveQuality(e.target.checked)}
                className="rounded border-slate-300"
              />
              KaliteOnaylandi durumuna geçir (Onay için hazırla)
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQualityModalRow(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {submitting ? "Kaydediliyor..." : "Kaydet"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}