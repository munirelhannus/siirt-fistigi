"use client";

import { useEffect, useState } from "react";
import { Users, RefreshCw, ShieldCheck } from "lucide-react";

type UserRow = {
  userId: number;
  username: string;
  fullName: string;
  role: string;
  isActive: boolean;
  createdAt: string;
};

export function UsersClient({ userRole }: { userRole?: string }) {
  const isAdmin = userRole === "Yonetici";
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/users", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Kullanıcılar alınamadı.");
      setUsers(Array.isArray(data?.users) ? data.users : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bilinmeyen hata");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleToggleActive(user: UserRow) {
    setBusyId(user.userId);
    setError(null);
    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.userId, isActive: !user.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "İşlem başarısız.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Hata oluştu.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2ECE6] bg-white p-5">
        <div>
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#0E6B3A]" />
            <h2 className="text-lg font-bold text-[#14261C]">Kullanıcı Yönetimi</h2>
          </div>
          <p className="mt-1 text-xs text-[#68786F]">
            Sistem kullanıcıları, roller ve hesap durumları (kayıt silme yapılmaz, pasif/aktif kontrolü uygulanır).
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4E2DA] bg-white px-3 py-2 text-xs font-semibold text-[#14261C] hover:bg-[#F5F8F6]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Yenile
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-[#E2ECE6] bg-white p-5">
        {loading ? (
          <p className="py-6 text-center text-xs text-[#68786F]">Yükleniyor...</p>
        ) : users.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#68786F]">Kullanıcı kaydı bulunamadı.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8EFEA] text-[#68786F]">
                  <th className="py-2.5 pr-3">ID</th>
                  <th className="py-2.5 px-3">Ad Soyad</th>
                  <th className="py-2.5 px-3">Kullanıcı Adı</th>
                  <th className="py-2.5 px-3">Rol</th>
                  <th className="py-2.5 px-3">Durum</th>
                  <th className="py-2.5 pl-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F4F2]">
                {users.map((u) => (
                  <tr key={u.userId} className="hover:bg-[#F8FAF9]">
                    <td className="py-3 pr-3 text-[#68786F]">#{u.userId}</td>
                    <td className="py-3 px-3 font-semibold text-[#14261C]">{u.fullName}</td>
                    <td className="py-3 px-3 text-[#3F5A4A]">{u.username}</td>
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF5F0] px-2.5 py-0.5 text-[11px] font-medium text-[#0E6B3A]">
                        <ShieldCheck className="h-3 w-3" />
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={
                          u.isActive
                            ? "rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"
                            : "rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700"
                        }
                      >
                        {u.isActive ? "Aktif" : "Pasif"}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {isAdmin ? (
                        <button
                          type="button"
                          disabled={busyId === u.userId}
                          onClick={() => handleToggleActive(u)}
                          className="rounded-lg border border-[#D4E2DA] px-2.5 py-1 text-[11px] font-semibold text-[#14261C] hover:bg-[#F5F8F6] disabled:opacity-60"
                        >
                          {u.isActive ? "Pasif Yap" : "Aktif Yap"}
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#8A9A92]">Yetki yok</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
