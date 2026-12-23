"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Lock, User, Sprout, Eye, EyeOff } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [logoOk, setLogoOk] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Giriş başarısız.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#F2F7F4] via-[#E8F2EC] to-[#DCEBE2] p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#D4E3DA] bg-white p-8 shadow-lg shadow-[#083D22]/10">
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="mb-3 flex h-20 w-24 items-center justify-center rounded-2xl border border-[#E2ECE6] bg-[#F6FAF7] p-2">
            {logoOk ? (
              <img
                src="/images/logo.png"
                alt="Siirt Fıstığı Logo"
                onError={() => setLogoOk(false)}
                className="max-h-16 w-auto object-contain"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0E6B3A] text-white">
                <Sprout className="h-7 w-7" />
              </div>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#083D22]">Siirt Fıstığı</h1>
          <p className="mt-1 text-sm font-medium text-[#566B5F]">
            Yönetim ve Operasyon Paneli
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#14261C]">
              Kullanıcı Adı
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E6B5A]" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                className="w-full rounded-xl border border-[#C6D8CD] bg-white py-2.5 pl-10 pr-3 text-sm font-medium text-[#14261C] placeholder:text-[#7B8E83] focus:border-[#0E6B3A] focus:outline-none focus:ring-2 focus:ring-[#0E6B3A]/20"
                placeholder="yonetici"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#14261C]">
              Şifre
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E6B5A]" />
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="w-full rounded-xl border border-[#C6D8CD] bg-white py-2.5 pl-10 pr-10 text-sm font-medium text-[#14261C] placeholder:text-[#7B8E83] focus:border-[#0E6B3A] focus:outline-none focus:ring-2 focus:ring-[#0E6B3A]/20"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4E6B5A] hover:text-[#083D22]"
                aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#0E6B3A] py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#083D22] disabled:opacity-50"
          >
            {loading ? "Giriş yapılıyor..." : "Giriş Yap"}
          </button>
        </form>
      </div>
    </main>
  );
}