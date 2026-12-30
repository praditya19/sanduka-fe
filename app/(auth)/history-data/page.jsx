"use client";
import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  FaHistory,
  FaSearch,
  FaPrint,
  FaFilter,
  FaMapMarkerAlt,
  FaCalendarAlt,
  FaClock,
  FaChevronDown,
  FaChevronLeft,
  FaChevronRight,
  FaAngleDoubleLeft,
  FaAngleDoubleRight,
  FaExchangeAlt,
  FaUserPlus,
  FaCheckCircle,
  FaEdit,
  FaSignOutAlt,
  FaTimes,
  FaUndoAlt,
  FaTrashAlt,
} from "react-icons/fa";
import { useRouter } from "next/navigation";
import HeaderMenu from "@/app/_components/HeaderMenu";
import HeaderMobile from "@/app/_components/HeaderMobile";
import Sidebar from "@/app/_components/Sidebar";
import { useAuth } from "@/app/AuthContext";
import GlobalApi from "@/app/_utils/GlobalApi";
import { ClipLoader } from "react-spinners";

const ITEMS_PER_PAGE = 10;

const BULAN_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const isRealValue = (v) =>
  typeof v === "string" && v.trim() !== "" && v.trim() !== "-";

const effectiveCabang = (item) =>
  (isRealValue(item.cabang_ke_2) ? item.cabang_ke_2 : item.cabang) || "-";

const sameText = (a, b) =>
  String(a || "").trim().toLowerCase() ===
  String(b || "").trim().toLowerCase();

const formatTanggal = (t) => {
  if (!t) return "-";
  const raw = String(t);
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (match) {
    const monthIndex = parseInt(match[2], 10) - 1;
    const monthLabel = MONTHS_SHORT[monthIndex] || match[2];
    return `${match[3]} ${monthLabel} ${match[1]}`;
  }
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return raw;
  return `${String(d.getDate()).padStart(2, "0")} ${
    MONTHS_SHORT[d.getMonth()]
  } ${d.getFullYear()}`;
};

const TYPE_STYLES = {
  pindah: {
    label: "Mutasi / Pindah",
    icon: FaExchangeAlt,
    badge: "bg-cyan-50 text-cyan-700 border-cyan-200",
    bar: "bg-cyan-500",
    borderL: "border-l-cyan-500",
    iconBg: "bg-gradient-to-br from-cyan-500 to-sky-600",
    title: "text-cyan-700",
  },
  masuk: {
    label: "Anggota Baru",
    icon: FaUserPlus,
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    bar: "bg-emerald-500",
    borderL: "border-l-emerald-500",
    iconBg: "bg-gradient-to-br from-emerald-500 to-teal-600",
    title: "text-emerald-700",
  },
  menunggu: {
    label: "Menunggu Verifikasi",
    icon: FaClock,
    badge: "bg-violet-50 text-violet-700 border-violet-200",
    bar: "bg-violet-500",
    borderL: "border-l-violet-500",
    iconBg: "bg-gradient-to-br from-violet-500 to-purple-600",
    title: "text-violet-700",
  },
  keluar: {
    label: "Keluar / Pensiun",
    icon: FaSignOutAlt,
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    bar: "bg-rose-500",
    borderL: "border-l-rose-500",
    iconBg: "bg-gradient-to-br from-rose-500 to-red-600",
    title: "text-rose-700",
  },
  verifikasi: {
    label: "Verifikasi",
    icon: FaCheckCircle,
    badge: "bg-blue-50 text-blue-700 border-blue-200",
    bar: "bg-blue-500",
    borderL: "border-l-blue-500",
    iconBg: "bg-gradient-to-br from-blue-500 to-indigo-600",
    title: "text-blue-700",
  },
  edit: {
    label: "Pembaruan Data",
    icon: FaEdit,
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    bar: "bg-amber-500",
    borderL: "border-l-amber-500",
    iconBg: "bg-gradient-to-br from-amber-500 to-orange-500",
    title: "text-amber-700",
  },
  hapus: {
    label: "Hapus Data",
    icon: FaTrashAlt,
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    bar: "bg-rose-500",
    borderL: "border-l-rose-500",
    iconBg: "bg-gradient-to-br from-rose-500 to-red-600",
    title: "text-rose-700",
  },
  lain: {
    label: "Riwayat",
    icon: FaHistory,
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    bar: "bg-slate-400",
    borderL: "border-l-slate-400",
    iconBg: "bg-gradient-to-br from-slate-500 to-slate-600",
    title: "text-slate-700",
  },
};

