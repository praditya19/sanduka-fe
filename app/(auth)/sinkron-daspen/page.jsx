"use client";

import React, { useState, useEffect, useMemo } from "react";
import HeaderHome from "@/app/_components/HeaderHome";
import HeaderMobile from "@/app/_components/HeaderMobile";
import Sidebar from "@/app/_components/Sidebar";
import GlobalApi from "@/app/_utils/GlobalApi";
import { ClipLoader } from "react-spinners";
import toast, { Toaster } from "react-hot-toast";
import {
  FaSyncAlt,
  FaSearch,
  FaCheckCircle,
  FaExclamationCircle,
  FaDatabase,
  FaMoneyBillWave,
  FaArrowLeft,
  FaArrowRight,
} from "react-icons/fa";

const LABEL_CLASS =
  "text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1.5 block px-0.5";
const FIELD_CLASS =
  "w-full min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 outline-none transition focus:border-teal-400 focus:ring-2 focus:ring-teal-100";

const parseNominal = (value) => {
  if (typeof value === "number") return value;
  return parseInt(String(value || "0").replace(/[^0-9]/g, ""), 10) || 0;
};

const getComparison = (item) => {
  const syncUnit = String(item?.syncUnitKerja || "").trim();
  const baseUnit = String(item?.unitKerja || "").trim();
  const sameUnit =
    syncUnit.toLowerCase() === baseUnit.toLowerCase() &&
    syncUnit !== "" &&
    syncUnit !== "-";
  const syncNom = parseNominal(item?.syncSumbangan);
  const baseNom = parseNominal(item?.daspen);
  const sameNom = syncNom === baseNom;
  let label = "Sama";
  if (!sameUnit && !sameNom) label = "Beda (Unit & Nominal)";
  else if (!sameUnit) label = "Beda Unit Kerja";
  else if (!sameNom) label = "Beda Nominal";
  return { sameUnit, sameNom, same: sameUnit && sameNom, label, syncNom, baseNom };
};

const formatNominal = (n) => (Number(n) || 0).toLocaleString("id-ID");

const normalizeKategori = (value) => {
  const text = String(value || "").trim().toUpperCase();
  if (["I", "II", "III"].includes(text)) return text;
  if (text === "1") return "I";
  if (text === "2") return "II";
  if (text === "3") return "III";
  return "-";
};

const getSumbanganAmount = (item) => {
  const raw = item?.detailSumbangan;
  if (!raw) return 0;
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      return parseNominal(raw);
    }
  }
  if (Array.isArray(parsed)) {
    return parsed.reduce((sum, entry) => sum + parseNominal(entry?.jumlah), 0);
  }
  return parseNominal(parsed);
};

