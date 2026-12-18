"use client";
import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import HeaderMenu from "@/app/_components/HeaderMenu";
import HeaderMobile from "@/app/_components/HeaderMobile";
import Sidebar from "@/app/_components/Sidebar";
import GlobalApi from "@/app/_utils/GlobalApi";
import { motion, AnimatePresence } from "framer-motion";
import SummaryCards from "./components/SummaryCards";
import AIInsight from "./components/AIInsight";
import QuickActions from "./components/QuickActions";
import AIChat from "./components/AIChat";
import { FaCalendarAlt, FaFilter, FaChartBar, FaEye, FaCheckCircle, FaTimesCircle } from "react-icons/fa";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agt", "Sep", "Okt", "Nov", "Des"];

export default function KeuanganNew() {
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    sanduka: { saldo: 0, pemasukan: 0, pengeluaran: 0 },
    organisasi: { saldo: 0, pemasukan: 0, pengeluaran: 0 },
  });
  const [activeModule, setActiveModule] = useState("sanduka");
  const [insights, setInsights] = useState([]);
  const [tableData, setTableData] = useState([]);
  const [tableLoading, setTableLoading] = useState(true);

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());

  const [userRole, setUserRole] = useState(null);
  const [userCabang, setUserCabang] = useState("");

  useEffect(() => {
    setUserRole(sessionStorage.getItem("role"));
    setUserCabang((sessionStorage.getItem("cabang") || "").toUpperCase());
  }, []);

  const formatCurrency = (val) =>
    new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(val || 0);

  const normalizeCabangKey = (value) =>
    (value || "").toString().trim().replace(/\s+/g, " ").toUpperCase();

  const parseCurrency = (value) => {
    if (!value) return 0;
    if (typeof value === "number") return value;
    const cleaned = value.toString().replace(/[^0-9,-]/g, "").replace(",", ".");
    return parseFloat(cleaned) || 0;
  };

  useEffect(() => {
    const sidebarState = localStorage.getItem("isSidebarOpen") === "true";
    setIsSidebarOpen(sidebarState);
    fetchFinancialData();
  }, []);

  useEffect(() => {
    fetchTableData();
  }, [selectedMonth, selectedYear]);

  const fetchTableData = useCallback(async () => {
    setTableLoading(true);
    try {
      const [transaksiCabangRes, balancingRes, orgRes] = await Promise.all([
        GlobalApi.getTransaksiCabangByBulanTahun(selectedMonth, selectedYear),
        GlobalApi.getBalancingSummaryPerCabang(selectedMonth, selectedYear),
        GlobalApi.getPemasukanUmum(),
      ]);

      const cabangTransData = Array.isArray(transaksiCabangRes) ? transaksiCabangRes : transaksiCabangRes?.data || [];
      const balancingSummaryData = Array.isArray(balancingRes) ? balancingRes : [];

      // Transaksi cabang: group by cabang (normalized), sum tagihan (excl Pemasukan Dari Bank) and pembayaran
      const tcGrouped = {};
      cabangTransData.forEach((item) => {
        const cabang = (item.cabang || "Lainnya").trim().toUpperCase();
        if (!tcGrouped[cabang]) {
          tcGrouped[cabang] = { cabang: item.cabang || "Lainnya", target: 0, realisasi: 0 };
        }
        if ((item.pos || "").toUpperCase() !== "PEMASUKAN DARI BANK") {
          const ket = (item.keterangan || "").trim();
          const norm = (item.pos || "").toUpperCase();
          const isTunggakan = ket.toLowerCase().includes("tunggakan") || norm.includes("PIUTANG");
          let tagihanItem = Number(item.tagihan || 0);
          const pembayaranItem = Number(item.pembayaran || 0);
          if (isTunggakan && tagihanItem === 0 && pembayaranItem > 0) {
            tagihanItem = pembayaranItem;
          }
          tcGrouped[cabang].target += tagihanItem;
        }
        tcGrouped[cabang].realisasi += Number(item.pembayaran || 0);
      });

      // Balancing summary per cabang
      const balGrouped = {};
      balancingSummaryData.forEach((item) => {
        const cabang = (item.cabang || "Lainnya").trim().toUpperCase();
        balGrouped[cabang] = {
          target: Number(item.target || 0),
          potBank: Number(item.potBank || 0),
          iuranAnggota: Number(item.iuranAnggota || 0),
          iuranSanduka: Number(item.iuranSanduka || 0),
          iuranDaspen: Number(item.iuranDaspen || 0),
          iuranDerap: Number(item.iuranDerap || 0),
          iuranKalender: Number(item.iuranKalender || 0),
          iuranSumbangan: Number(item.iuranSumbangan || 0),
        };
      });


      // Parse pemasukan organisasi for realisasi per cabang
      const orgPayments = {};
      if (orgRes && Array.isArray(orgRes)) {
        orgRes.forEach((item) => {
          const cabangValue =
            typeof item.cabang === "object"
              ? item.cabang?.kecamatan || item.cabang?.cabang || item.cabang?.namaCabang
              : item.cabang;
          const cabangName = cabangValue || item.namaCabang || item.nama_cabang || "";
          const cabangKey = cabangName.trim().toUpperCase();
          if (!cabangKey) return;
          const setoranBulan = Number(item.setoranBulan || item.setoran_bulan || 0);
          const setoranTahun = Number(item.setoranTahun || item.setoran_tahun || 0);
          if (setoranBulan !== selectedMonth || setoranTahun !== selectedYear) return;
          const nominal = parseCurrency(item.nominal || item.debet || item.debit);
          orgPayments[cabangKey] = (orgPayments[cabangKey] || 0) + nominal;
        });
      }

      // Only include cabang with transaksi_cabang data
      const grouped = {};
      Object.keys(tcGrouped).forEach((cabang) => {
        const tc = tcGrouped[cabang];
        const bal = balGrouped[cabang];
        let target = tc.target;
        let realisasi = 0;

        // realisasi = transaksi_cabang pembayaran for Pemasukan Dari Bank + potBank
        const tcRealisasi = cabangTransData
          .filter((t) => (t.cabang || "").trim().toUpperCase() === cabang && (t.pos || "").toUpperCase() === "PEMASUKAN DARI BANK")
          .reduce((s, t) => s + Number(t.pembayaran || t.tagihan || 0), 0);
        realisasi = tcRealisasi + (bal?.potBank || 0);

        // Add organisasi payments
        if (orgPayments[cabang]) {
          realisasi += orgPayments[cabang];
        }

        // Pos-pos tagihan (non-bank) for this cabang
        const nonBankTrans = cabangTransData.filter(
          (t) => (t.cabang || "").trim().toUpperCase() === cabang && (t.pos || "").toUpperCase() !== "PEMASUKAN DARI BANK"
        );

        // Group items by pos and tunggakan status
        const posMap = {};
        nonBankTrans.forEach((t) => {
          const rawPos = (t.pos || "Lain-lain").trim();
          const ket = (t.keterangan || "").trim();
          const isTunggakan = ket.toLowerCase().includes("tunggakan") || rawPos.toUpperCase().includes("PIUTANG");
          const posKey = isTunggakan && ket ? `${rawPos.toUpperCase()} (${ket})` : rawPos.toUpperCase();

          let tagihanItem = Number(t.tagihan || 0);
          const pembayaranItem = Number(t.pembayaran || 0);
          if (isTunggakan && tagihanItem === 0 && pembayaranItem > 0) {
            tagihanItem = pembayaranItem;
          }

          if (!posMap[posKey]) {
            posMap[posKey] = {
              pos: rawPos.toUpperCase(),
              label: posKey,
              tagihan: 0,
              pembayaran: 0,
              keterangan: ket,
              isTunggakan,
            };
          }
          posMap[posKey].tagihan += tagihanItem;
          posMap[posKey].pembayaran += pembayaranItem;
        });

        const posList = Object.values(posMap);
        const totalBayar = posList.reduce((s, p) => s + p.pembayaran, 0);

        // Calculate shortages per pos (Tagihan > Pembayaran)
        const unpaidPosts = [];
        posList.forEach((p) => {
          const kurangPos = p.tagihan - p.pembayaran;
          if (kurangPos > 0) {
            unpaidPosts.push({
              nama: p.label,
              kurang: kurangPos,
              tagihan: p.tagihan,
              pembayaran: p.pembayaran,
              keterangan: `Tagihan ${formatCurrency(p.tagihan)} • Bayar ${formatCurrency(p.pembayaran)}`,
              tipe: "pos",
            });
          }
        });

        // Calculate shortage on Realisasi Bank vs Pembayaran
        const selisihBank = realisasi - totalBayar;
        const bankList = [];
        if (selisihBank < 0) {
          const kurangBank = Math.abs(selisihBank);
          bankList.push({
            nama: "Transfer System Bank",
            kurang: kurangBank,
            tagihan: totalBayar,
            pembayaran: realisasi,
            keterangan: `Realisasi Bank (${formatCurrency(realisasi)}) < Pembayaran (${formatCurrency(totalBayar)})`,
            tipe: "bank",
          });
        }

        const sumberKekurangan = [...unpaidPosts, ...bankList];
        const selisih = target - realisasi;
        const kekurangan = selisih > 0 ? selisih : 0;

        if (kekurangan > 0 && sumberKekurangan.length === 0) {
          sumberKekurangan.push({
            nama: "Selisih Target & Realisasi",
            kurang: kekurangan,
            tagihan: target,
            pembayaran: realisasi,
            keterangan: `Target (${formatCurrency(target)}) belum tertutup Realisasi (${formatCurrency(realisasi)})`,
            tipe: "general",
          });
        }

        grouped[cabang] = {
          cabang: tc.cabang,
          target,
          realisasi,
          totalBayar,
          kekurangan,
          selisihBank,
          sumberKekurangan,
          posList,
        };
      });

      setTableData(Object.values(grouped).sort((a, b) => a.cabang.localeCompare(b.cabang)));
    } catch (error) {
      console.error("Error fetching table data:", error);
    } finally {
      setTableLoading(false);
    }
  }, [selectedMonth, selectedYear]);

  const cleanNumber = (val) => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    const cleaned = val.toString().replace(/[^0-9]/g, "");
    return parseInt(cleaned) || 0;
  };

  const fetchFinancialData = async () => {
    setLoading(true);
    try {
      const [responseSanduka, responseOrganisasi] = await Promise.all([
        GlobalApi.getSaldoSanduka(),
        GlobalApi.getSaldoOrganisasi(),
      ]);

      const sandukaSaldo = cleanNumber(responseSanduka.saldo_akhir_sanduka);
      const sandukaMasuk = cleanNumber(responseSanduka.total_masuk);
      const sandukaKeluar = cleanNumber(responseSanduka.total_keluar);

      const organisasiSaldo = cleanNumber(responseOrganisasi.saldo_akhir_organisasi);
      const organisasiMasuk = cleanNumber(responseOrganisasi.total_masuk);
      const organisasiKeluar = cleanNumber(responseOrganisasi.total_keluar);

      setData({
        sanduka: { saldo: sandukaSaldo, pemasukan: sandukaMasuk, pengeluaran: sandukaKeluar },
        organisasi: { saldo: organisasiSaldo, pemasukan: organisasiMasuk, pengeluaran: organisasiKeluar }
      });
    } catch (error) {
      console.error("Error fetching financial data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (loading) return;
    const currentModule = activeModule === "sanduka" ? "Sanduka" : "Organisasi";
    const currentData = data[activeModule];
    const newInsights = [
      `Saldo ${currentModule} saat ini mencapai ${formatCurrency(currentData.saldo)}.`,
      `Tren pemasukan ${currentModule} bulan ini menunjukkan kenaikan positif dari sektor iuran.`,
      `Disarankan untuk meninjau kembali laporan ${currentModule} secara berkala untuk menjaga transparansi.`,
    ];
    setInsights(newInsights);
  }, [activeModule, data, loading]);

  const toggleSidebar = () => {
    const newState = !isSidebarOpen;
    setIsSidebarOpen(newState);
    localStorage.setItem("isSidebarOpen", newState);
  };

  const isSuperAdmin = userRole === "SUPERADMIN";
  const isAdminOrSuperAdmin = userRole === "SUPERADMIN" || userRole === "ADMIN";
  const filteredCabangData = isSuperAdmin
    ? tableData
    : tableData.filter(r => r.cabang.toUpperCase() === userCabang);

  const totalTarget = filteredCabangData.reduce((sum, row) => sum + row.target, 0);
  const totalRealisasi = filteredCabangData.reduce((sum, row) => sum + row.realisasi, 0);
  const totalSelisih = totalTarget - totalRealisasi;
  const totalKekurangan = filteredCabangData.reduce((sum, row) => sum + Math.max(0, row.target - row.realisasi), 0);
  const totalKelebihan = filteredCabangData.reduce((sum, row) => sum + Math.max(0, row.realisasi - row.target), 0);

  if (userRole !== null && !isAdminOrSuperAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row overflow-hidden">
        <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} />
        <div className={`flex-1 transition-all duration-300 ${isSidebarOpen ? "md:ml-64" : "ml-0"}`}>
          <HeaderMenu toggleSidebar={toggleSidebar} isSidebarOpen={isSidebarOpen} />
          <HeaderMobile toggleSidebar={toggleSidebar} />
          <main className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-10">
            <div className="flex flex-col items-center justify-center py-20">
              <p className="text-slate-600 font-bold text-base sm:text-lg text-center">Anda tidak memiliki akses ke halaman ini.</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const getRowMeta = (row) => {
    const selisih = row.target - row.realisasi;
    const kekurangan = selisih > 0 ? selisih : 0;
    const kelebihan = selisih < 0 ? -selisih : 0;
    const sumberText = (row.sumberKekurangan || [])
      .map((s) => (s.nama === "Transfer System Bank" ? "kurang" : s.nama))
      .join(", ");
    const tooltipText = (row.sumberKekurangan || [])
      .map((s) => `${s.nama}: -${formatCurrency(s.kurang)}${s.keterangan ? ` (${s.keterangan})` : ""}`)
      .join("\n");
    const nominalText =
      kekurangan > 0
        ? formatCurrency(kekurangan)
        : kelebihan > 0
        ? formatCurrency(kelebihan)
        : "Rp 0";
    return { selisih, kekurangan, kelebihan, sumberText, tooltipText, nominalText };
  };
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row overflow-hidden">
      <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} />

      <div className={`flex-1 transition-all duration-300 ${isSidebarOpen ? "md:ml-64" : "ml-0"}`}>
        <HeaderMenu toggleSidebar={toggleSidebar} isSidebarOpen={isSidebarOpen} />
        <HeaderMobile toggleSidebar={toggleSidebar} />

        <main className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-10">
          {/* Top Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 md:mb-8 gap-4">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
            >
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                Target <span className="text-emerald-600">&</span> Realisasi{" "}
                <span className="text-blue-600">Keuangan</span>
              </h1>
              <p className="text-slate-600 text-sm sm:text-base font-medium">Kelola target dan realisasi iuran</p>
            </motion.div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 bg-emerald-50 text-emerald-700 border-r border-slate-100">
                  <FaCalendarAlt className="text-sm" />
                </div>
                <div className="flex items-center px-1">
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                    className="bg-transparent border-none text-sm font-bold text-slate-700 focus:ring-0 cursor-pointer pl-3 pr-8 appearance-none bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2224%22%20height%3D%2224%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%2394a3b8%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%3E%3C%2Fpolyline%3E%3C%2Fsvg%3E')] bg-[length:16px] bg-[right_8px_center] bg-no-repeat"
                  >
                    {MONTHS.map((m, i) => (
                      <option key={i} value={i + 1}>{m}</option>
                    ))}
                  </select>
                  <div className="w-[1px] h-4 bg-slate-200" />
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                    className="bg-transparent border-none text-sm font-bold text-slate-700 focus:ring-0 cursor-pointer pl-3 pr-8 appearance-none bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2224%22%20height%3D%2224%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%2394a3b8%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%3E%3C%2Fpolyline%3E%3C%2Fsvg%3E')] bg-[length:16px] bg-[right_8px_center] bg-no-repeat"
                  >
                    {Array.from({ length: new Date().getFullYear() + 2 - 2020 + 1 }, (_, i) => 2020 + i).map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-100 transition-all cursor-pointer group">
                <FaFilter className="group-hover:rotate-180 transition-transform duration-500" />
              </div>
            </div>
          </div>

          {/* Module & View Switcher - only for super admin */}
          {isSuperAdmin && (
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 md:mb-8 gap-4">
              <div className="flex bg-slate-100 p-1.5 rounded-2xl w-full sm:w-fit shadow-inner">
                <button
                  onClick={() => setActiveModule("sanduka")}
                  className={`flex-1 sm:flex-none px-5 sm:px-8 py-2.5 rounded-xl font-bold text-sm sm:text-base transition-all duration-300 ${activeModule === "sanduka"
                    ? "bg-white text-emerald-700 shadow-md scale-100"
                    : "text-slate-600 hover:text-slate-900 scale-95"
                    }`}
                >
                  Sanduka
                </button>
                <button
                  onClick={() => setActiveModule("organisasi")}
                  className={`flex-1 sm:flex-none px-5 sm:px-8 py-2.5 rounded-xl font-bold text-sm sm:text-base transition-all duration-300 ${activeModule === "organisasi"
                    ? "bg-white text-blue-700 shadow-md scale-100"
                    : "text-slate-600 hover:text-slate-900 scale-95"
                    }`}
                >
                  Organisasi
                </button>
              </div>
              <div></div>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              key={activeModule}
            >
              {isSuperAdmin && (
                <SummaryCards
                  saldo={data[activeModule].saldo}
                  pemasukan={data[activeModule].pemasukan}
                  pengeluaran={data[activeModule].pengeluaran}
                  loading={loading}
                  type={activeModule}
                />
              )}

              {isSuperAdmin && <AIInsight insights={insights} loading={loading} />}

              <QuickActions />

              {/* Target & Realisasi Table Section */}
              <div className="bg-white rounded-3xl sm:rounded-[32px] p-4 sm:p-6 md:p-8 shadow-xl border border-slate-200 mt-6 md:mt-8 overflow-hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 md:mb-6">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                      Data Setoran <span className="text-emerald-600">Per Cabang</span>
                    </h2>
                    <p className="text-xs sm:text-sm font-medium text-slate-600 mt-1">
                      Target dan realisasi iuran berdasarkan wilayah
                    </p>
                  </div>
                </div>

                {/* Mobile: card view */}
                <div className="md:hidden space-y-3">
                  {tableLoading ? (
                    Array(4).fill(0).map((_, i) => (
                      <div key={i} className="animate-pulse rounded-2xl border border-slate-200 p-4 space-y-3">
                        <div className="h-4 w-32 bg-slate-100 rounded-full" />
                        <div className="grid grid-cols-2 gap-2">
                          <div className="h-12 bg-slate-100 rounded-xl" />
                          <div className="h-12 bg-slate-100 rounded-xl" />
                        </div>
                        <div className="h-14 bg-slate-100 rounded-xl" />
                      </div>
                    ))
                  ) : filteredCabangData.length > 0 ? (
                    filteredCabangData.map((row, i) => {
                      const { kekurangan, kelebihan, sumberText, tooltipText, nominalText } = getRowMeta(row);
                      return (
                        <div key={i} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0">
                                {i + 1}
                              </span>
                              <span className="font-bold text-slate-900 uppercase text-sm truncate">
                                {row.cabang}
                              </span>
                            </div>
                            <button
                              onClick={() => router.push(`/keuangan-new/detail?cabang=${encodeURIComponent(row.cabang)}&bulan=${selectedMonth}&tahun=${selectedYear}`)}
                              className="shrink-0 inline-flex items-center gap-1.5 bg-slate-100 hover:bg-emerald-600 hover:text-white text-slate-700 px-3 py-2 rounded-xl text-xs font-bold transition-all active:scale-95"
                            >
                              <FaEye className="text-xs" />
                              DETAIL
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2 mb-3">
                            <div className="rounded-xl bg-slate-50 p-2.5 min-w-0">
                              <div className="text-xs text-slate-500 mb-0.5">Target</div>
                              <div className="font-bold text-sm text-slate-800 break-words">{formatCurrency(row.target)}</div>
                            </div>
                            <div className="rounded-xl bg-emerald-50 p-2.5 min-w-0">
                              <div className="text-xs text-slate-600 mb-0.5">Realisasi</div>
                              <div className="font-bold text-sm text-emerald-700 break-words">{formatCurrency(row.realisasi)}</div>
                            </div>
                          </div>

                          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                              Keterangan
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                              <span className={`font-bold text-sm whitespace-nowrap ${kekurangan > 0 ? "text-rose-600" : kelebihan > 0 ? "text-emerald-700" : "text-slate-600"}`}>
                                {nominalText}
                              </span>
                              {kekurangan > 0 && sumberText && (
                                <span className="text-xs font-semibold text-rose-600 cursor-help" title={tooltipText || undefined}>
                                  ({sumberText})
                                </span>
                              )}
                              {kelebihan > 0 && (
                                <span className="text-xs font-semibold text-emerald-700">(LEBIH)</span>
                              )}
                              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${kekurangan > 0 ? "bg-rose-50 text-rose-700 border-rose-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"}`}>
                                {kekurangan > 0 ? (
                                  <><FaTimesCircle className="text-[11px]" /> KEKURANGAN</>
                                ) : kelebihan > 0 ? (
                                  <><FaCheckCircle className="text-[11px]" /> LEBIH</>
                                ) : (
                                  <><FaCheckCircle className="text-[11px]" /> LUNAS</>
                                )}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="py-12 text-center">
                      <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mb-3 mx-auto">
                        <FaChartBar className="text-slate-400" />
                      </div>
                      <p className="text-slate-600 font-semibold text-sm">Tidak ada data setoran untuk periode ini</p>
                    </div>
                  )}

                  {!tableLoading && filteredCabangData.length > 0 && (
                    <div className="rounded-2xl bg-slate-900 text-white p-4">
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-200 mb-3">Total</div>
                      <div className="grid grid-cols-2 gap-2 text-sm mb-3">
                        <div className="min-w-0">
                          <div className="text-xs text-slate-300">Target</div>
                          <div className="font-bold break-words">{formatCurrency(totalTarget)}</div>
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs text-slate-300">Realisasi</div>
                          <div className="font-bold text-emerald-300 break-words">{formatCurrency(totalRealisasi)}</div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                        <span className={`text-sm font-bold ${totalSelisih < 0 ? "text-emerald-300" : "text-rose-300"}`}>
                          {totalSelisih < 0 ? formatCurrency(totalKelebihan) : formatCurrency(totalKekurangan)}
                          {totalSelisih < 0 && <span className="text-xs ml-1">(LEBIH)</span>}
                        </span>
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${totalSelisih > 0 ? "bg-rose-500/20 text-rose-300 border-rose-500/30" : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"}`}>
                          {totalSelisih > 0 ? "KEKURANGAN" : totalSelisih < 0 ? "LEBIH" : "LUNAS"}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Desktop: table view, columns fit their content */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-auto min-w-full text-left">
                    <thead>
                      <tr className="text-slate-600 text-xs font-bold uppercase tracking-wider border-b border-slate-200 bg-slate-50">
                        <th className="py-3.5 px-3 text-center w-12 whitespace-nowrap">No</th>
                        <th className="py-3.5 px-3 whitespace-nowrap">Cabang</th>
                        <th className="py-3.5 px-3 text-right whitespace-nowrap">Target</th>
                        <th className="py-3.5 px-3 text-right whitespace-nowrap">Realisasi</th>
                        <th className="py-3.5 px-3 text-center whitespace-nowrap">Keterangan</th>
                        <th className="py-3.5 px-3 text-center whitespace-nowrap">View</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tableLoading ? (
                        Array(5).fill(0).map((_, i) => (
                          <tr key={i} className="animate-pulse">
                            <td className="py-5 px-3 text-center"><div className="h-4 w-6 bg-slate-100 mx-auto rounded-full" /></td>
                            <td className="py-5 px-3"><div className="h-4 w-32 bg-slate-100 rounded-full" /></td>
                            <td className="py-5 px-3 text-right"><div className="h-5 w-24 bg-slate-100 ml-auto rounded-full" /></td>
                            <td className="py-5 px-3 text-right"><div className="h-5 w-24 bg-slate-100 ml-auto rounded-full" /></td>
                            <td className="py-5 px-3 text-center"><div className="h-5 w-28 bg-slate-100 mx-auto rounded-full" /></td>
                            <td className="py-5 px-3 text-center"><div className="h-8 w-20 bg-slate-100 mx-auto rounded-xl" /></td>
                          </tr>
                        ))
                      ) : filteredCabangData.length > 0 ? (
                        filteredCabangData.map((row, i) => {
                          const { kekurangan, kelebihan, sumberText, tooltipText, nominalText } = getRowMeta(row);
                          return (
                            <tr key={i} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-4 px-3 text-center text-slate-500 font-semibold text-xs sm:text-sm">{i + 1}</td>
                              <td className="py-4 px-3">
                                <span className="font-bold text-slate-900 block uppercase text-sm tracking-tight whitespace-nowrap">{row.cabang}</span>
                              </td>
                              <td className="py-4 px-3 text-right">
                                <span className="font-semibold text-slate-800 text-sm whitespace-nowrap">{formatCurrency(row.target)}</span>
                              </td>
                              <td className="py-4 px-3 text-right">
                                <span className="font-bold text-emerald-700 text-sm whitespace-nowrap">{formatCurrency(row.realisasi)}</span>
                              </td>
                              <td className="py-4 px-3 text-center">
                                <div className="flex flex-col items-center gap-1.5">
                                  <span className={`font-bold text-sm whitespace-nowrap ${kekurangan > 0 ? "text-rose-600" : kelebihan > 0 ? "text-emerald-700" : "text-slate-600"}`}>
                                    {nominalText}
                                  </span>
                                  {kekurangan > 0 && sumberText && (
                                    <span
                                      className="text-xs font-semibold text-rose-600 tracking-tight cursor-help"
                                      title={tooltipText || undefined}
                                    >
                                      ({sumberText})
                                    </span>
                                  )}
                                  {kelebihan > 0 && (
                                    <span className="text-xs font-semibold text-emerald-700 tracking-tight">
                                      (LEBIH)
                                    </span>
                                  )}
                                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap ${kekurangan > 0
                                    ? "bg-rose-50 text-rose-700 border-rose-200"
                                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    }`}>
                                    {kekurangan > 0 ? (
                                      <><FaTimesCircle className="text-[11px]" /> KEKURANGAN</>
                                    ) : kelebihan > 0 ? (
                                      <><FaCheckCircle className="text-[11px]" /> LEBIH</>
                                    ) : (
                                      <><FaCheckCircle className="text-[11px]" /> LUNAS</>
                                    )}
                                  </span>
                                </div>
                              </td>
                              <td className="py-4 px-3 text-center">
                                <button
                                  onClick={() => router.push(`/keuangan-new/detail?cabang=${encodeURIComponent(row.cabang)}&bulan=${selectedMonth}&tahun=${selectedYear}`)}
                                  className="inline-flex items-center gap-2 bg-slate-100 hover:bg-emerald-600 hover:text-white text-slate-700 px-4 py-2 rounded-xl text-xs font-bold transition-all active:scale-95 whitespace-nowrap"
                                >
                                  <FaEye className="text-xs" />
                                  DETAIL
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan="6" className="py-16 px-4 text-center">
                            <div className="flex flex-col items-center">
                              <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mb-3">
                                <FaChartBar className="text-slate-400" />
                              </div>
                              <p className="text-slate-600 font-semibold">Tidak ada data setoran untuk periode ini</p>
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                    {filteredCabangData.length > 0 && (
                      <tfoot>
                        <tr className="bg-slate-900 text-white font-bold">
                          <td colSpan="2" className="px-4 py-4 text-xs sm:text-sm uppercase tracking-wider">Total</td>
                          <td className="px-4 py-4 text-right text-sm whitespace-nowrap">{formatCurrency(totalTarget)}</td>
                          <td className="px-4 py-4 text-right text-sm text-emerald-300 whitespace-nowrap">{formatCurrency(totalRealisasi)}</td>
                          <td className="px-4 py-4 text-center">
                            <div className="flex flex-col items-center gap-1.5">
                              <span className={`text-sm whitespace-nowrap ${totalSelisih < 0 ? "text-emerald-300" : "text-rose-300"}`}>
                                {totalSelisih < 0
                                  ? formatCurrency(totalKelebihan)
                                  : formatCurrency(totalKekurangan)}
                                {totalSelisih < 0 && <span className="text-xs ml-1">(LEBIH)</span>}
                              </span>
                              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap ${totalSelisih > 0
                                ? "bg-rose-500/20 text-rose-300 border-rose-500/30"
                                : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                                }`}>
                                {totalSelisih > 0 ? "KEKURANGAN" : totalSelisih < 0 ? "LEBIH" : "LUNAS"}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-4"></td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </main>
        {isSuperAdmin && <AIChat data={data[activeModule]} />}
      </div>
    </div>
  );
}