const getType = (item) => {
  const uraian = (item.uraian || "").toLowerCase();
  if (uraian.includes("hapus")) return "hapus";
  if (uraian.includes("pindah") || uraian.includes("mutasi")) return "pindah";
  if (uraian.includes("pensiun") || uraian.includes("keluar")) return "keluar";
  if (uraian.includes("menunggu verifikasi") || uraian.includes("menunggu"))
    return "menunggu";
  if (uraian.includes("menjadi anggota") || uraian.includes("anggota baru"))
    return "masuk";
  if (uraian.includes("verifikasi")) return "verifikasi";
  if (uraian.includes("aktivasi") || uraian.includes("diaktifkan"))
    return "verifikasi";
  if (uraian.includes("sinkron") || uraian.includes("batal"))
    return "edit";
  if (uraian.includes("edit") || uraian.includes("ubah")) return "edit";
  return "lain";
};

const splitMutationText = (text) => {
  if (!text) return null;
  const both = /^(.*?)\bdari\b(.*?)\bke\b(.*)$/i.exec(text);
  if (both) {
    return {
      prefix: both[1].trim(),
      from: both[2].trim(),
      to: both[3].trim(),
    };
  }
  const onlyFrom = /^(.*?)\bdari\b(.*)$/i.exec(text);
  if (onlyFrom) {
    return { prefix: onlyFrom[1].trim(), from: onlyFrom[2].trim(), to: null };
  }
  return null;
};

const MutationSentence = ({ text }) => {
  const parsed = splitMutationText(text);
  if (!isRealValue(text)) return null;
  if (!parsed) {
    return (
      <p className="break-words text-[13px] font-bold leading-relaxed text-slate-800 sm:text-sm">
        {text}
      </p>
    );
  }
  return (
    <p className="break-words text-[13px] font-bold leading-relaxed text-slate-800 sm:text-sm">
      {parsed.prefix && (
        <span className="font-extrabold text-slate-900">{parsed.prefix} </span>
      )}
      <span className="font-extrabold uppercase tracking-wide text-rose-600">
        dari
      </span>{" "}
      <span className="font-bold text-rose-700">{parsed.from}</span>
      {parsed.to && (
        <>
          {" "}
          <span className="font-extrabold uppercase tracking-wide text-emerald-600">
            ke
          </span>{" "}
          <span className="font-bold text-emerald-700">{parsed.to}</span>
        </>
      )}
    </p>
  );
};

