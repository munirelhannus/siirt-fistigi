"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Home,
  Users,
  Wallet,
  CheckCircle2,
  TrendingUp,
  CreditCard,
  Warehouse,
  BarChart3,
  UserCog,
  Settings,
  X,
} from "lucide-react";
import { ROLE_NAV_ACCESS, RoleName } from "./types";

interface SidebarProps {
  role: RoleName;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeKey: string;
  onBlockedNav: (label: string) => void;
}

const NAV_ITEMS = [
  { key: "dashboard", label: "Ana Sayfa", href: "/dashboard", icon: Home },
  { key: "producers", label: "Üretici Yönetimi", href: "/dashboard/producers", icon: Users },
  { key: "deliveries", label: "Teslimat İşlemleri", href: "/dashboard/deliveries", icon: Wallet },
  { key: "quality", label: "Kalite Yönetimi", href: "/dashboard?section=quality", icon: CheckCircle2 },
  { key: "pricing", label: "Fiyat Yönetimi", href: "/dashboard?section=pricing", icon: TrendingUp },
  { key: "payments", label: "Ödeme İşlemleri", href: "/dashboard?section=payments", icon: CreditCard },
  { key: "warehouse", label: "Depo ve Stok", href: "/dashboard?section=warehouse", icon: Warehouse },
  { key: "reports", label: "Raporlar", href: "/dashboard?section=reports", icon: BarChart3 },
  { key: "users", label: "Kullanıcı Yönetimi", href: "/dashboard?section=users", icon: UserCog },
  { key: "settings", label: "Ayarlar", href: "/dashboard?section=settings", icon: Settings },
];

export function Sidebar({ role, mobileOpen, onCloseMobile, activeKey, onBlockedNav }: SidebarProps) {
  const [sidebarImgOk, setSidebarImgOk] = useState(true);
  const [logoImgOk, setLogoImgOk] = useState(true);

  const content = (
    <aside className="flex h-full w-64 flex-col bg-[#083D22] text-white select-none">
      <div className="flex items-center justify-between px-5 pt-5 pb-3">
        <div className="flex flex-col items-center w-full text-center">
          <div className="mb-1.5 flex h-24 w-28 items-center justify-center">
            {logoImgOk ? (
              <img
                src="/images/logo.png"
                alt="Siirt Fıstığı Logo"
                onError={() => setLogoImgOk(false)}
                className="max-h-24 w-auto object-contain drop-shadow-md"
              />
            ) : (
              <span className="text-3xl" aria-hidden="true">🌿</span>
            )}
          </div>
          <div className="text-lg font-bold tracking-wide text-[#F4F8F5]">Siirt Fıstığı</div>
          <div className="text-xs text-[#B7D7C4]">Yönetim Sistemi</div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded p-1 text-white/80 hover:bg-white/10"
          aria-label="Menüyü kapat"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="space-y-0.5 px-3 overflow-y-auto">
        {NAV_ITEMS.filter((item) => (ROLE_NAV_ACCESS[item.key] ?? []).includes(role)).map((item) => {
          const Icon = item.icon;
          const allowed = ROLE_NAV_ACCESS[item.key]?.includes(role) ?? false;
          const isActive = activeKey === item.key;

          if (!allowed) {
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onBlockedNav(item.label)}
                title="Bu bölüm için yetkiniz bulunmuyor"
                className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2 text-left text-sm text-white/40 hover:bg-white/5 cursor-not-allowed"
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          }

          return (
            <Link
              key={item.key}
              href={item.href}
              onClick={onCloseMobile}
              className={`flex items-center gap-3 rounded-lg px-3.5 py-2 text-sm transition ${
                isActive
                  ? "bg-[#1B6B3B] font-semibold text-white shadow-sm"
                  : "text-[#D4E8DC] hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="px-3 pt-3 pb-4">
        <div className="relative h-28 w-full overflow-hidden rounded-xl bg-gradient-to-t from-[#052414] via-[#0E4629]/70 to-[#2C5E3B]/40 p-3 flex flex-col justify-end border border-white/10">
          {sidebarImgOk && (
            <img
              src="/images/siirt-sidebar.jpg"
              alt="Siirt Fıstığı"
              onError={() => setSidebarImgOk(false)}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-65"
            />
          )}
          <div className="relative z-10">
            <div className="font-serif italic text-lg leading-tight text-white">Siirt Fıstığı</div>
            <div className="text-[11px] text-[#CBE3D5]">Bölgenin Değeri...</div>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block shrink-0">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={onCloseMobile} />
          <div className="relative z-10 flex h-full">{content}</div>
        </div>
      )}
    </>
  );
}