"use client";
import React, { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faUbuntu } from "@fortawesome/free-brands-svg-icons";
import {
  faBars,
  faBuildingColumns,
  faBullhorn,
  faCalendarDays,
  faChair,
  faCheckCircle,
  faChevronDown,
  faCircleInfo,
  faClipboardCheck,
  faCog,
  faDatabase,
  faDownload,
  faEarth,
  faExclamationCircle,
  faFileAlt,
  faFileInvoice,
  faFileInvoiceDollar,
  faHandsHelping,
  faImage,
  faImages,
  faMagnifyingGlass,
  faMoneyBillTransfer,
  faNewspaper,
  faPenNib,
  faRightLeft,
  faScroll,
  faSitemap,
  faSyncAlt,
  faTimes,
  faTowerBroadcast,
  faUser,
  faUserGraduate,
  faUserPen,
  faUsers,
  faWallet,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import GlobalApi from "@/app/_utils/GlobalApi";

// EDITOR hanya mendapat menu Kontributor + Berita (mengikuti matriks Home).
const ANGGOTA = ["USER", "ADMIN", "SUPERADMIN"];
const STAFF = ["ADMIN", "SUPERADMIN"];
const ADMIN_ONLY = ["ADMIN", "SUPERADMIN"];
const SUPER_ONLY = ["SUPERADMIN"];
// Menu pribadi anggota: milik USER, tetapi SUPERADMIN tetap melihat semuanya.
const PRIBADI = ["USER", "SUPERADMIN"];

// Struktur menu mengikuti kategori "Layanan & Fitur Sanduka" di halaman Home.
const menuGroups = [
  {
    id: "layanan",
    label: "Layanan",
    icon: faHandsHelping,
    accent: "from-rose-500 to-orange-500",
    items: [
      {
        label: "Lapor",
        href: "/lapor",
        icon: faBullhorn,
        color: "text-rose-600",
        tag: "Wajib",
        keywords: "lapor duka cita santunan",
        roles: ANGGOTA,
      },
      {
        label: "Pengaduan",
        href: "/pengaduan",
        icon: faExclamationCircle,
        color: "text-rose-600",
        keywords: "pengaduan keluhan",
        roles: ANGGOTA,
        badge: "pengaduan",
      },
      {
        label: "Sinkronisasi",
        href: "/singkron-data",
        icon: faSyncAlt,
        color: "text-amber-600",
        keywords: "sinkron data daspen kta excel",
        roles: STAFF,
      },
      {
        label: "Sinkronisasi Daspen",
        href: "/sinkron-daspen",
        icon: faSyncAlt,
        color: "text-violet-600",
        keywords: "sinkron daspen online sanduka kategori nominal sumbangan",
        roles: STAFF,
      },
      {
        label: "Rekap Meninggal",
        href: "/rekap-meninggal",
        icon: faFileInvoice,
        color: "text-purple-600",
        keywords: "rekap meninggal duka",
        roles: STAFF,
      },
      {
        label: "Statistik",
        href: "/statistik",
        icon: faFileAlt,
        color: "text-teal-600",
        keywords: "statistik grafik",
        roles: STAFF,
      },
      {
        label: "Tour & Travel",
        href: "/biro-perjalanan/create-paket",
        icon: faEarth,
        color: "text-blue-600",
        keywords: "tour travel paket perjalanan",
        roles: SUPER_ONLY,
      },
    ],
  },
  {
    id: "anggota",
    label: "Keanggotaan",
    icon: faUsers,
    accent: "from-blue-500 to-indigo-500",
    items: [
      {
        label: "Data Anggota",
        href: "/anggota/data-anggota",
        icon: faUsers,
        color: "text-blue-600",
        keywords: "data anggota kta",
        roles: ANGGOTA,
      },
      {
        label: "Status Anggota",
        href: "/anggota/status-anggota",
        icon: faUserGraduate,
        color: "text-indigo-600",
        keywords: "status anggota aktif",
        roles: STAFF,
      },
      {
        label: "Verifikasi",
        href: "/verifikasi-anggota-mutasi",
        icon: faCheckCircle,
        color: "text-teal-600",
        keywords: "verifikasi mutasi anggota",
        roles: STAFF,
      },
      {
        label: "Teman Unit",
        href: "/teman-unit-kerja",
        icon: faUsers,
        color: "text-teal-600",
        keywords: "teman unit kerja",
        roles: ANGGOTA,
      },
      {
        label: "History data",
        href: "/history-data",
        icon: faDatabase,
        color: "text-emerald-600",
        keywords: "history riwayat data",
        roles: ANGGOTA,
      },
      {
        label: "Pensiun",
        href: "/pensiun",
        icon: faChair,
        color: "text-rose-500",
        keywords: "pensiun tmt",
        roles: STAFF,
      },
      {
        label: "Data Ranting",
        href: "/ranting/data",
        icon: faSitemap,
        color: "text-blue-600",
        keywords: "ranting sitemap",
        roles: STAFF,
      },
    ],
  },
  {
    id: "keuangan",
    label: "Keuangan",
    icon: faWallet,
    accent: "from-emerald-500 to-teal-500",
    items: [
      {
        label: "Keuangan New",
        href: "/keuangan-new",
        icon: faMoneyBillTransfer,
        color: "text-emerald-600",
        keywords: "keuangan baru kas",
        roles: STAFF,
      },
      {
        label: "Keuangan",
        href: "/keuangan/home",
        icon: faWallet,
        color: "text-lime-600",
        keywords: "keuangan lama kas",
        roles: STAFF,
      },
      {
        label: "Rekap By Nominal",
        href: "/anggota/rekap-anggota",
        icon: faUbuntu,
        color: "text-slate-600",
        keywords: "rekap nominal iuran",
        roles: STAFF,
      },
      {
        label: "Transaksi Bank",
        href: "/transaksi-bank",
        icon: faMoneyBillTransfer,
        color: "text-emerald-600",
        keywords: "transaksi bank mutasi rekening",
        roles: STAFF,
      },
    ],
  },
  {
    id: "informasi",
    label: "Informasi",
    icon: faCircleInfo,
    accent: "from-violet-500 to-purple-500",
    items: [
      {
        label: "Berita",
        href: "/berita/view-berita",
        icon: faNewspaper,
        color: "text-purple-600",
        keywords: "berita kabar artikel",
        roles: ["EDITOR", "SUPERADMIN"],
      },
      {
        label: "Kontributor",
        href: "/berita/create-berita",
        icon: faPenNib,
        color: "text-amber-600",
        keywords: "kontributor tulis berita",
        roles: [...ANGGOTA, "EDITOR"],
      },
      {
        label: "Galeri",
        href: "/galeri",
        icon: faImage,
        color: "text-emerald-600",
        keywords: "galeri foto",
        roles: SUPER_ONLY,
      },
      {
        label: "Lembaga",
        href: "/lembaga",
        icon: faBuildingColumns,
        color: "text-emerald-600",
        keywords: "lembaga organisasi",
        roles: ADMIN_ONLY,
      },
      {
        label: "LIVE",
        href: "/live-link",
        icon: faTowerBroadcast,
        color: "text-rose-600",
        keywords: "live streaming link",
        roles: SUPER_ONLY,
      },
      {
        label: "Running Text",
        href: "/running-text",
        icon: faScroll,
        color: "text-indigo-600",
        keywords: "running text pengumuman",
        roles: SUPER_ONLY,
      },
      {
        label: "Ketentuan",
        href: "/ketentuan",
        icon: faClipboardCheck,
        color: "text-teal-600",
        keywords: "ketentuan syarat",
        roles: ANGGOTA,
      },
      {
        label: "Bantuan",
        href: "/bantuan",
        icon: faHandsHelping,
        color: "text-purple-600",
        keywords: "bantuan panduan",
        roles: ANGGOTA,
      },
      {
        label: "AI Knowledge",
        href: "/pengaturan/ai-knowledge",
        icon: faCog,
        color: "text-teal-600",
        keywords: "ai knowledge basis pengetahuan",
        roles: SUPER_ONLY,
      },
    ],
  },
  {
    id: "event",
    label: "Event",
    icon: faCalendarDays,
    accent: "from-amber-500 to-yellow-500",
    items: [
      {
        label: "Rekap Event",
        href: "/event/data-event",
        icon: faCalendarDays,
        color: "text-teal-600",
        keywords: "event rekap kegiatan",
        roles: [...STAFF, "PANITIA"],
      },
    ],
  },
  {
    id: "pengaturan",
    label: "Pengaturan",
    icon: faCog,
    accent: "from-slate-500 to-slate-700",
    items: [
      {
        label: "User",
        href: "/pengaturan/user",
        icon: faUsers,
        color: "text-slate-600",
        keywords: "user admin akun",
        roles: SUPER_ONLY,
      },
      {
        label: "Backup Data",
        href: "/pengaturan/backup-data",
        icon: faDatabase,
        color: "text-green-600",
        keywords: "backup data excel",
        roles: SUPER_ONLY,
      },
      {
        label: "Download",
        href: "/pengaturan/download",
        icon: faDownload,
        color: "text-slate-700",
        keywords: "download build jar database backup",
        roles: SUPER_ONLY,
      },
    ],
  },
];

const bestMatchHref = (pathname, groups) => {
  if (!pathname) return null;
  let match = null;
  groups.forEach((group) => {
    group.items.forEach((item) => {
      const exact = pathname === item.href;
      const nested = pathname.startsWith(item.href + "/");
      if (exact || nested) {
        if (!match || item.href.length > match.length) {
          match = item.href;
        }
      }
    });
  });
  return match;
};

export default function Sidebar({ isSidebarOpen, toggleSidebar }) {
  const pathname = usePathname();
  const currentPath = pathname || "";
  const [role, setRole] = useState(null);
  const [newPengaduanCount, setNewPengaduanCount] = useState(0);
  const [userCabang, setUserCabang] = useState("");
  const [badgeVisible, setBadgeVisible] = useState(true);
  const [query, setQuery] = useState("");
  const [openGroups, setOpenGroups] = useState({});
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setRole(sessionStorage.getItem("role"));
    setUserCabang(sessionStorage.getItem("cabang") || "");
    try {
      const saved = JSON.parse(localStorage.getItem("sidebarGroups") || "{}");
      if (saved && typeof saved === "object") {
        setOpenGroups(saved);
      }
    } catch (error) {
      // abaikan data lokal yang rusak
    }
  }, []);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    setBadgeVisible(currentPath !== "/pengaduan");
  }, [currentPath]);

  const visibleGroups = useMemo(() => {
    if (!role) return [];
    return menuGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => item.roles.includes(role)),
      }))
      .filter((group) => group.items.length > 0);
  }, [role]);

  const activeHref = useMemo(
    () => bestMatchHref(currentPath, visibleGroups),
    [currentPath, visibleGroups],
  );

  const activeGroupId = useMemo(() => {
    const group = visibleGroups.find((item) =>
      item.items.some((menu) => menu.href === activeHref),
    );
    return group ? group.id : null;
  }, [activeHref, visibleGroups]);

  useEffect(() => {
    if (!role) return;
    setOpenGroups((prev) => {
      const next = { ...prev };
      let changed = false;
      const hasPreference = Object.keys(prev).length > 0;
      if (!hasPreference && visibleGroups[0]) {
        next[visibleGroups[0].id] = true;
        changed = true;
      }
      if (activeGroupId && !next[activeGroupId]) {
        next[activeGroupId] = true;
        changed = true;
      }
      return changed ? next : prev;
    });
  }, [role, activeGroupId, visibleGroups]);

  const fetchNewPengaduanCount = async () => {
    try {
      let cabang = null;
      if (role === "ADMIN") {
        cabang = userCabang;
      }
      const count = await GlobalApi.countNewPengaduan(1, cabang);
      setNewPengaduanCount(count);
    } catch (error) {
      console.error("Error fetching new pengaduan count:", error);
    }
  };

  useEffect(() => {
    if (role === "ADMIN" || role === "SUPERADMIN") {
      fetchNewPengaduanCount();
      const interval = setInterval(fetchNewPengaduanCount, 60000);
      return () => clearInterval(interval);
    }
  }, [role, userCabang]);

  const toggleGroup = (id) => {
    setOpenGroups((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem("sidebarGroups", JSON.stringify(next));
      } catch (error) {
        // abaikan kegagalan penyimpanan
      }
      return next;
    });
  };

  const keyword = query.trim().toLowerCase();

  const displayGroups = useMemo(() => {
    if (!keyword) return visibleGroups;
    return visibleGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) =>
          `${item.label} ${item.keywords || ""}`.toLowerCase().includes(keyword),
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [visibleGroups, keyword]);

  const totalItems = useMemo(
    () => visibleGroups.reduce((total, group) => total + group.items.length, 0),
    [visibleGroups],
  );

  const handleItemClick = (item) => {
    if (item.badge === "pengaduan") {
      setBadgeVisible(false);
    }
  };

  return (
    <div className="relative">
      {!isMobile && (
        <div>
          <button
            type="button"
            onClick={toggleSidebar}
            className="p-2 rounded-xl text-teal-100 hover:text-white hover:bg-white/15 transition-colors focus:outline-none fixed top-2 left-3 sm:left-4 z-50 cursor-pointer"
            aria-label={isSidebarOpen ? "Tutup Sidebar" : "Buka Sidebar"}
          >
            <FontAwesomeIcon
              icon={isSidebarOpen ? faTimes : faBars}
              size="lg"
              className="text-white drop-shadow-sm"
            />
          </button>
        </div>
      )}

      <aside
        className={`fixed top-0 left-0 w-64 min-h-screen bg-white/95 backdrop-blur-md border-r border-slate-200/80 shadow-2xl mt-14 transition-transform duration-300 ease-in-out ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        } flex flex-col z-40 overflow-hidden`}
      >
        {/* Brand */}
        <div className="relative overflow-hidden bg-gradient-to-br from-teal-900 via-teal-800 to-emerald-900 px-4 py-4 text-white">
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:14px_14px]" />
          <div className="absolute -top-10 -right-10 w-28 h-28 bg-emerald-400/20 rounded-full blur-2xl" />
          <div className="relative flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center backdrop-blur-sm shrink-0">
              <FontAwesomeIcon icon={faUbuntu} className="text-base" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold leading-tight tracking-wide">SANDUKA</p>
              <p className="text-[10px] text-teal-100/80 truncate">PGRI Kabupaten Jepara</p>
            </div>
            {role && (
              <span className="text-[9px] font-bold uppercase tracking-wide bg-white/15 border border-white/25 px-2 py-1 rounded-full shrink-0">
                {role}
              </span>
            )}
          </div>
        </div>

        {/* Pencarian menu */}
        <div className="px-3 py-3 border-b border-slate-100">
          <div className="relative">
            <FontAwesomeIcon
              icon={faMagnifyingGlass}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[11px]"
            />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari menu..."
              className="w-full pl-8 pr-8 py-2 rounded-xl bg-slate-100/80 border border-transparent focus:border-teal-300 focus:bg-white focus:ring-2 focus:ring-teal-100 text-xs font-medium text-slate-700 placeholder:text-slate-400 outline-none transition"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Hapus pencarian"
              >
                <FontAwesomeIcon icon={faXmark} className="text-xs" />
              </button>
            )}
          </div>
        </div>

        {/* Navigasi berkelompok */}
        <nav className="flex-1 min-h-0 overflow-y-auto px-2.5 py-3 max-h-[calc(100vh-13rem)] [scrollbar-width:thin]">
          {!role ? (
            <div className="space-y-2 px-1 py-2">
              {[0, 1, 2].map((row) => (
                <div
                  key={row}
                  className="h-9 rounded-xl bg-slate-100/80 animate-pulse"
                />
              ))}
            </div>
          ) : displayGroups.length === 0 ? (
            <div className="text-center px-3 py-8">
              <div className="w-10 h-10 mx-auto rounded-full bg-slate-100 flex items-center justify-center mb-2">
                <FontAwesomeIcon icon={faMagnifyingGlass} className="text-slate-400 text-sm" />
              </div>
              <p className="text-[11px] font-semibold text-slate-500">
                Menu &quot;{query}&quot; tidak ditemukan
              </p>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="mt-2 text-[11px] font-bold text-teal-700 hover:underline"
              >
                Reset pencarian
              </button>
            </div>
          ) : (
            <div className="space-y-1">
              {displayGroups.map((group) => {
                const isOpen = keyword ? true : Boolean(openGroups[group.id]);
                const groupHasBadge =
                  group.items.some((item) => item.badge === "pengaduan") &&
                  (role === "ADMIN" || role === "SUPERADMIN") &&
                  newPengaduanCount > 0 &&
                  badgeVisible;

                return (
                  <div key={group.id} className="rounded-xl">
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.id)}
                      aria-expanded={isOpen}
                      className="w-full flex items-center gap-2.5 px-2 py-2 rounded-xl hover:bg-slate-50 transition-colors group"
                    >
                      <span
                        className={`w-6 h-6 rounded-lg bg-gradient-to-br ${group.accent} text-white flex items-center justify-center shrink-0 shadow-sm`}
                      >
                        <FontAwesomeIcon icon={group.icon} className="text-[10px]" />
                      </span>
                      <span className="flex-1 text-left text-[10.5px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-slate-600 transition-colors">
                        {group.label}
                      </span>
                      {groupHasBadge && !isOpen && (
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                      )}
                      <span className="text-[9px] font-bold text-slate-300 bg-slate-50 rounded-full px-1.5 py-0.5">
                        {group.items.length}
                      </span>
                      <FontAwesomeIcon
                        icon={faChevronDown}
                        className={`text-[9px] text-slate-400 transition-transform duration-300 ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    <div
                      className={`overflow-hidden transition-all duration-300 ease-in-out ${
                        isOpen ? "max-h-[900px] opacity-100" : "max-h-0 opacity-0"
                      }`}
                    >
                      <div className="mt-0.5 mb-1 ml-3 pl-2.5 border-l border-slate-100 space-y-0.5">
                        {group.items.map((item) => {
                          const isActive = activeHref === item.href;
                          const showBadge =
                            item.badge === "pengaduan" &&
                            (role === "ADMIN" || role === "SUPERADMIN") &&
                            newPengaduanCount > 0 &&
                            badgeVisible;

                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              onClick={() => handleItemClick(item)}
                              className={`relative flex items-center gap-2.5 px-2.5 py-2 rounded-lg transition-all duration-200 group ${
                                isActive
                                  ? "bg-gradient-to-r from-teal-50 to-emerald-50 text-teal-900 ring-1 ring-teal-200/70 shadow-sm"
                                  : "text-slate-700 hover:bg-slate-50 hover:translate-x-0.5"
                              }`}
                            >
                              {isActive && (
                                <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-gradient-to-b from-teal-500 to-emerald-500" />
                              )}
                              <span
                                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                                  isActive
                                    ? "bg-white border-teal-200"
                                    : "bg-white border-slate-200/70 group-hover:border-slate-300"
                                }`}
                              >
                                <FontAwesomeIcon
                                  icon={item.icon}
                                  className={`${item.color} text-[12px] transition-transform duration-200 group-hover:scale-110`}
                                />
                              </span>
                              <span
                                className={`flex-1 truncate text-[12.5px] font-semibold ${
                                  isActive
                                    ? "text-teal-900"
                                    : "text-slate-700 group-hover:text-slate-900"
                                }`}
                              >
                                {item.label}
                              </span>
                              {item.tag && (
                                <span className="text-[8.5px] font-bold uppercase tracking-wide text-rose-600 bg-rose-50 border border-rose-100 rounded-full px-1.5 py-0.5">
                                  {item.tag}
                                </span>
                              )}
                              {showBadge && (
                                <span className="ml-auto bg-rose-600 text-white font-bold rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center text-[9px] ring-2 ring-white shadow-sm">
                                  {newPengaduanCount}
                                </span>
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </nav>

        {/* Footer */}
        <div className="border-t border-slate-100 px-4 py-3 space-y-1.5 text-[10px] font-semibold text-slate-400">
          <div className="flex items-center justify-between">
            <span>{totalItems} menu tersedia</span>
            <span className="flex items-center gap-1.5 text-emerald-600">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Online
            </span>
          </div>
          <div className="text-center text-slate-500">Sanduka ver.1.00</div>
        </div>
      </aside>
    </div>
  );
}
