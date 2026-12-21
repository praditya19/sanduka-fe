"use client";
import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import GlobalApi from "@/app/_utils/GlobalApi";
import {
  FaArrowLeft,
  FaSearch,
  FaExchangeAlt,
  FaUserPlus,
  FaCheckCircle,
  FaEdit,
  FaSignOutAlt,
  FaHistory,
  FaUserTie,
  FaCalendarAlt,
  FaMapMarkerAlt,
  FaClock,
  FaChevronDown,
  FaTrashAlt,
} from "react-icons/fa";

const isRealValue = (v) =>
  typeof v === "string" && v.trim() !== "" && v.trim() !== "-";
const effectiveCabang = (item) =>
  (isRealValue(item.cabang_ke_2) ? item.cabang_ke_2 : item.cabang) || "-";
const sameText = (a, b) =>
  String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
const textIncludes = (haystack, needle) =>
  isRealValue(haystack) &&
  isRealValue(needle) &&
  String(haystack).toLowerCase().includes(String(needle).trim().toLowerCase());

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

const formatTanggal = (t) => {
  if (!t) return "-";
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return t;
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
  if (uraian.includes("pensiun") || uraian.includes("keluar"))
    return "keluar";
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

/**
 * Pecah kalimat mutasi menjadi bagian prefix / asal (dari) / tujuan (ke).
 * Contoh: "Pindah dari Cabang BANGSRI (Unit Kerja: ...) ke Cabang PAKIS AJI (...)"
 */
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
      <p className="break-words text-sm font-bold leading-relaxed text-slate-800 sm:text-[15px]">
        {text}
      </p>
    );
  }
  return (
    <p className="break-words text-sm font-bold leading-relaxed text-slate-800 sm:text-[15px]">
      {parsed.prefix && (
        <span className="font-extrabold text-slate-900">
          {parsed.prefix}{" "}
        </span>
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

const FILTERS = [
  { key: "semua", label: "Semua" },
  { key: "menunggu", label: "Menunggu Verifikasi" },
  { key: "pindah", label: "Mutasi" },
  { key: "masuk", label: "Anggota Baru" },
  { key: "verifikasi", label: "Verifikasi" },
  { key: "edit", label: "Pembaruan" },
  { key: "hapus", label: "Hapus Data" },
];

const Page = () => {
  const router = useRouter();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [npa, setNpa] = useState(undefined);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("semua");
  const [openCards, setOpenCards] = useState({});

  const toggleCard = (key) => {
    setOpenCards((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const storedNpa = sessionStorage.getItem("npaDetailHistory");
    const urlNpa = new URLSearchParams(window.location.search).get("npa");
    setNpa(storedNpa || urlNpa || null);
  }, []);

  useEffect(() => {
    if (npa === undefined) return;
    const fetchData = async () => {
      if (!npa) {
        setLoading(false);
        setError("Data anggota tidak ditemukan");
        return;
      }
      try {
        setLoading(true);
        setError(null);
        const result = await GlobalApi.getHistoryByNpa(npa);
        const list = Array.isArray(result)
          ? result
          : result
            ? [result]
            : [];

        const sortedData = [...list].sort((a, b) => {
          const keyA = `${a.tanggal || ""} ${a.jam || ""}`;
          const keyB = `${b.tanggal || ""} ${b.jam || ""}`;
          if (keyA !== keyB) return keyB.localeCompare(keyA);
          return (b.id || 0) - (a.id || 0);
        });

        setData(sortedData);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [npa]);

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((item) => {
      const type = getType(item);
      if (filter !== "semua" && type !== filter) return false;
      if (!q) return true;
      return [
        item.nama,
        item.npa,
        item.uraian,
        item.keterangan,
        item.user,
        item.cabang,
        item.cabang_ke_2,
        item.unit_kerja,
        item.unit_kerja_ke_2,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [data, search, filter]);

  const profile = data[0] || {};

  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden bg-slate-50 pb-12">
      {/* Header */}
      <div className="sticky top-0 z-20 w-full bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600 shadow-lg">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-3 py-3.5 sm:px-6 sm:py-4">
          <button
            onClick={() => router.back()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white transition hover:bg-white/25 active:scale-95"
            aria-label="Kembali"
          >
            <FaArrowLeft className="text-base" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold tracking-tight text-white sm:text-xl">
              Detail History
            </h1>
            <p className="truncate text-xs text-teal-50 sm:text-sm">
              {profile.nama
                ? `${profile.nama}${npa ? ` • NPA ${npa}` : ""}`
                : npa
                  ? `NPA ${npa}`
                  : "Riwayat perubahan data anggota"}
            </p>
          </div>
          {!loading && !error && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1.5 text-[11px] font-bold text-white sm:px-3 sm:text-xs">
              <FaHistory className="text-[11px]" />
              {data.length} Riwayat
            </span>
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-5xl px-3 sm:px-6">
        {loading ? (
          <div className="mt-4 space-y-3 sm:mt-5">
            <div className="h-11 w-full animate-pulse rounded-xl border border-slate-200 bg-white sm:max-w-xs" />
            {Array(3)
              .fill(0)
              .map((_, i) => (
                <div
                  key={i}
                  className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white"
                />
              ))}
          </div>
        ) : error ? (
          <div className="mt-16 flex flex-col items-center justify-center text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
              <FaHistory className="text-2xl" />
            </div>
            <p className="text-base font-semibold text-slate-800">{error}</p>
            <p className="mt-1 text-sm text-slate-500">
              Silakan buka halaman ini melalui tombol Detail History pada data
              anggota.
            </p>
          </div>
        ) : (
          <>
            {/* Pencarian & Filter */}
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative w-full sm:max-w-xs">
                <FaSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari riwayat, petugas, cabang..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm font-medium text-slate-800 shadow-sm outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
              </div>
              <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1 sm:pb-0">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    onClick={() => setFilter(f.key)}
                    className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                      filter === f.key
                        ? "border-teal-600 bg-teal-600 text-white shadow-sm"
                        : "border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:text-teal-700"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Daftar Riwayat */}
            {filteredData.length === 0 ? (
              <div className="mt-14 flex flex-col items-center justify-center text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <FaHistory className="text-2xl" />
                </div>
                <p className="text-base font-semibold text-slate-700">
                  {data.length === 0
                    ? "Tidak Ada Data History"
                    : "Tidak ada riwayat yang cocok"}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {data.length === 0
                    ? `Belum ada riwayat perubahan data${npa ? ` untuk NPA ${npa}` : ""}.`
                    : "Coba ubah kata kunci atau filter."}
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {filteredData.map((item, index) => {
                  const typeKey = getType(item);
                  const style = TYPE_STYLES[typeKey];
                  const TypeIcon = style.icon;
                  const mutation = splitMutationText(item.keterangan);
                  const isMutation =
                    typeKey === "pindah" ||
                    typeKey === "masuk" ||
                    typeKey === "keluar";

                  const hasKeterangan = isRealValue(item.keterangan);
                  const sentenceHasRoute =
                    !!mutation && (!!mutation.from || !!mutation.to);

                  const fromValue = isRealValue(item.keluar)
                    ? item.keluar
                    : mutation?.from || null;
                  const toValue = isRealValue(item.masuk)
                    ? item.masuk === "Baru"
                      ? "Anggota Baru"
                      : item.masuk
                    : isRealValue(item.cabang_ke_2)
                      ? item.cabang_ke_2
                      : mutation?.to || null;

                  // Kotak Dari/Ke hanya ditampilkan bila rute belum ada di kalimat keterangan
                  const showRouteBoxes =
                    isMutation &&
                    !sentenceHasRoute &&
                    (isRealValue(fromValue) || isRealValue(toValue));
                  const showFrom = showRouteBoxes && isRealValue(fromValue);
                  const showTo = showRouteBoxes && isRealValue(toValue);

                  const showUraian =
                    isRealValue(item.uraian) &&
                    !sameText(item.uraian, item.keterangan);

                  const cabangLabel = effectiveCabang(item);
                  const showCabangChip =
                    isRealValue(cabangLabel) &&
                    cabangLabel !== "-" &&
                    !textIncludes(item.keterangan, cabangLabel);

                  const showUnitFooter =
                    isRealValue(item.unit_kerja) &&
                    !showRouteBoxes &&
                    !textIncludes(item.keterangan, item.unit_kerja) &&
                    !textIncludes(fromValue, item.unit_kerja) &&
                    !textIncludes(item.cabang, item.unit_kerja);

                  const hasFooter =
                    !!item.bulan ||
                    showUnitFooter ||
                    isRealValue(item.user);
                  const cardKey = item.id ?? index;
                  const isOpen = !!openCards[cardKey];

                  return (
                    <motion.div
                      key={item.id ?? index}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(index * 0.03, 0.25) }}
                      className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
                    >
                      <div className="flex">
                        <div className={`w-1.5 shrink-0 ${style.bar}`} />
                        <div className="min-w-0 flex-1 p-3.5 sm:p-4">
                          {/* Baris atas */}
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-3">
                              <div
                                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${style.iconBg}`}
                              >
                                <TypeIcon className="text-lg" />
                              </div>
                              <div className="min-w-0">
                                <span
                                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${style.badge}`}
                                >
                                  {style.label}
                                </span>
                                {showUraian && (
                                  <h3
                                    className={`mt-1 text-[15px] font-extrabold leading-snug sm:text-base ${style.title}`}
                                  >
                                    {item.uraian}
                                  </h3>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <div className="flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-600">
                                <FaCalendarAlt className="text-[11px] text-slate-400" />
                                <span>
                                  {item.hari ? `${item.hari}, ` : ""}
                                  {formatTanggal(item.tanggal)}
                                </span>
                                {item.jam && (
                                  <>
                                    <span className="hidden text-slate-300 sm:inline">
                                      •
                                    </span>
                                    <FaClock className="hidden text-[11px] text-slate-400 sm:inline" />
                                    <span>{item.jam}</span>
                                  </>
                                )}
                              </div>
                              {showRouteBoxes && (
                                <button
                                  type="button"
                                  onClick={() => toggleCard(cardKey)}
                                  aria-expanded={isOpen}
                                  className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-[10px] font-bold text-teal-700 transition active:scale-95 md:hidden"
                                >
                                  {isOpen ? "Tutup" : "Rute"}
                                  <FaChevronDown
                                    className={`text-[10px] transition-transform duration-200 ${
                                      isOpen ? "rotate-180" : ""
                                    }`}
                                  />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Identitas */}
                          {(isRealValue(item.nama) ||
                            isRealValue(item.npa) ||
                            showCabangChip) && (
                            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                              {isRealValue(item.nama) && (
                                <span className="font-bold text-slate-900">
                                  {item.nama}
                                </span>
                              )}
                              {isRealValue(item.npa) && (
                                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-bold text-slate-600">
                                  NPA {item.npa}
                                </span>
                              )}
                              {showCabangChip && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 font-bold text-teal-700">
                                  <FaMapMarkerAlt className="text-[10px]" />
                                  {cabangLabel}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Keterangan berwarna */}
                          {hasKeterangan && (
                            <div
                              className={`mt-3 rounded-xl border border-slate-200 border-l-4 bg-slate-50 px-3.5 py-2.5 ${style.borderL}`}
                            >
                              <MutationSentence text={item.keterangan} />
                            </div>
                          )}

                          {/* Dari / Ke (hanya jika belum ada di keterangan) */}
                          {showRouteBoxes && (
                            <div
                              className={`${isOpen ? "grid" : "hidden"} mt-3 gap-2.5 md:grid ${
                                showFrom && showTo
                                  ? "grid-cols-1 sm:grid-cols-2"
                                  : "grid-cols-1"
                              }`}
                            >
                              {showFrom && (
                                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
                                  <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-rose-600">
                                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                                    Dari
                                  </div>
                                  <div className="mt-1 break-words text-sm font-bold text-rose-800">
                                    {fromValue}
                                  </div>
                                  {isRealValue(item.unit_kerja) && (
                                    <div className="mt-0.5 break-words text-xs font-medium text-rose-600/90">
                                      Unit Kerja: {item.unit_kerja}
                                    </div>
                                  )}
                                </div>
                              )}
                              {showTo && (
                                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                                  <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-emerald-600">
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                    Ke
                                  </div>
                                  <div className="mt-1 break-words text-sm font-bold text-emerald-800">
                                    {toValue}
                                  </div>
                                  {isRealValue(item.unit_kerja_ke_2) && (
                                    <div className="mt-0.5 break-words text-xs font-medium text-emerald-600/90">
                                      Unit Kerja: {item.unit_kerja_ke_2}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Footer info */}
                          {hasFooter && (
                            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-2.5 text-[11px] font-medium text-slate-500">
                              {item.bulan && (
                                <span className="inline-flex items-center gap-1.5">
                                  <FaCalendarAlt className="text-[11px] text-slate-400" />
                                  Periode{" "}
                                  <span className="font-bold text-slate-700">
                                    {item.bulan} {item.tahun}
                                  </span>
                                </span>
                              )}
                              {showUnitFooter && (
                                <span className="inline-flex items-center gap-1.5">
                                  <FaMapMarkerAlt className="text-[11px] text-slate-400" />
                                  Unit Kerja{" "}
                                  <span className="font-bold text-slate-700">
                                    {item.unit_kerja}
                                  </span>
                                </span>
                              )}
                              {isRealValue(item.user) && (
                                <span className="inline-flex items-center gap-1.5">
                                  <FaUserTie className="text-[11px] text-slate-400" />
                                  Petugas{" "}
                                  <span className="font-bold text-slate-700">
                                    {item.user}
                                  </span>
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Page;