const TypeBadge = ({ typeKey }) => {
  const style = TYPE_STYLES[typeKey] || TYPE_STYLES.lain;
  const TypeIcon = style.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${style.badge}`}
    >
      <TypeIcon className="text-[9px]" />
      {style.label}
    </span>
  );
};

const DropdownCabang = ({ options, selectedCabang, onChange, disabled }) => {
  const [query, setQuery] = useState("");
  const [filterQuery, setFilterQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    setQuery(selectedCabang || "");
  }, [selectedCabang]);

  const filteredOptions = [...(options || [])]
    .sort((a, b) =>
      String(a.kecamatan || "").localeCompare(String(b.kecamatan || ""), "id"),
    )
    .filter((o) =>
      String(o.kecamatan || "")
        .toLowerCase()
        .includes(filterQuery.toLowerCase()),
    );

  const displayValue = disabled ? selectedCabang || "" : query;

  return (
    <div className="relative w-full" ref={dropdownRef}>
      <FaMapMarkerAlt className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-[11px] text-slate-400" />
      <input
        type="text"
        className={`h-10 w-full truncate rounded-xl border border-slate-200 pl-8 pr-8 text-sm outline-none transition placeholder:text-slate-400 ${
          disabled
            ? "cursor-not-allowed bg-slate-100 text-slate-500"
            : "cursor-pointer bg-slate-50 text-slate-700 focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/20"
        }`}
        placeholder="Pilih Cabang"
        value={displayValue}
        readOnly
        disabled={disabled}
        onFocus={() => {
          if (!disabled) {
            setFilterQuery("");
            setShowDropdown(true);
          }
        }}
        onClick={() => {
          if (!disabled) {
            setFilterQuery("");
            setShowDropdown(true);
          }
        }}
      />
      <FaChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" />
      {showDropdown && !disabled && (
        <div className="absolute z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="border-b border-slate-100 p-2">
            <input
              type="text"
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/20"
              placeholder="Cari cabang..."
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              autoFocus
            />
          </div>
          <ul className="max-h-56 overflow-y-auto py-1">
            <li
              className="cursor-pointer px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-teal-50 hover:text-teal-700"
              onClick={() => {
                setQuery("");
                onChange("");
                setShowDropdown(false);
                setFilterQuery("");
              }}
            >
              Semua Cabang
            </li>
            {filteredOptions.length > 0 ? (
              filteredOptions.map((item) => (
                <li
                  key={item.id ?? item.kecamatan}
                  className="cursor-pointer px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-teal-50 hover:text-teal-700"
                  onClick={() => {
                    setQuery(item.kecamatan);
                    onChange(item.kecamatan);
                    setShowDropdown(false);
                    setFilterQuery("");
                  }}
                >
                  {item.kecamatan}
                </li>
              ))
            ) : (
              <li className="px-3 py-2 text-sm text-slate-400">
                Tidak ada hasil
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
};

const Pagination = ({ currentPage, totalPages, onPageChange }) => {
  const getVisiblePages = () => {
    const pages = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else if (currentPage <= 3) {
      for (let i = 1; i <= 5; i++) pages.push(i);
    } else if (currentPage >= totalPages - 2) {
      for (let i = totalPages - 4; i <= totalPages; i++) pages.push(i);
    } else {
      for (let i = currentPage - 2; i <= currentPage + 2; i++) pages.push(i);
    }
    return pages;
  };

  if (totalPages <= 1) return null;

  return (
    <div className="no-print mt-4 flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm sm:flex-row">
      <p className="text-xs text-slate-500 sm:text-sm">
        Halaman <span className="font-bold text-slate-800">{currentPage}</span>{" "}
        dari <span className="font-bold text-slate-800">{totalPages}</span>
      </p>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={currentPage === 1}
          aria-label="Halaman pertama"
          title="Halaman pertama"
          className="hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-600 shadow-sm transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200 disabled:hover:bg-white disabled:hover:text-slate-600 sm:inline-flex"
        >
          <FaAngleDoubleLeft />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(Math.max(currentPage - 1, 1))}
          disabled={currentPage === 1}
          aria-label="Halaman sebelumnya"
          title="Sebelumnya"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-600 shadow-sm transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200 disabled:hover:bg-white disabled:hover:text-slate-600"
        >
          <FaChevronLeft />
        </button>

        {getVisiblePages().map((page) => (
          <button
            type="button"
            key={page}
            onClick={() => onPageChange(page)}
            aria-label={`Halaman ${page}`}
            aria-current={page === currentPage ? "page" : undefined}
            className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-sm font-semibold transition ${
              page === currentPage
                ? "bg-teal-600 text-white shadow-sm shadow-teal-600/25"
                : "border border-slate-200 bg-white text-slate-600 hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700"
            }`}
          >
            {page}
          </button>
        ))}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(currentPage + 1, totalPages))}
          disabled={currentPage >= totalPages}
          aria-label="Halaman berikutnya"
          title="Berikutnya"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-600 shadow-sm transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200 disabled:hover:bg-white disabled:hover:text-slate-600"
        >
          <FaChevronRight />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={currentPage >= totalPages}
          aria-label="Halaman terakhir"
          title="Halaman terakhir"
          className="hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-600 shadow-sm transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200 disabled:hover:bg-white disabled:hover:text-slate-600 sm:inline-flex"
        >
          <FaAngleDoubleRight />
        </button>
      </div>
    </div>
  );
};

const PRINT_STYLES = `
@media print {
  @page { size: A4 landscape; margin: 10mm; }
  body { background: #ffffff !important; }
  body * { visibility: hidden !important; }
  #print-area, #print-area * { visibility: visible !important; }
  #print-area {
    position: absolute !important;
    left: 0 !important;
    top: 0 !important;
    width: 100% !important;
    margin: 0 !important;
    padding: 0 !important;
  }
  .no-print { display: none !important; }
  .print-show { display: block !important; }
  .print-hide { display: none !important; }
  .print-card {
    border: 0 !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    overflow: visible !important;
  }
  #print-area table {
    width: 100% !important;
    border-collapse: collapse !important;
    font-size: 11px !important;
  }
  #print-area thead { display: table-header-group !important; }
  #print-area tr {
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }
  #print-area th, #print-area td { padding: 6px 8px !important; }
  #print-area * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
}
`;