export default function SinkronDaspenPage() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [cabangList, setCabangList] = useState([]);
  const [unitKerjaList, setUnitKerjaList] = useState([]);
  const [selectedCabang, setSelectedCabang] = useState("");
  const [selectedUnitKerja, setSelectedUnitKerja] = useState("");
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [keteranganFilter, setKeteranganFilter] = useState("");

  useEffect(() => {
    const sidebarState = localStorage.getItem("isSidebarOpen") === "true";
    setIsSidebarOpen(sidebarState);
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const res = await GlobalApi.getNominalAggregatedData("");
        const apiData = Array.isArray(res) ? res : res?.data || [];
        const filtered = apiData.filter(
          (item) => !(item?.cabang === "Total" && !item?.unitKerja),
        );
        let fileMap = {};
        try {
          const filesRes = await GlobalApi.getAllFiles();
          const files = Array.isArray(filesRes) ? filesRes : filesRes?.data || [];
          files.forEach((f) => {
            const nip = String(f?.nip || "").trim();
            if (!nip) return;
            if (!fileMap[nip]) {
              fileMap[nip] = { unitKerja: f?.unitKerja || "-", sumbangan: 0 };
            }
            fileMap[nip].sumbangan += parseNominal(f?.sumbangan);
            if (!fileMap[nip].unitKerja || fileMap[nip].unitKerja === "-") {
              fileMap[nip].unitKerja = f?.unitKerja || "-";
            }
          });
        } catch (e) {
          console.error(e);
        }
        const enriched = filtered.map((item) => {
          const nip = String(item?.nip || "").trim();
          const sync = fileMap[nip] || { unitKerja: "-", sumbangan: 0 };
          return {
            ...item,
            syncUnitKerja: sync.unitKerja,
            syncSumbangan: sync.sumbangan,
          };
        });
        setData(enriched);
      } catch (e) {
        console.error(e);
        toast.error("Gagal memuat data sinkronisasi daspen.");
      }
      try {
        const cabRes = await GlobalApi.getCabang();
        const cabData = Array.isArray(cabRes?.data)
          ? cabRes.data
          : Array.isArray(cabRes)
            ? cabRes
            : [];
        setCabangList(cabData);
      } catch (e) {}
      try {
        const ukRes = await GlobalApi.getUnitKerja();
        const ukData = Array.isArray(ukRes?.data)
          ? ukRes.data
          : Array.isArray(ukRes)
            ? ukRes
            : [];
        setUnitKerjaList(ukData);
      } catch (e) {}
      setLoading(false);
    };
    fetchData();
  }, []);

  const filteredData = useMemo(() => {
    return data.filter((item) => {
      const matchCabang =
        !selectedCabang ||
        String(item?.cabang || "").toLowerCase() ===
          selectedCabang.toLowerCase();
      const matchUnit =
        !selectedUnitKerja ||
        String(item?.unitKerja || "").toLowerCase() ===
          selectedUnitKerja.toLowerCase();
      const q = search.toLowerCase();
      const matchSearch =
        !q ||
        [
          item?.namaAnggota,
          item?.nama,
          item?.nip,
          item?.unitKerja,
          item?.cabang,
          item?.kategoriDaspen,
        ].some((v) => String(v || "").toLowerCase().includes(q));
      const { same } = getComparison(item);
      const matchKet =
        !keteranganFilter ||
        (keteranganFilter === "Sama" ? same : !same);
      return matchCabang && matchUnit && matchSearch && matchKet;
    });
  }, [data, selectedCabang, selectedUnitKerja, search, keteranganFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCabang, selectedUnitKerja, search, keteranganFilter, pageSize]);

  const stats = useMemo(() => {
    const sama = filteredData.filter((item) => getComparison(item).same).length;
    const beda = filteredData.length - sama;
    const totalByNominal = filteredData.reduce(
      (s, item) => s + parseNominal(item?.daspen),
      0,
    );
    const totalBySinkron = filteredData.reduce(
      (s, item) => s + parseNominal(item?.syncSumbangan),
      0,
    );
    const totalSumbangan = filteredData.reduce(
      (s, item) => s + getSumbanganAmount(item),
      0,
    );
    const kategori = { I: { count: 0, nominal: 0 }, II: { count: 0, nominal: 0 }, III: { count: 0, nominal: 0 } };
    filteredData.forEach((item) => {
      const key = normalizeKategori(item?.kategoriDaspen);
      if (kategori[key]) {
        kategori[key].count += 1;
        kategori[key].nominal += parseNominal(item?.daspen);
      }
    });
    return { sama, beda, totalByNominal, totalBySinkron, totalSumbangan, kategori };
  }, [filteredData]);

  const totalPages =
    pageSize === "all"
      ? 1
      : Math.max(1, Math.ceil(filteredData.length / pageSize));
  const startIndex = pageSize === "all" ? 0 : (currentPage - 1) * pageSize;
  const pageRows =
    pageSize === "all"
      ? filteredData
      : filteredData.slice(startIndex, startIndex + pageSize);

  const toggleSidebar = () => {
    const next = !isSidebarOpen;
    setIsSidebarOpen(next);
    localStorage.setItem("isSidebarOpen", next);
  };

  const handleSyncAll = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      await GlobalApi.syncAllDaspen();
      toast.success("Sinkronisasi daspen selesai. Data diperbarui.");
      const res = await GlobalApi.getNominalAggregatedData("");
      const apiData = Array.isArray(res) ? res : res?.data || [];
      setData(apiData.filter((item) => !(item?.cabang === "Total" && !item?.unitKerja)));
    } catch (error) {
      console.error("Gagal sinkronisasi daspen:", error);
      toast.error("Gagal sinkronisasi daspen. Coba lagi.");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50/70 text-slate-800 pt-14">
      <Toaster position="top-right" />
      {isMobile ? (
        <HeaderMobile showBack={false} />
      ) : (
        <HeaderHome showBack={false} />
      )}
      <div className="flex-1">
        <Sidebar
          isSidebarOpen={isSidebarOpen}
          toggleSidebar={toggleSidebar}
        />
        <main
          className={`transition-all duration-300 ease-in-out ${
            isSidebarOpen ? "ml-64" : "ml-0"
          }`}
        >
          <div className="px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1536px] py-6 md:py-8 space-y-5">
            <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-r from-teal-800 via-teal-700 to-emerald-800 px-5 py-6 text-white shadow-lg sm:px-8 sm:py-8">
              <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-emerald-300/15 blur-3xl" />
              <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-teal-100 backdrop-blur-md">
                    <span className="h-2 w-2 rounded-full bg-emerald-300" />
                    Sinkronisasi Data
                  </span>
                  <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                    Sinkron Daspen
                  </h1>
                  <p className="mt-1.5 max-w-2xl text-xs font-medium leading-relaxed text-teal-100/90 sm:text-sm">
                    Bandingkan data hasil sinkronisasi file dengan data Daspen by
                    Nominal per anggota untuk memastikan kesesuaian unit kerja dan
                    nominal.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSyncAll}
                  disabled={syncing}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-extrabold text-white shadow-lg transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {syncing ? (
                    <ClipLoader size={16} color="#0f766e" />
                  ) : (
                    <FaSyncAlt />
                  )}
                  {syncing ? "Menyinkronkan..." : "Sinkronkan Semua"}
                </button>
              </div>
            </section>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {[
                {
                  label: "Data Ditampilkan",
                  value: filteredData.length,
                  color: "text-slate-900",
                  icon: <FaDatabase />,
                },
                {
                  label: "Sama",
                  value: stats.sama,
                  color: "text-emerald-700",
                  icon: <FaCheckCircle />,
                },
                {
                  label: "Beda",
                  value: stats.beda,
                  color: "text-rose-600",
                  icon: <FaExclamationCircle />,
                },
                {
                  label: "Total Daspen",
                  value: `Rp ${formatNominal(stats.totalByNominal)}`,
                  color: "text-teal-700",
                  icon: <FaMoneyBillWave />,
                },
                {
                  label: "Jumlah Sumbangan",
                  value: `Rp ${formatNominal(stats.totalSumbangan)}`,
                  color: "text-indigo-700",
                  icon: <FaMoneyBillWave />,
                },
              ].map((item, i) => (
                <div
                  key={i}
                  className="rounded-[24px] border border-slate-200/80 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                      {item.label}
                    </span>
                    <span className={`text-sm ${item.color}`}>{item.icon}</span>
                  </div>
                  <p
                    className={`mt-2 text-lg font-extrabold tracking-tight sm:text-xl ${item.color} break-words`}
                  >
                    {loading ? "..." : item.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-[24px] border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label className={LABEL_CLASS}>Cabang</label>
                  <select
                    value={selectedCabang}
                    onChange={(e) => setSelectedCabang(e.target.value)}
                    className={FIELD_CLASS}
                  >
                    <option value="">Semua Cabang</option>
                    {cabangList.map((c, i) => {
                      const name =
                        c.kecamatan || c.namaCabang || c.cabang || String(c);
                      return (
                        <option key={i} value={name}>
                          {name}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Unit Kerja</label>
                  <select
                    value={selectedUnitKerja}
                    onChange={(e) => setSelectedUnitKerja(e.target.value)}
                    className={FIELD_CLASS}
                  >
                    <option value="">Semua Unit Kerja</option>
                    {unitKerjaList.map((u, i) => {
                      const name = u.namaUnitKerja || u.unitKerja || String(u);
                      return (
                        <option key={i} value={name}>
                          {name}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Keterangan</label>
                  <select
                    value={keteranganFilter}
                    onChange={(e) => setKeteranganFilter(e.target.value)}
                    className={FIELD_CLASS}
                  >
                    <option value="">Semua Keterangan</option>
                    <option value="Sama">Sama</option>
                    <option value="Beda">Beda</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Tampilkan</label>
                  <select
                    value={pageSize}
                    onChange={(e) =>
                      setPageSize(
                        e.target.value === "all" ? "all" : Number(e.target.value),
                      )
                    }
                    className={FIELD_CLASS}
                  >
                    <option value={20}>20 data</option>
                    <option value={50}>50 data</option>
                    <option value={100}>100 data</option>
                    <option value="all">Semua data</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Pencarian</label>
                  <div className="relative">
                    <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                    <input
                      type="text"
                      placeholder="Cari nama, NIP, unit..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className={`${FIELD_CLASS} pl-9`}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-[24px] border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Rekap Kategori Daspen & Sumbangan
                </h3>
                <span className="text-[11px] font-semibold text-slate-500">
                  Berdasarkan data yang tampil
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {["I", "II", "III"].map((key) => (
                  <div
                    key={key}
                    className="rounded-2xl border border-teal-100 bg-teal-50/70 p-3"
                  >
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-teal-700">
                      Kategori {key}
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-slate-900 break-words">
                      {loading ? "..." : `Rp ${formatNominal(stats.kategori[key].nominal)}`}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                      {loading ? "..." : `${stats.kategori[key].count} anggota`}
                    </p>
                  </div>
                ))}
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500">
                    Total Daspen
                  </p>
                  <p className="mt-1 text-sm font-extrabold text-slate-900 break-words">
                    {loading ? "..." : `Rp ${formatNominal(stats.totalByNominal)}`}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                    I + II + III + lainnya
                  </p>
                </div>
                <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-700">
                    Jumlah Sumbangan
                  </p>
                  <p className="mt-1 text-sm font-extrabold text-indigo-900 break-words">
                    {loading ? "..." : `Rp ${formatNominal(stats.totalSumbangan)}`}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                    Total rincian sumbangan
                  </p>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="flex justify-center rounded-[24px] border border-slate-200/80 bg-white py-16">
                <ClipLoader size={38} color="#0d9488" />
              </div>
            ) : (
              <div className="overflow-hidden rounded-[24px] border border-slate-200/80 bg-white shadow-sm">
                {/* Mobile card view */}
                <div className="space-y-3 p-3 md:hidden">
                  {pageRows.length > 0 ? (
                    pageRows.map((item, idx) => {
                      const cmp = getComparison(item);
                      return (
                        <article
                          key={idx}
                          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                        >
                          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                            <div className="min-w-0">
                              <p className="text-sm font-extrabold text-slate-900 break-words">
                                {item?.namaAnggota || item?.nama || "-"}
                              </p>
                              <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                                NIP {item?.nip || "-"} · {item?.cabang || "-"}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                                cmp.same
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {cmp.label}
                            </span>
                          </div>
                          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                            <div className="rounded-xl bg-slate-50 p-2.5">
                              <p className="text-[10px] font-bold uppercase text-slate-400">
                                Data Daspen Online
                              </p>
                              <p className="mt-1 font-semibold text-slate-700 break-words">
                                {item?.syncUnitKerja || "-"}
                              </p>
                              <p className="mt-0.5 font-extrabold text-slate-900">
                                {formatNominal(cmp.syncNom)}
                              </p>
                            </div>
                            <div className="rounded-xl bg-teal-50/70 p-2.5">
                              <p className="text-[10px] font-bold uppercase text-teal-700">
                                Data di Sanduka
                              </p>
                              <p className="mt-1 font-semibold text-slate-700 break-words">
                                {item?.unitKerja || "-"}
                              </p>
                              <p className="mt-0.5 font-extrabold text-teal-800">
                                {formatNominal(cmp.baseNom)}
                              </p>
                            </div>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-2.5 py-2 text-[11px] font-semibold text-slate-600">
                            <span>
                              Kategori{" "}
                              <strong className="text-slate-900">
                                {normalizeKategori(item?.kategoriDaspen)}
                              </strong>
                            </span>
                            <span>
                              Sumbangan{" "}
                              <strong className="text-indigo-700">
                                Rp {formatNominal(getSumbanganAmount(item))}
                              </strong>
                            </span>
                          </div>
                        </article>
                      );
                    })
                  ) : (
                    <div className="py-12 text-center text-sm font-semibold text-slate-500">
                      Tidak ada data yang cocok.
                    </div>
                  )}
                </div>

                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[1250px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="bg-slate-900 text-[11px] font-bold uppercase tracking-wide text-white">
                        <th className="px-4 py-3.5 text-center w-14">No</th>
                        <th className="px-4 py-3.5">Cabang</th>
                        <th className="px-4 py-3.5">NIP</th>
                        <th className="px-4 py-3.5">Nama</th>
                        <th className="px-4 py-3.5 text-center">Kategori</th>
                        <th className="px-4 py-3.5">
                          Data Daspen Online (Unit / Kategori / Nominal)
                        </th>
                        <th className="px-4 py-3.5">
                          Data di Sanduka (Unit / Kategori / Nominal / Sumbangan)
                        </th>
                        <th className="px-4 py-3.5 text-center">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pageRows.length > 0 ? (
                        pageRows.map((item, idx) => {
                          const cmp = getComparison(item);
                          return (
                            <tr
                              key={idx}
                              className="text-xs transition hover:bg-teal-50/40 xl:text-sm"
                            >
                              <td className="px-4 py-3.5 text-center font-bold text-slate-400">
                                {startIndex + idx + 1}
                              </td>
                              <td className="px-4 py-3.5 font-semibold text-slate-700">
                                {item?.cabang || "-"}
                              </td>
                              <td className="px-4 py-3.5 font-mono text-slate-600">
                                {item?.nip || "-"}
                              </td>
                              <td className="px-4 py-3.5 font-bold text-slate-900">
                                {item?.namaAnggota || item?.nama || "-"}
                              </td>
                              <td className="px-4 py-3.5 text-center">
                                <span className="inline-flex min-w-8 items-center justify-center rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-extrabold text-violet-700 border border-violet-200">
                                  {normalizeKategori(item?.kategoriDaspen)}
                                </span>
                              </td>
                              <td className="px-4 py-3.5">
                                <p className="font-semibold text-slate-700 break-words">
                                  {item?.syncUnitKerja || "-"}
                                </p>
                                <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                                  Kategori {normalizeKategori(item?.kategoriDaspen)}
                                </p>
                                <p className="mt-0.5 font-mono font-bold text-slate-900">
                                  {formatNominal(cmp.syncNom)}
                                </p>
                              </td>
                              <td className="px-4 py-3.5">
                                <p className="font-semibold text-slate-700 break-words">
                                  {item?.unitKerja || "-"}
                                </p>
                                <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                                  Kategori {normalizeKategori(item?.kategoriDaspen)}
                                </p>
                                <p className="mt-0.5 font-mono font-bold text-teal-800">
                                  {formatNominal(cmp.baseNom)}
                                </p>
                                <p className="mt-0.5 text-[11px] font-bold text-indigo-700">
                                  Sumbangan Rp {formatNominal(getSumbanganAmount(item))}
                                </p>
                              </td>
                              <td className="px-4 py-3.5 text-center">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold border whitespace-nowrap ${
                                    cmp.same
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                      : "bg-rose-50 text-rose-700 border-rose-200"
                                  }`}
                                >
                                  {cmp.same ? (
                                    <FaCheckCircle className="text-[11px]" />
                                  ) : (
                                    <FaExclamationCircle className="text-[11px]" />
                                  )}
                                  {cmp.label}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td
                            colSpan="8"
                            className="px-4 py-16 text-center text-sm font-semibold text-slate-500"
                          >
                            Tidak ada data yang cocok.
                          </td>
                        </tr>
                      )}
                    </tbody>
                    <tfoot className="bg-slate-900 font-bold text-xs text-white">
                      <tr>
                        <td colSpan="5" className="px-4 py-4 uppercase tracking-wider">
                          Total data ditampilkan ({filteredData.length})
                        </td>
                        <td className="px-4 py-4 text-right font-mono">
                          Rp {formatNominal(stats.totalBySinkron)}
                        </td>
                        <td className="px-4 py-4 text-right font-mono text-teal-200">
                          Rp {formatNominal(stats.totalByNominal)}
                        </td>
                        <td className="px-4 py-4 text-center">
                          {stats.sama} sama · {stats.beda} beda
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <div className="flex flex-col gap-3 border-t border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs font-semibold text-slate-600">
                    Halaman {currentPage} dari {totalPages} ({filteredData.length}{" "}
                    data)
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-slate-100 px-4 text-xs font-bold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <FaArrowLeft size={11} /> Prev
                    </button>
                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => setCurrentPage((p) => p + 1)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-600 px-4 text-xs font-bold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next <FaArrowRight size={11} />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
