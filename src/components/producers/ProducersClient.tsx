"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  UserPlus,
  Edit3,
  Eye,
  X,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
} from "lucide-react";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { ROLE_NAV_ACCESS, SessionUser } from "@/components/dashboard/types";

interface ProducerRecord {
  producerId: number;
  firstName: string;
  lastName: string;
  nationalId: string;
  phone?: string | null;
  address?: string | null;
  bankAccount?: string | null;
  status: "Aktif" | "Pasif" | string;
}

const WRITE_ROLES = new Set(["Yonetici"]);

export function ProducersClient({ initialUser }: { initialUser: SessionUser }) {
  const role = initialUser.role;
  const canRead = ROLE_NAV_ACCESS.producers.includes(role);
  const canWrite = WRITE_ROLES.has(role);

  const [producers, setProducers] = useState<ProducerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"Tümü" | "Aktif" | "Pasif">("Tümü");
  const [mobileOpen, setMobileOpen] = useState(false);

  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [detailItem, setDetailItem] = useState<ProducerRecord | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    nationalId: "",
    phone: "",
    address: "",
    bankAccount: "",
    status: "Aktif" as "Aktif" | "Pasif",
  });

    const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    window.location.href = "/login";
  };  const notify = (type: "ok" | "err", text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback((prev) => (prev?.text === text ? null : prev)), 4000);
  };

  const loadProducers = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (statusFilter !== "Tümü") params.set("status", statusFilter);

      const res = await fetch(`/api/producers?${params.toString()}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Listeleme hatası (${res.status})`);
      }
      setProducers(Array.isArray(data.producers) ? data.producers : []);
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Veriler yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, [canRead, search, statusFilter]);

  useEffect(() => {
    loadProducers();
  }, [loadProducers]);

  const counts = useMemo(() => {
    const total = producers.length;
    const aktif = producers.filter((p) => p.status === "Aktif").length;
    const pasif = producers.filter((p) => p.status === "Pasif").length;
    return { total, aktif, pasif };
  }, [producers]);

  const openCreate = () => {
    if (!canWrite) return;
    setEditingId(null);
    setFormError(null);
    setForm({ firstName: "", lastName: "", nationalId: "", phone: "", address: "", bankAccount: "", status: "Aktif" });
    setModalOpen(true);
  };

  const openEdit = (p: ProducerRecord) => {
    if (!canWrite) return;
    setEditingId(p.producerId);
    setFormError(null);
    setForm({
      firstName: p.firstName,
      lastName: p.lastName,
      nationalId: p.nationalId,
      phone: p.phone ?? "",
      address: p.address ?? "",
      bankAccount: p.bankAccount ?? "",
      status: p.status === "Pasif" ? "Pasif" : "Aktif",
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;

    const cleanTc = form.nationalId.replace(/\D/g, "");
    if (!form.firstName.trim() || !form.lastName.trim()) {
      setFormError("Ad ve soyad alanları zorunludur.");
      return;
    }
    if (!/^\d{11}$/.test(cleanTc)) {
      setFormError("TC Kimlik No tam 11 rakam olmalıdır.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const url = editingId ? `/api/producers/${editingId}` : "/api/producers";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, nationalId: cleanTc }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || "İşlem başarısız.");
        return;
      }
      setModalOpen(false);
      notify("ok", editingId ? "Üretici bilgileri güncellendi." : "Yeni üretici kaydedildi.");
      await loadProducers();
    } catch {
      setFormError("Sunucu ile bağlantı kurulamadı.");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (p: ProducerRecord) => {
    if (!canWrite) return;
    const nextStatus = p.status === "Aktif" ? "Pasif" : "Aktif";
    try {
      const res = await fetch(`/api/producers/${p.producerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify("err", data.error || "Durum güncellenemedi.");
        return;
      }
      notify("ok", `Durum ${nextStatus} olarak güncellendi.`);
      await loadProducers();
    } catch {
      notify("err", "Durum güncellenirken hata oluştu.");
    }
  };

  if (!canRead) {
    return (
      <div className="min-h-screen flex bg-[#F4F6F5] text-[#14261C]">
        <Sidebar
          role={role}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
          activeKey="producers"
          onBlockedNav={(label) => notify("err", `${label} için yetkiniz bulunmuyor.`)}
        />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md rounded-2xl bg-white p-6 border border-red-200 text-center space-y-3 shadow-sm">
            <ShieldAlert className="h-10 w-10 text-red-600 mx-auto" />
            <h1 className="text-lg font-bold text-[#14261C]">Erişim Engellendi</h1>
            <p className="text-sm text-[#5A6B62]">
              <strong>{role}</strong> rolü Üretici Yönetimi sayfasına erişemez.
            </p>
            <Link
              href="/dashboard"
              className="inline-flex rounded-lg bg-[#0E6B3A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#094D29]"
            >
              Ana Sayfaya Dön
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F4F6F5] text-[#14261C]">
      <Sidebar
        role={role}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        activeKey="producers"
        onBlockedNav={(label) => notify("err", `${label} için yetkiniz bulunmuyor.`)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 bg-white px-4 lg:px-6 border-b border-[#E6ECE8]">
          <div>
            <h1 className="text-lg font-extrabold text-[#123A24]">Üretici Yönetimi</h1>
            <p className="text-xs text-[#68786F]">DOC-01 mükerrer kayıt korumalı üretici listesi</p>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={handleLogout} className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100">Çıkış Yap</button>            <span className="rounded-full bg-[#E6F4EC] px-3 py-1 text-xs font-semibold text-[#146C3C]">
              {initialUser.fullName} ({role})
            </span>
            {canWrite && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E6B3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#094D29]"
              >
                <UserPlus className="h-4 w-4" /> Yeni Üretici
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 space-y-4 max-w-[1440px] w-full mx-auto">
          {feedback && (
            <div
              className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium ${
                feedback.type === "ok"
                  ? "bg-[#E2F3E9] text-[#125C33] border border-[#B9E2C9]"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {feedback.type === "ok" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-[#E6F4EC] p-4 border border-black/5">
              <div className="text-xs text-[#4A5D52]">Toplam Üretici</div>
              <div className="text-2xl font-extrabold text-[#146C3C]">{counts.total}</div>
            </div>
            <div className="rounded-2xl bg-[#E5F4EB] p-4 border border-black/5">
              <div className="text-xs text-[#4A5D52]">Aktif Üretici</div>
              <div className="text-2xl font-extrabold text-[#116A39]">{counts.aktif}</div>
            </div>
            <div className="rounded-2xl bg-[#FDF2DF] p-4 border border-black/5">
              <div className="text-xs text-[#4A5D52]">Pasif Üretici</div>
              <div className="text-2xl font-extrabold text-[#A86A14]">{counts.pasif}</div>
            </div>
          </section>

          <section className="rounded-2xl bg-white p-4 shadow-sm border border-[#E6ECE8] flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="h-4 w-4 text-[#7A8A82] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ad, soyad, TC No veya telefon ara..."
                className="w-full rounded-full bg-[#F1F4F2] pl-9 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6B3A]/30"
              />
            </div>

            <div className="flex items-center gap-2">
              {(["Tümü", "Aktif", "Pasif"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    statusFilter === st
                      ? "bg-[#0E6B3A] text-white"
                      : "bg-[#F1F4F2] text-[#4A5D52] hover:bg-[#E4EAE6]"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-sm border border-[#E6ECE8] overflow-x-auto">
            {loading ? (
              <div className="py-8 text-center text-sm text-[#68786F]">Yükleniyor...</div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E6ECE8] text-xs font-semibold text-[#5A6B62]">
                    <th className="py-2.5 pr-3">ID</th>
                    <th className="py-2.5 px-3">Ad Soyad</th>
                    <th className="py-2.5 px-3">TC Kimlik No</th>
                    <th className="py-2.5 px-3">Telefon</th>
                    <th className="py-2.5 px-3">Durum</th>
                    <th className="py-2.5 pl-3 text-right">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F4F2]">
                  {producers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-[#68786F]">
                        Kayıtlı üretici bulunamadı.
                      </td>
                    </tr>
                  ) : (
                    producers.map((p) => (
                      <tr key={p.producerId} className="hover:bg-[#F8FAF9]">
                        <td className="py-2.5 pr-3 font-medium">#{p.producerId}</td>
                        <td className="py-2.5 px-3 font-semibold">
                          {p.firstName} {p.lastName}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-xs">{p.nationalId}</td>
                        <td className="py-2.5 px-3 text-[#5A6B62]">{p.phone || "-"}</td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            disabled={!canWrite}
                            onClick={() => toggleStatus(p)}
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              p.status === "Aktif"
                                ? "bg-[#E2F3E9] text-[#156C3C]"
                                : "bg-[#FDF0D5] text-[#A46710]"
                            } ${canWrite ? "cursor-pointer hover:opacity-80" : "cursor-default"}`}
                          >
                            {p.status}
                          </button>
                        </td>
                        <td className="py-2.5 pl-3 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailItem(p)}
                            className="inline-flex items-center gap-1 rounded-md bg-[#F1F4F2] px-2.5 py-1 text-xs font-semibold text-[#14261C] hover:bg-[#E3EAE6]"
                          >
                            <Eye className="h-3.5 w-3.5" /> Detay
                          </button>
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="inline-flex items-center gap-1 rounded-md bg-[#E6F4EC] px-2.5 py-1 text-xs font-semibold text-[#0E6B3A] hover:bg-[#D5ECDF]"
                            >
                              <Edit3 className="h-3.5 w-3.5" /> Düzenle
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </section>
        </main>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl border border-[#E6ECE8] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#14261C]">
                {editingId ? "Üretici Düzenle" : "Yeni Üretici Kaydı"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#68786F]">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Ad *</label>
                  <input
                    required
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                    className="w-full rounded-lg border border-[#D4DFD9] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Soyad *</label>
                  <input
                    required
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                    className="w-full rounded-lg border border-[#D4DFD9] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">TC Kimlik No (11 hane) *</label>
                  <input
                    required
                    maxLength={11}
                    value={form.nationalId}
                    onChange={(e) => setForm({ ...form, nationalId: e.target.value })}
                    className="w-full rounded-lg border border-[#D4DFD9] px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Telefon *</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-lg border border-[#D4DFD9] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">IBAN</label>
                <input
                  value={form.bankAccount}
                  onChange={(e) => setForm({ ...form, bankAccount: e.target.value })}
                  className="w-full rounded-lg border border-[#D4DFD9] px-3 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Adres</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded-lg border border-[#D4DFD9] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Durum</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as "Aktif" | "Pasif" })}
                  className="w-full rounded-lg border border-[#D4DFD9] px-3 py-2 text-sm"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Pasif">Pasif</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg bg-[#F1F4F2] px-4 py-2 text-xs font-semibold text-[#4A5D52]"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#0E6B3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#094D29] disabled:opacity-50"
                >
                  {submitting ? "Kaydediliyor..." : "Kaydet"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-[#E6ECE8] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#14261C]">Üretici Detayı</h2>
              <button type="button" onClick={() => setDetailItem(null)} className="p-1 text-[#68786F]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="text-sm space-y-1.5">
              <div><strong>Ad Soyad:</strong> {detailItem.firstName} {detailItem.lastName}</div>
              <div><strong>TC Kimlik No:</strong> <span className="font-mono">{detailItem.nationalId}</span></div>
              <div><strong>Telefon:</strong> {detailItem.phone || "-"}</div>
              <div><strong>IBAN:</strong> <span className="font-mono">{detailItem.bankAccount || "-"}</span></div>
              <div><strong>Adres:</strong> {detailItem.address || "-"}</div>
              <div><strong>Durum:</strong> {detailItem.status}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}