const Page = () => {
  const [allData, setAllData] = useState([]);
  const [isMobile, setIsMobile] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState(null);
  const [historyToDelete, setHistoryToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const router = useRouter();
  const { token } = useAuth();
  const [cabangOptions, setCabangOptions] = useState([]);
  const [selectedCabang, setSelectedCabang] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [bulanOptions, setBulanOptions] = useState([]);
  const [selectedYear, setSelectedYear] = useState("");
  const [currentItems, setCurrentItems] = useState([]);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const itemsPerPage = ITEMS_PER_PAGE;

  const currentYear = new Date().getFullYear();
  const years = useMemo(() => {
    const list = [];
    const topYear = Math.max(currentYear + 1, 2027);
    for (let y = topYear; y >= 2019; y--) list.push(y);
    return list;
  }, [currentYear]);

  // Role & cabang awal
  useEffect(() => {
    const userRole = sessionStorage.getItem("role");
    setRole(userRole);
    if (userRole === "ADMIN") {
      const adminCabang = sessionStorage.getItem("cabang") || "";
      setSelectedCabang(adminCabang);
    }
  }, []);

  // Opsi cabang
  useEffect(() => {
    GlobalApi.getCabang()
      .then((response) => {
        const list = response?.data || [];
        const userRole = sessionStorage.getItem("role");
        if (userRole === "ADMIN") {
          const adminCabang = sessionStorage.getItem("cabang") || "";
          setCabangOptions(
            list.filter(
              (cabang) =>
                String(cabang.kecamatan || "").toLowerCase() ===
                adminCabang.toLowerCase(),
            ),
          );
        } else {
          setCabangOptions(list);
        }
      })
      .catch((error) => {
        console.error("Error fetching cabang options:", error);
      });
  }, []);

  // Opsi bulan
  useEffect(() => {
    GlobalApi.getBulan()
      .then((response) => {
        setBulanOptions(response?.data || []);
      })
      .catch((error) => {
        console.error("Error fetching bulan:", error);
      });
  }, []);

  // Debounce pencarian
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === searchQuery) return;
    const timer = setTimeout(() => {
      setSearchQuery(trimmed);
      setCurrentPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput, searchQuery]);

  // Auth, redirect, dan deteksi mobile
  useEffect(() => {
    if (!token) {
      router.push("/sign-in");
      return;
    }
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [token, router]);

  // Ambil data riwayat milik USER (hanya NPA sendiri)
  useEffect(() => {
    if (!token) return;
    const userRole = sessionStorage.getItem("role");
    if (userRole !== "USER") return;

    let active = true;
    const fetchUserData = async () => {
      try {
        setLoading(true);
        const npa = sessionStorage.getItem("npa") || "";
        const historyResponse = await GlobalApi.getHistoryByNpa(npa);
        if (!active) return;
        const historyData = Array.isArray(historyResponse)
          ? historyResponse
          : historyResponse
            ? [historyResponse]
            : [];
        setAllData(historyData);
      } catch (error) {
        console.error("Error fetching USER history:", error);
        if (active) setAllData([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchUserData();
    return () => {
      active = false;
    };
  }, [token]);

  // Ambil data dari server untuk ADMIN / SUPER_ADMIN / PANITIA (filter + pencarian di server)
  useEffect(() => {
    if (!token) return;
    const userRole = sessionStorage.getItem("role");
    if (userRole === "USER") return;

    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const params = {};
        const cabang =
          userRole === "ADMIN" ? sessionStorage.getItem("cabang") : selectedCabang;
        if (cabang) params.cabang = cabang;
        if (selectedMonth)
          params.bulan = BULAN_NAMES[parseInt(selectedMonth, 10) - 1];
        if (selectedYear) params.tahun = selectedYear;
        if (searchQuery) params.search = searchQuery;

        const res = await GlobalApi.getHistoryData(
          currentPage - 1,
          itemsPerPage,
          params,
        );
        if (!active) return;

        const content = res?.content || [];
        const total =
          typeof res?.totalElements === "number"
            ? res.totalElements
            : content.length;
        setCurrentItems(content);
        setTotalItems(total);
        setLoading(false);

        const maxPage = Math.ceil(total / itemsPerPage);
        if (currentPage > 1 && currentPage > maxPage) {
          setCurrentPage(Math.max(1, maxPage));
        }
      } catch (error) {
        console.error("Error fetching history data:", error);
        if (active) {
          setCurrentItems([]);
          setTotalItems(0);
          setLoading(false);
        }
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [
    token,
    selectedCabang,
    selectedMonth,
    selectedYear,
    searchQuery,
    currentPage,
    itemsPerPage,
    refreshTick,
  ]);

  // Filter lokal untuk USER
  useEffect(() => {
    if (role !== "USER") return;
    const q = searchQuery.toLowerCase();
    const filtered = allData
      .filter((item) => {
        const matchesCabang = selectedCabang
          ? (item.cabang || "").toLowerCase() === selectedCabang.toLowerCase()
          : true;
        const matchesMonth = selectedMonth
          ? new Date(item.tanggal).getMonth() + 1 ===
            parseInt(selectedMonth, 10)
          : true;
        const matchesYear = selectedYear
          ? new Date(item.tanggal).getFullYear() === parseInt(selectedYear, 10)
          : true;
        const matchesSearch =
          !q ||
          (item.nama || "").toLowerCase().includes(q) ||
          (item.npa || "").toLowerCase().includes(q);
        return matchesCabang && matchesMonth && matchesYear && matchesSearch;
      })
      .sort((a, b) => {
        const dateA = new Date(`${a.tanggal} ${a.jam}`);
        const dateB = new Date(`${b.tanggal} ${b.jam}`);
        return dateB - dateA;
      });

    const maxPage = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
    const safePage = currentPage > maxPage ? maxPage : currentPage;
    const indexOfLastItem = safePage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;

    setTotalItems(filtered.length);
    setCurrentItems(filtered.slice(indexOfFirstItem, indexOfLastItem));
    if (safePage !== currentPage) setCurrentPage(safePage);
  }, [
    role,
    allData,
    selectedCabang,
    selectedMonth,
    selectedYear,
    searchQuery,
    currentPage,
    itemsPerPage,
  ]);

  const totalPages = Math.ceil(totalItems / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const rangeStart = totalItems === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(startIndex + currentItems.length, totalItems);

  const isAdmin = role === "ADMIN";
  const isSuperAdmin = role === "SUPERADMIN" || role === "SUPER_ADMIN";
  const hasActiveFilters =
    searchInput.trim() !== "" ||
    selectedMonth !== "" ||
    selectedYear !== "" ||
    (!isAdmin && selectedCabang !== "");

  const handleSearchChange = (e) => {
    setSearchInput(e.target.value);
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setSearchQuery("");
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setSearchQuery("");
    setSelectedMonth("");
    setSelectedYear("");
    if (!isAdmin) setSelectedCabang("");
    setCurrentPage(1);
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleEdit = (item) => {
    sessionStorage.setItem("npaDetailHistory", item.npa);
    router.push(`/history-data/detail`);
  };

  const handleDeleteClick = (item) => {
    if (!isSuperAdmin) return;
    if (item?.id == null) {
      window.alert("ID riwayat tidak tersedia, data tidak dapat dihapus.");
      return;
    }
    setHistoryToDelete(item);
  };

  const handleConfirmDelete = async () => {
    if (!historyToDelete?.id || deleting) return;
    setDeleting(true);
    try {
      await GlobalApi.deleteHistoryById(historyToDelete.id);
      setHistoryToDelete(null);
      setRefreshTick((t) => t + 1);
    } catch (error) {
      console.error("Error deleting history data:", error);
      window.alert("Gagal menghapus data riwayat. Silakan coba lagi.");
    } finally {
      setDeleting(false);
    }
  };

  const toggleSidebar = () => {
    const newSidebarState = !isSidebarOpen;
    setIsSidebarOpen(newSidebarState);
    localStorage.setItem("isSidebarOpen", newSidebarState.toString());
  };

  const activeMonthLabel = selectedMonth
    ? bulanOptions.find(
        (b) => String(b.angkaBulan) === String(selectedMonth),
      )?.namaBulan || BULAN_NAMES[parseInt(selectedMonth, 10) - 1]
    : "";

  const filterSummary = [
    `Cabang: ${selectedCabang || "Semua"}`,
    activeMonthLabel ? `Bulan: ${activeMonthLabel}` : null,
    selectedYear ? `Tahun: ${selectedYear}` : null,
    searchQuery ? `Pencarian: "${searchQuery}"` : null,
  ]
    .filter(Boolean)
    .join(" • ");

  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden bg-slate-100 text-slate-800">
      <style>{PRINT_STYLES}</style>
      {isMobile ? <HeaderMobile /> : <HeaderMenu />}
      <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} />

      <div
        className={`w-full transition-all duration-300 ease-in-out ${
          isSidebarOpen ? "md:ml-64 md:w-[calc(100%-16rem)]" : "ml-0"
        }`}
      >
        <main className="w-full px-3 pb-10 pt-16 sm:px-4 md:px-4 md:pt-20 lg:px-4">
          {/* Page Header */}
          <header className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-4 shadow-sm sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-600/20">
                <FaHistory className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  History Data
                </h1>
                <p className="truncate text-xs text-slate-500 sm:text-sm">
                  Riwayat perubahan data anggota PGRI Kabupaten Jepara
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-100 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-700">
                <FaHistory className="h-3 w-3" />
                {loading ? "Memuat..." : `${totalItems} Riwayat`}
              </span>
              {role && (
                <span className="hidden rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 sm:inline-flex">
                  {role}
                </span>
              )}
            </div>
          </header>

          {/* Filter & Pencarian */}
          <section className="no-print mb-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                  <FaFilter className="h-3.5 w-3.5" />
                </span>
                Filter &amp; Pencarian
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700 active:scale-95 sm:text-sm"
                  >
                    <FaUndoAlt className="h-3 w-3" />
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={handlePrint}
                  disabled={loading}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white shadow-sm shadow-teal-600/20 transition hover:bg-teal-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <FaPrint className="h-3.5 w-3.5" />
                  Cetak
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="min-w-0">
                <label
                  htmlFor="historySearch"
                  className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600"
                >
                  <FaSearch className="text-[10px] text-teal-600" />
                  Cari Riwayat
                </label>
                <div className="relative">
                  <FaSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
                  <input
                    id="historySearch"
                    type="text"
                    value={searchInput}
                    onChange={handleSearchChange}
                    placeholder="Cari Nama / NPA..."
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-9 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/20"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      aria-label="Hapus pencarian"
                      title="Hapus pencarian"
                      className="absolute right-2.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-slate-200 text-slate-500 transition hover:bg-teal-100 hover:text-teal-700"
                    >
                      <FaTimes className="text-[10px]" />
                    </button>
                  )}
                </div>
              </div>

              <div className="min-w-0">
                <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  <FaMapMarkerAlt className="text-[10px] text-teal-600" />
                  Cabang
                </label>
                <DropdownCabang
                  options={cabangOptions}
                  selectedCabang={selectedCabang}
                  onChange={(val) => {
                    setSelectedCabang(val);
                    setCurrentPage(1);
                  }}
                  disabled={isAdmin}
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="historyMonth"
                  className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600"
                >
                  <FaCalendarAlt className="text-[10px] text-teal-600" />
                  Bulan
                </label>
                <div className="relative">
                  <select
                    id="historyMonth"
                    value={selectedMonth}
                    onChange={(e) => {
                      setSelectedMonth(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-slate-50 px-3 pr-9 text-sm text-slate-700 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/20"
                  >
                    <option value="">Semua Bulan</option>
                    {bulanOptions.map((bulan) => (
                      <option
                        key={bulan.angkaBulan ?? bulan.id}
                        value={bulan.angkaBulan}
                      >
                        {bulan.namaBulan}
                      </option>
                    ))}
                  </select>
                  <FaChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" />
                </div>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="historyYear"
                  className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600"
                >
                  <FaCalendarAlt className="text-[10px] text-teal-600" />
                  Tahun
                </label>
                <div className="relative">
                  <select
                    id="historyYear"
                    value={selectedYear}
                    onChange={(e) => {
                      setSelectedYear(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-slate-50 px-3 pr-9 text-sm text-slate-700 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/20"
                  >
                    <option value="">Semua Tahun</option>
                    {years.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                  <FaChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" />
                </div>
              </div>
            </div>
          </section>

          {/* Hasil */}
          <div id="print-area">
            <div className="hidden print-show mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                History Data Anggota PGRI Kabupaten Jepara
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Dicetak: {new Date().toLocaleString("id-ID")}
              </p>
              <p className="text-xs text-slate-500">{filterSummary}</p>
            </div>

            <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-800 sm:text-base">
                <span className="h-4 w-1 rounded-full bg-teal-600" />
                Riwayat Perubahan
              </h2>
              <p className="text-xs text-slate-500 sm:text-sm">
                {loading ? (
                  "Memuat riwayat..."
                ) : totalItems > 0 ? (
                  <>
                    Menampilkan{" "}
                    <span className="font-bold text-slate-700">
                      {rangeStart}–{rangeEnd}
                    </span>{" "}
                    dari{" "}
                    <span className="font-bold text-slate-700">
                      {totalItems}
                    </span>{" "}
                    riwayat
                  </>
                ) : (
                  "Tidak ada riwayat"
                )}
              </p>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-20 shadow-sm">
                <ClipLoader color="#0d9488" size={42} />
                <span className="text-xs font-medium text-slate-400">
                  Memuat riwayat data...
                </span>
              </div>
            ) : currentItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-4 py-16 text-center shadow-sm">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <FaHistory className="h-6 w-6" />
                </span>
                <p className="mt-3 text-sm font-semibold text-slate-700">
                  Tidak Ada Data History
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-400">
                  {hasActiveFilters
                    ? "Coba ubah filter atau kata kunci pencarian untuk melihat riwayat lainnya."
                    : "Belum ada riwayat perubahan data yang tercatat."}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 text-xs font-bold text-teal-700 transition hover:bg-teal-100 active:scale-95"
                  >
                    <FaUndoAlt className="h-3 w-3" />
                    Reset Filter
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Tabel Desktop */}
                <div className="print-card print-show hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm lg:block">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm text-slate-700">
                      <thead className="bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600">
                        <tr>
                          <th className="whitespace-nowrap px-3 py-4 text-center text-[11px] font-bold uppercase tracking-wider text-white/95 md:px-4">
                            No
                          </th>
                          <th className="whitespace-nowrap px-3 py-4 text-left text-[11px] font-bold uppercase tracking-wider text-white/95 md:px-4">
                            Waktu
                          </th>
                          <th className="whitespace-nowrap px-3 py-4 text-left text-[11px] font-bold uppercase tracking-wider text-white/95 md:px-4">
                            Anggota
                          </th>
                          <th className="whitespace-nowrap px-3 py-4 text-left text-[11px] font-bold uppercase tracking-wider text-white/95 md:px-4">
                            Cabang
                          </th>
                          <th className="px-3 py-4 text-left text-[11px] font-bold uppercase tracking-wider text-white/95 md:px-4">
                            Aktivitas
                          </th>
                          <th className="whitespace-nowrap px-3 py-4 text-center text-[11px] font-bold uppercase tracking-wider text-white/95 md:px-4">
                            Aksi
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {currentItems.map((item, index) => {
                          const typeKey = getType(item);
                          const style = TYPE_STYLES[typeKey] || TYPE_STYLES.lain;
                          const TypeIcon = style.icon;
                          const hasKeterangan = isRealValue(item.keterangan);
                          const showUraian =
                            isRealValue(item.uraian) &&
                            !sameText(item.uraian, item.keterangan);

                          return (
                            <tr
                              key={item.id ?? index}
                              className="align-top transition-colors hover:bg-teal-50/40"
                            >
                              <td className="whitespace-nowrap px-3 py-4 text-center text-xs font-bold text-slate-400 md:px-4">
                                {startIndex + index + 1}
                              </td>
                              <td className="px-3 py-4 md:px-4">
                                <div className="flex items-start gap-2.5">
                                  <div
                                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${style.iconBg}`}
                                  >
                                    <TypeIcon className="text-sm" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="whitespace-nowrap text-sm font-bold text-slate-800">
                                      {formatTanggal(item.tanggal)}
                                    </p>
                                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-500">
                                      {isRealValue(item.hari) && (
                                        <span>{item.hari}</span>
                                      )}
                                      {isRealValue(item.jam) && (
                                        <span className="inline-flex items-center gap-1">
                                          <FaClock className="text-[9px] text-slate-400" />
                                          {item.jam}
                                        </span>
                                      )}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-4 md:px-4">
                                <p className="text-sm font-bold text-slate-900">
                                  {item.nama || "-"}
                                </p>
                                <span className="mt-1 inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                                  NPA {item.npa || "-"}
                                </span>
                              </td>
                              <td className="px-3 py-4 md:px-4">
                                <span className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-700">
                                  <FaMapMarkerAlt className="text-[10px]" />
                                  {effectiveCabang(item)}
                                </span>
                              </td>
                              <td className="px-3 py-4 md:px-4">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <TypeBadge typeKey={typeKey} />
                                  {showUraian && (
                                    <span className="text-xs font-bold text-slate-700">
                                      {item.uraian}
                                    </span>
                                  )}
                                </div>
                                {hasKeterangan && (
                                  <div
                                    className={`mt-2 rounded-lg border border-slate-200 border-l-4 bg-slate-50 px-3 py-2 ${style.borderL}`}
                                  >
                                    <MutationSentence text={item.keterangan} />
                                  </div>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-3 py-4 text-center md:px-4">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleEdit(item)}
                                    className="inline-flex items-center justify-center rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-teal-600/20 transition hover:bg-teal-700 active:scale-95"
                                  >
                                    Detail
                                  </button>
                                  {isSuperAdmin && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteClick(item)}
                                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-rose-600/20 transition hover:bg-rose-700 active:scale-95"
                                      title="Hapus data riwayat ini"
                                    >
                                      <FaTrashAlt className="text-[11px]" />
                                      Hapus
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Kartu Tablet & Mobile */}
                <div className="print-hide grid grid-cols-1 gap-3 md:grid-cols-2 lg:hidden">
                  {currentItems.map((item, index) => {
                    const typeKey = getType(item);
                    const style = TYPE_STYLES[typeKey] || TYPE_STYLES.lain;
                    const TypeIcon = style.icon;
                    const hasKeterangan = isRealValue(item.keterangan);
                    const showUraian =
                      isRealValue(item.uraian) &&
                      !sameText(item.uraian, item.keterangan);

                    return (
                      <article
                        key={item.id ?? index}
                        className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-shadow hover:shadow-md"
                      >
                        <div className="flex">
                          <div className={`w-1.5 shrink-0 ${style.bar}`} />
                          <div className="min-w-0 flex-1 p-3.5 sm:p-4">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <div
                                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${style.iconBg}`}
                                >
                                  <TypeIcon className="text-base" />
                                </div>
                                <TypeBadge typeKey={typeKey} />
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-600">
                                <FaCalendarAlt className="text-[10px] text-slate-400" />
                                <span>
                                  {isRealValue(item.hari) ? `${item.hari}, ` : ""}
                                  {formatTanggal(item.tanggal)}
                                </span>
                                {isRealValue(item.jam) && (
                                  <>
                                    <span className="text-slate-300">•</span>
                                    <FaClock className="text-[10px] text-slate-400" />
                                    <span>{item.jam}</span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <p className="break-words text-sm font-extrabold text-slate-900">
                                {item.nama || "-"}
                              </p>
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                                NPA {item.npa || "-"}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-700">
                                <FaMapMarkerAlt className="text-[9px]" />
                                {effectiveCabang(item)}
                              </span>
                            </div>

                            {showUraian && (
                              <p
                                className={`mt-2.5 text-sm font-extrabold ${style.title}`}
                              >
                                {item.uraian}
                              </p>
                            )}

                            {hasKeterangan && (
                              <div
                                className={`mt-2.5 rounded-xl border border-slate-200 border-l-4 bg-slate-50 px-3 py-2.5 ${style.borderL}`}
                              >
                                <MutationSentence text={item.keterangan} />
                              </div>
                            )}

                            <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                              <span className="text-[11px] font-semibold text-slate-400">
                                #{startIndex + index + 1}
                              </span>
                              <div className="inline-flex items-center gap-2">
                                {isSuperAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteClick(item)}
                                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm shadow-rose-600/20 transition hover:bg-rose-700 active:scale-95"
                                    title="Hapus data riwayat ini"
                                  >
                                    <FaTrashAlt className="text-[11px]" />
                                    Hapus
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleEdit(item)}
                                  className="inline-flex items-center justify-center rounded-lg bg-teal-600 px-4 py-2 text-xs font-bold text-white shadow-sm shadow-teal-600/20 transition hover:bg-teal-700 active:scale-95"
                                >
                                  Detail Riwayat
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}

            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          </div>
        </main>
      </div>

      {isSuperAdmin && historyToDelete && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => {
            if (!deleting) setHistoryToDelete(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi hapus data riwayat"
        >
          <div
            className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <FaTrashAlt className="text-lg" />
            </div>
            <h3 className="mt-3 text-center text-base font-extrabold text-slate-900">
              Hapus Data Riwayat?
            </h3>
            <p className="mt-2 text-center text-sm leading-relaxed text-slate-600">
              Data history{" "}
              <strong className="text-slate-900">
                {historyToDelete.nama || "-"}
              </strong>{" "}
              (NPA {historyToDelete.npa || "-"}) tanggal{" "}
              {formatTanggal(historyToDelete.tanggal)} akan dihapus secara
              permanen dan tidak dapat dikembalikan.
            </p>
            {(historyToDelete.uraian || historyToDelete.keterangan) && (
              <p className="mt-2 line-clamp-2 text-center text-xs text-slate-400">
                {historyToDelete.uraian || historyToDelete.keterangan}
              </p>
            )}
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setHistoryToDelete(null)}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 active:scale-95 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm shadow-rose-600/25 transition hover:bg-rose-700 active:scale-95 disabled:opacity-60"
              >
                <FaTrashAlt className="text-[11px]" />
                {deleting ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Page;
