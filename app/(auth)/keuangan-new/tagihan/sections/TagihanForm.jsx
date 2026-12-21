"use client";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FaPlus,
  FaTimes,
  FaBuilding,
  FaSearch,
  FaArrowUp,
  FaCheckDouble,
  FaEdit,
  FaTrash,
  FaInfoCircle,
  FaPrint,
  FaFileExcel,
  FaCog,
  FaTag
} from "react-icons/fa";
import BackButton from "../../components/BackButton";
import GlobalApi from "@/app/_utils/GlobalApi";
import * as XLSX from "xlsx";
import toast, { Toaster } from "react-hot-toast";

const EXCLUDED_TAGIHAN_POS = ["PEMASUKAN DARI BANK"];

const formatCurrency = (val) => new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0
}).format(val || 0);

const normalizePosKey = (value) =>
  String(value || "").trim().replace(/\s+/g, " ").toUpperCase();

const isExcludedTagihanPos = (pos) =>
  EXCLUDED_TAGIHAN_POS.includes(normalizePosKey(pos));

// Kelompokkan per cabang + pos supaya koreksi/kelebihan bayar satu pos
// tidak mengurangi kekurangan pos lain. Kekurangan dan kelebihan dihitung terpisah
// agar bisa ditampilkan sebagai "Kurang Rp ..." dan "Lebih Rp ...".
const getOutstandingTagihan = (rows = []) => {
  const groups = new Map();
  rows.forEach((t) => {
    if (isExcludedTagihanPos(t.pos)) return;
    const cabangKey = String(t.cabang || "").trim().replace(/\s+/g, " ").toUpperCase();
    const posKey = normalizePosKey(t.pos);
    const key = `${cabangKey}|${posKey}`;
    if (!groups.has(key)) groups.set(key, { tagihan: 0, pembayaran: 0 });
    const group = groups.get(key);
    group.tagihan += Number(t.tagihan || 0);
    group.pembayaran += Number(t.pembayaran || 0);
  });

  let kurang = 0;
  let lebih = 0;
  groups.forEach((group) => {
    const selisih = group.tagihan - group.pembayaran;
    if (selisih > 0) kurang += selisih;
    else if (selisih < 0) lebih += Math.abs(selisih);
  });
  return { kurang, lebih };
};

const buildTagihanSummary = (rows = []) => {
  const billableRows = rows.filter((t) => !isExcludedTagihanPos(t.pos));
  const { kurang, lebih } = getOutstandingTagihan(rows);
  return {
    totalTagihan: billableRows.reduce((s, t) => s + Number(t.tagihan || 0), 0),
    totalPembayaran: billableRows.reduce((s, t) => s + Number(t.pembayaran || 0), 0),
    sisa: kurang,
    totalKurang: kurang,
    totalLebih: lebih,
  };
};

const getSisaKeterangan = (ringkasan) => {
  const items = [];
  if (Number(ringkasan?.totalKurang || 0) > 0) {
    items.push({ label: "Kurang", value: Number(ringkasan.totalKurang), tone: "kurang" });
  }
  if (Number(ringkasan?.totalLebih || 0) > 0) {
    items.push({ label: "Lebih", value: Number(ringkasan.totalLebih), tone: "lebih" });
  }
  return items;
};

const getRowSisaTone = (t) => {
  if (isExcludedTagihanPos(t?.pos)) return "netral";
  const sisa = Number(t?.sisa) || 0;
  if (sisa > 0) return "kurang";
  if (sisa < 0) return "lebih";
  return "lunas";
};

const getRowSisaBadgeClass = (t) => {
  const tone = getRowSisaTone(t);
  if (tone === "kurang") return "bg-rose-50 text-rose-700";
  if (tone === "lebih") return "bg-emerald-50 text-emerald-700";
  return "bg-slate-100 text-slate-500";
};

const getRowSisaText = (t) => {
  const tone = getRowSisaTone(t);
  if (tone === "netral") return "Pembayaran bank";
  if (tone === "kurang") return `Kurang ${formatCurrency(Number(t.sisa))}`;
  if (tone === "lebih") return `Lebih ${formatCurrency(Math.abs(Number(t.sisa)))}`;
  return "Lunas";
};

const getRowSisaCellText = (t) => {
  const tone = getRowSisaTone(t);
  if (tone === "netral") return "-";
  if (tone === "kurang") return `Kurang ${formatCurrency(Number(t.sisa))}`;
  if (tone === "lebih") return `Lebih ${formatCurrency(Math.abs(Number(t.sisa)))}`;
  return "0";
};

const SisaTagihanLines = ({ summary, loading = false, dark = false, align = "left", className = "" }) => {
  if (loading) return <span className={className}>...</span>;
  const items = getSisaKeterangan(summary);
  const alignClass = align === "right" ? "items-end text-right" : "items-start text-left";
  if (!items.length) {
    return (
      <span className={`inline-flex flex-col ${alignClass} ${className}`}>
        <span className={dark ? "text-emerald-300" : "text-emerald-700"}>Lunas</span>
      </span>
    );
  }
  return (
    <span className={`inline-flex flex-col ${alignClass} gap-0.5 leading-tight ${className}`}>
      {items.map((item) => (
        <span
          key={item.tone}
          className={
            item.tone === "kurang"
              ? (dark ? "text-rose-300" : "text-rose-600")
              : (dark ? "text-emerald-300" : "text-emerald-700")
          }
        >
          {item.label} {formatCurrency(item.value)}
        </span>
      ))}
    </span>
  );
};

const TagihanForm = () => {
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState([]);
  const [monthFilter, setMonthFilter] = useState(String(new Date().getMonth() + 1).padStart(2, "0"));
  const [yearFilter, setYearFilter] = useState(new Date().getFullYear());
  const [searchQuery, setSearchQuery] = useState("");
  const [cabangFilter, setCabangFilter] = useState("");
  const [viewMode, setViewMode] = useState("rekap");
  const [userRole, setUserRole] = useState(null);
  const [userCabang, setUserCabang] = useState("");
  const isReadOnly = userRole === "ADMIN";

  const [summary, setSummary] = useState({
    totalTagihan: 0,
    totalPembayaran: 0,
    sisa: 0,
    totalKurang: 0,
    totalLebih: 0,
    totalTargetRealisasi: 0,
    sisaRealisasi: 0
  });

  const months = [
    { value: "01", label: "Januari" }, { value: "02", label: "Februari" },
    { value: "03", label: "Maret" }, { value: "04", label: "April" },
    { value: "05", label: "Mei" }, { value: "06", label: "Juni" },
    { value: "07", label: "Juli" }, { value: "08", label: "Agustus" },
    { value: "09", label: "September" }, { value: "10", label: "Oktober" },
    { value: "11", label: "November" }, { value: "12", label: "Desember" }
  ];
  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: new Date().getFullYear() + 2 - 2020 + 1 }, (_, i) => 2020 + i);

  const monthValueToLabel = Object.fromEntries(months.map(m => [m.value, m.label]));

  // Modal States
  const [showModalCabang, setShowModalCabang] = useState(false);
  const [showModalPos, setShowModalPos] = useState(false);
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => { },
    type: "danger",
    isLoading: false
  });

  const [transaksiSuksesTotal, setTransaksiSuksesTotal] = useState(0);
  const [tunggakanList, setTunggakanList] = useState([]);
  const [totalTunggakan, setTotalTunggakan] = useState(0);
  const [totalKekuranganBulanSebelumnya, setTotalKekuranganBulanSebelumnya] = useState(0);
  const [piutangCabangBulanLalu, setPiutangCabangBulanLalu] = useState(0);
  const [showTunggakan, setShowTunggakan] = useState(false);
  const [bankTargetMap, setBankTargetMap] = useState({});
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailCabang, setDetailCabang] = useState(null);

  // Data Lists
  const [posPenerimaanList, setPosPenerimaanList] = useState([]);
  const [posPenerimaanSandukaList, setPosPenerimaanSandukaList] = useState([]);

  const [cabangList, setCabangList] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // Form Cabang
  const [formCabang, setFormCabang] = useState({
    cabang: "",
    tanggalTransaksi: new Date().toISOString().split('T')[0],
    jenisPenerimaan: "Transfer",
    setoranBulan: months[new Date().getMonth()].value,
    setoranTahun: new Date().getFullYear(),
    items: [
      { pos: "", tagihan: "", pembayaran: "", keterangan: "" }
    ]
  });

  const fetchAuxData = async () => {
    try {
      const [resPosIn, resCabang, resPosLain, resPosPenerimaanSanduka] = await Promise.all([
        GlobalApi.getPosPenerimaanUmum(),
        GlobalApi.getCabang(),
        GlobalApi.getPosLainLain().catch(() => []),
        GlobalApi.getPosPenerimaanSanduka().catch(() => []),
      ]);
      const list = [...(resPosIn || [])];
      const existingNames = new Set(list.map((p) => (p.namaPosPenerimaan || "").trim().toUpperCase()));

      const posLainList = Array.isArray(resPosLain) ? resPosLain : resPosLain?.data || [];
      posLainList.forEach((item, idx) => {
        const name = (item.nama || "").trim();
        if (name && !existingNames.has(name.toUpperCase())) {
          list.push({ id: `lain-${idx}`, namaPosPenerimaan: name });
          existingNames.add(name.toUpperCase());
        }
      });

      if (!existingNames.has("LAIN-LAIN") && !existingNames.has("LAINLAIN")) {
        list.push({ id: "lain-default", namaPosPenerimaan: "Lain-Lain" });
      }

      setPosPenerimaanList(list.sort((a, b) => a.namaPosPenerimaan.localeCompare(b.namaPosPenerimaan)));
      setPosPenerimaanSandukaList(
        (Array.isArray(resPosPenerimaanSanduka) ? resPosPenerimaanSanduka : []).sort((a, b) =>
          String(a.namaPosPenerimaan || "").localeCompare(String(b.namaPosPenerimaan || "")),
        ),
      );
      setCabangList((resCabang.data || []).sort((a, b) => a.kecamatan.localeCompare(b.kecamatan)));
    } catch (error) {
      console.error("Error fetching aux data:", error);
    }
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [data, bankIuran] = await Promise.all([
        GlobalApi.getTransaksiCabangByBulanTahun(Number(monthFilter), Number(yearFilter)),
        GlobalApi.getRekapByPeriode(months.find(m => m.value === monthFilter)?.label, yearFilter).catch(() => []),
      ]);
      const rawList = Array.isArray(data) ? data : data?.data || [];

      const toArray = (d) => Array.isArray(d) ? d : d?.data || [];
      const bankMap = {};
      toArray(bankIuran).forEach(item => {
        const key = (item.cabang || "").toString().trim().replace(/\s+/g, " ").toUpperCase();
        if (key) {
          bankMap[key] = (bankMap[key] || 0) + Number(item.potonganBank || 0);
        }
      });
      setBankTargetMap(bankMap);

      const processed = rawList.map(item => {
        const t = Number(item.tagihan || 0);
        const p = Number(item.pembayaran || 0);
        return {
          ...item,
          tagihan: t,
          pembayaran: p,
          sisa: t - p,
          formattedDate: Array.isArray(item.tanggalTransaksi)
            ? `${String(item.tanggalTransaksi[2]).padStart(2, '0')}-${String(item.tanggalTransaksi[1]).padStart(2, '0')}-${item.tanggalTransaksi[0]}`
            : new Date(item.tanggalTransaksi).toLocaleDateString("id-ID")
        };
      });

      setTransactions(processed);
      const totalTarget = Object.values(bankMap).reduce((s, v) => s + v, 0);
      const ringkasan = buildTagihanSummary(processed);

      const pemasukanBankGlobal = rawList
        .filter(item => normalizePosKey(item.pos) === 'PEMASUKAN DARI BANK')
        .reduce((sum, item) => sum + Number(item.pembayaran || 0), 0);

      setSummary({
        totalTagihan: ringkasan.totalTagihan,
        totalPembayaran: ringkasan.totalPembayaran,
        sisa: ringkasan.sisa,
        totalKurang: ringkasan.totalKurang,
        totalLebih: ringkasan.totalLebih,
        totalTargetRealisasi: totalTarget + pemasukanBankGlobal,
        sisaRealisasi: ringkasan.totalPembayaran - (totalTarget + pemasukanBankGlobal)
      });
    } catch (error) {
      console.error("Error fetching cabang transactions:", error);
      toast.error("Gagal memuat data tagihan cabang.");
    } finally {
      setLoading(false);
    }
  }, [monthFilter, yearFilter]);

  useEffect(() => {
    fetchData();
    fetchAuxData();
  }, [fetchData]);

  // Read role and cabang from session for ADMIN restriction
  useEffect(() => {
    const storedRole = sessionStorage.getItem("role");
    const storedCabang = sessionStorage.getItem("cabang") || "";
    setUserRole(storedRole);
    setUserCabang(storedCabang);
    if (storedRole === "ADMIN" && storedCabang) {
      setCabangFilter(storedCabang);
    }
  }, []);

  const filteredTransactions = transactions.filter(t => {
    // Filter ketat berdasarkan tanggal transaksi
    if (t.tanggalTransaksi) {
      const txMonth = Array.isArray(t.tanggalTransaksi)
        ? t.tanggalTransaksi[1] // [year, month, day]
        : new Date(t.tanggalTransaksi).getMonth() + 1;
      if (Number(txMonth) !== Number(monthFilter)) return false;
    }
    if (cabangFilter && (t.cabang || "").toUpperCase() !== cabangFilter.toUpperCase()) return false;
    if (!searchQuery) return true;
    return (
      t.keterangan?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.cabang?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.pos?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  // Summary dari data yang tampil di tabel.
  // "PEMASUKAN DARI BANK" bukan tagihan cabang, dan sisa dihitung per cabang + pos
  // agar tidak negatif saat ada koreksi/kelebihan bayar.
  const visibleSummary = useMemo(
    () => buildTagihanSummary(filteredTransactions),
    [filteredTransactions],
  );

  const detailCabangTransactions = useMemo(
    () =>
      transactions.filter(
        (t) =>
          String(t.cabang || "").toUpperCase() ===
          String(detailCabang || "").toUpperCase(),
      ),
    [transactions, detailCabang],
  );

  const detailSummary = useMemo(
    () => buildTagihanSummary(detailCabangTransactions),
    [detailCabangTransactions],
  );

  const cabangSummary = useMemo(() => {
    const grouped = {};
    transactions.forEach(t => {
      const c = t.cabang;
      if (!c) return;
      if (!grouped[c]) grouped[c] = { cabang: c, items: [], totalTagihan: 0, totalPembayaran: 0 };
      grouped[c].items.push(t);
      grouped[c].totalTagihan += t.tagihan;
      grouped[c].totalPembayaran += t.pembayaran;
    });

    const filtered = cabangFilter
      ? Object.values(grouped).filter(g => g.cabang.toUpperCase() === cabangFilter.toUpperCase())
      : Object.values(grouped);

    return filtered
      .filter(g => !searchQuery || g.cabang.toLowerCase().includes(searchQuery.toLowerCase()))
      .map(g => {
        const posMap = {};
        g.items.forEach(item => {
          const pos = (item.pos || "").toUpperCase();
          posMap[pos] = (posMap[pos] || 0) + item.tagihan;
        });
        const iuranKey = posMap['IURAN'] !== undefined ? 'IURAN' : 'IURAN PGRI';
        const excludedPos = ['PEMASUKAN DARI BANK'];
        const tagihanWithoutExcluded = g.items
          .filter(item => !excludedPos.includes((item.pos || "").toUpperCase()))
          .reduce((sum, item) => sum + item.tagihan, 0);
        const pembayaranWithoutExcluded = g.items
          .filter(item => !excludedPos.includes((item.pos || "").toUpperCase()))
          .reduce((sum, item) => sum + item.pembayaran, 0);
        const cabangKey = g.cabang.trim().toUpperCase();
        const targetRealisasi = bankTargetMap[cabangKey] || 0;
        const pemasukanBankTotal = g.items
          .filter(item => (item.pos || "").toUpperCase() === 'PEMASUKAN DARI BANK')
          .reduce((sum, item) => sum + (item.pembayaran || 0), 0);

        const targetRealisasiFinal = targetRealisasi + pemasukanBankTotal;

        let hutSum = 0;
        let lainnyaSum = 0;
        Object.entries(posMap).forEach(([k, v]) => {
          const norm = k.replace(/[\s\-_]+/g, "").toUpperCase();
          if (
            norm === "HUT" ||
            norm.includes("HUT") ||
            norm.includes("SUMBANGAN")
          ) {
            hutSum += v;
          } else if (
            ![
              "DASPEN",
              "IURAN",
              "IURANPGRI",
              "STUDITIRU",
              "DERAP",
              "SANDUKA",
              "KALENDER",
            ].includes(norm) &&
            !excludedPos.includes(k)
          ) {
            lainnyaSum += v;
          }
        });

        return {
          ...g,
          totalTagihan: tagihanWithoutExcluded,
          totalPembayaran: pembayaranWithoutExcluded,
          daspen: posMap['DASPEN'] || 0,
          iuran: posMap[iuranKey] || 0,
          studiTiru: posMap['STUDI TIRU'] || 0,
          derap: posMap['DERAP'] || 0,
          sanduka: posMap['SANDUKA'] || 0,
          kalender: posMap['KALENDER'] || 0,
          hut: hutSum,
          lainnya: lainnyaSum,
          targetRealisasi: targetRealisasiFinal,
          selisih: targetRealisasiFinal - tagihanWithoutExcluded
        };
      })
      .sort((a, b) => a.cabang.localeCompare(b.cabang));
  }, [transactions, cabangFilter, searchQuery, bankTargetMap]);

  const exportToExcel = () => {
    try {
      if (viewMode === "rekap") {
        const excelData = [
          ["No", "Cabang", "Daspen", "Iuran", "Studi Tiru", "Derap", "Sanduka", "Kalender", "Hut", "Lainnya", "Total Tagihan", "Total Pembayaran", "Target Realisasi", "Selisih", "Kurang", "Lebih"]
        ];
        cabangSummary.forEach((g, i) => {
          const ringkasanCabang = buildTagihanSummary(g.items || []);
          excelData.push([
            i + 1, g.cabang,
            g.daspen || "", g.iuran || "", g.studiTiru || "", g.derap || "", g.sanduka || "",
            g.kalender || "", g.hut || "", g.lainnya || "",
            g.totalTagihan, g.totalPembayaran, g.targetRealisasi, g.selisih,
            ringkasanCabang.totalKurang, ringkasanCabang.totalLebih
          ]);
        });
        excelData.push([]);
        excelData.push(["JUMLAH", "",
          cabangSummary.reduce((s, g) => s + g.daspen, 0),
          cabangSummary.reduce((s, g) => s + g.iuran, 0),
          cabangSummary.reduce((s, g) => s + g.studiTiru, 0),
          cabangSummary.reduce((s, g) => s + g.derap, 0),
          cabangSummary.reduce((s, g) => s + g.sanduka, 0),
          cabangSummary.reduce((s, g) => s + g.kalender, 0),
          cabangSummary.reduce((s, g) => s + g.hut, 0),
          cabangSummary.reduce((s, g) => s + g.lainnya, 0),
          visibleSummary.totalTagihan, visibleSummary.totalPembayaran,
          cabangSummary.reduce((s, g) => s + g.targetRealisasi, 0),
          cabangSummary.reduce((s, g) => s + g.selisih, 0),
          visibleSummary.totalKurang, visibleSummary.totalLebih
        ]);
        const ws = XLSX.utils.aoa_to_sheet(excelData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Rekap Tagihan");
        XLSX.writeFile(wb, `Rekap_Tagihan_${monthFilter}_${yearFilter}.xlsx`);
      } else {
        const excelData = [
          ["No", "Tanggal", "Cabang", "Pos", "Keterangan", "Tagihan", "Pembayaran", "Kurang", "Lebih"]
        ];
        filteredTransactions
          .filter((t) => !isExcludedTagihanPos(t.pos))
          .forEach((t, i) => {
          const sisa = Number(t.sisa) || 0;
          excelData.push([
            i + 1,
            t.formattedDate,
            t.cabang || "-",
            t.pos || "-",
            t.keterangan || "-",
            t.tagihan,
            t.pembayaran,
            sisa > 0 ? sisa : 0,
            sisa < 0 ? Math.abs(sisa) : 0
          ]);
        });
        excelData.push([]);
        excelData.push(["", "", "", "", "", "TOTAL", visibleSummary.totalTagihan, visibleSummary.totalPembayaran, visibleSummary.totalKurang, visibleSummary.totalLebih]);
        const ws = XLSX.utils.aoa_to_sheet(excelData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Tagihan Cabang");
        XLSX.writeFile(wb, `Tagihan_Cabang_${monthFilter}_${yearFilter}.xlsx`);
      }
    } catch (err) {
      console.error("Export error:", err);
    }
  };

  const handleDeleteTransaksi = (id) => {
    setConfirmModal({
      isOpen: true,
      title: "Hapus Transaksi",
      message: "Apakah Anda yakin ingin menghapus transaksi cabang ini?",
      type: "danger",
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isLoading: true }));
        try {
          await GlobalApi.deleteTransaksiCabang(id);
          toast.success("Transaksi berhasil dihapus!");
          fetchData();
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } catch (error) {
          toast.error("Gagal menghapus transaksi.");
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  // Edit State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    id: null,
    tanggalTransaksi: "",
    pos: "",
    cabang: "",
    setoranBulan: "",
    setoranTahun: "",
    jenisTransaksi: "PEMASUKAN",
    jenisPenerimaan: "Transfer",
    tagihan: 0,
    pembayaran: 0,
    transaksiSukses: 0,
    totalTagihan: 0,
    totalPembayaran: 0,
    totalAkhir: 0,
    keterangan: ""
  });

  const handleEditClick = (item) => {
    const tanggal = Array.isArray(item.tanggalTransaksi)
      ? `${item.tanggalTransaksi[0]}-${String(item.tanggalTransaksi[1]).padStart(2, "0")}-${String(item.tanggalTransaksi[2]).padStart(2, "0")}`
      : item.tanggalTransaksi.slice(0, 10);
    setEditForm({
      id: item.id,
      tanggalTransaksi: tanggal,
      pos: item.pos,
      cabang: item.cabang,
      setoranBulan: item.setoranBulan || "",
      setoranTahun: item.setoranTahun || "",
      jenisTransaksi: item.jenisTransaksi || "PEMASUKAN",
      jenisPenerimaan: item.jenisPenerimaan || "Transfer",
      tagihan: item.tagihan || 0,
      pembayaran: item.pembayaran || 0,
      transaksiSukses: item.transaksiSukses || 0,
      totalTagihan: item.totalTagihan || 0,
      totalPembayaran: item.totalPembayaran || 0,
      totalAkhir: item.totalAkhir || 0,
      keterangan: item.keterangan || ""
    });
    setShowEditModal(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await GlobalApi.updateTransaksiCabang(editForm.id, {
        tanggalTransaksi: editForm.tanggalTransaksi,
        jenisTransaksi: editForm.jenisTransaksi,
        pos: editForm.pos,
        cabang: editForm.cabang,
        setoranBulan: Number(editForm.setoranBulan),
        setoranTahun: Number(editForm.setoranTahun),
        jenisPenerimaan: editForm.jenisPenerimaan,
        tagihan: Number(editForm.tagihan),
        pembayaran: Number(editForm.pembayaran),
        transaksiSukses: Number(editForm.transaksiSukses),
        totalTagihan: Number(editForm.totalTagihan),
        totalPembayaran: Number(editForm.totalPembayaran),
        totalAkhir: Number(editForm.totalAkhir),
        keterangan: editForm.keterangan
      });
      toast.success("Transaksi berhasil diperbarui!");
      setShowEditModal(false);
      fetchData();
    } catch (error) {
      console.error("Error updating transaksi cabang:", error);
      toast.error("Gagal memperbarui transaksi.");
    } finally {
      setSubmitting(false);
    }
  };

  // Form functions
  const terbilangAngka = (n) => {
    if (n === 0 || !n) return "";
    const bilangan = ["", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam", "Tujuh", "Delapan", "Sembilan", "Sepuluh", "Sebelas"];
    if (n < 12) return " " + bilangan[n];
    if (n < 20) return terbilangAngka(n - 10) + " Belas";
    if (n < 100) return terbilangAngka(Math.floor(n / 10)) + " Puluh" + terbilangAngka(n % 10);
    if (n < 200) return " Seratus" + terbilangAngka(n - 100);
    if (n < 1000) return terbilangAngka(Math.floor(n / 100)) + " Ratus" + terbilangAngka(n % 100);
    if (n < 2000) return " Seribu" + terbilangAngka(n - 1000);
    if (n < 1000000) return terbilangAngka(Math.floor(n / 1000)) + " Ribu" + terbilangAngka(n % 1000);
    if (n < 1000000000) return terbilangAngka(Math.floor(n / 1000000)) + " Juta" + terbilangAngka(n % 1000000);
    return terbilangAngka(Math.floor(n / 1000000000)) + " Miliar" + terbilangAngka(n % 1000000000);
  };

  const terbilang = (n) => {
    if (n === 0 || !n) return "Tidak ada nominal";
    return terbilangAngka(n).trim() + " Rupiah";
  };

  const PERUNTUKAN_CONFIG = {
    "Iuran PGRI": { api: GlobalApi.getRekapByPeriode, tagihanField: null, bankField: "potonganBank" },
    "Daspen": { api: GlobalApi.getRekapDaspenByPeriode, tagihanField: "tagihan", bankField: "transfer" },
    "Derap": { api: GlobalApi.getRekapDerapByPeriode, tagihanField: null, bankField: "transfer" },
    "Kalender": { api: GlobalApi.getRekapKalenderByPeriode, tagihanField: null, bankField: "transfer" },
    "Sanduka": { api: GlobalApi.getRekapByPeriode, tagihanField: "sanduka", bankField: null },
    "Iuran Sanduka": { api: GlobalApi.getRekapByPeriode, tagihanField: "sanduka", bankField: null },
  };

  const fetchAllBankValues = async (cabang, bulanVal, tahun) => {
    const namaBulan = monthValueToLabel[bulanVal];
    if (!namaBulan || !cabang) return 0;
    const cabangNormalized = cabang.toString().trim().replace(/\s+/g, " ").toUpperCase();
    let total = 0;
    const cfg = PERUNTUKAN_CONFIG["Iuran PGRI"];
    try {
      const data = await cfg.api(namaBulan, tahun);
      const records = Array.isArray(data) ? data : data?.data || [];
      total = records
        .filter(r => (r.cabang || "").toString().trim().replace(/\s+/g, " ").toUpperCase() === cabangNormalized)
        .reduce((sum, r) => sum + Number(r[cfg.bankField] || 0), 0);
    } catch (e) {
      console.error("Error fetching bank value:", e);
    }
    setTransaksiSuksesTotal(total);
    return total;
  };

  const fetchTunggakan = async (cabang, bulanVal, tahun, autoAdd = false) => {
    if (!cabang || !bulanVal || !tahun) {
      setTunggakanList([]);
      setTotalTunggakan(0);
      setTotalKekuranganBulanSebelumnya(0);
      return;
    }
    try {
      let prevMonthNum = Number(bulanVal) - 1;
      let prevYear = tahun;
      if (prevMonthNum === 0) {
        prevMonthNum = 12;
        prevYear = tahun - 1;
      }
      const prevMonthStr = String(prevMonthNum).padStart(2, "0");
      const prevMonthLabel = months.find(m => m.value === prevMonthStr)?.label;

      const [data, dataTrans, bankIuran, rekapDerap, rekapDaspen] = await Promise.all([
        GlobalApi.getTunggakanTransaksiCabang(cabang, Number(bulanVal), tahun),
        GlobalApi.getTransaksiCabangByBulanTahun(prevMonthNum, prevYear).catch(() => []),
        GlobalApi.getRekapByPeriode(prevMonthLabel, prevYear).catch(() => []),
        GlobalApi.getRekapDerapByPeriode(prevMonthLabel, prevYear).catch(() => []),
        GlobalApi.getRekapDaspenByPeriode(prevMonthLabel, prevYear).catch(() => []),
      ]);

      const rawTunggakanList = Array.isArray(data) ? data : [];
      const rawList = Array.isArray(dataTrans) ? dataTrans : dataTrans?.data || [];
      const cabangNormalized = cabang.trim().toUpperCase();
      const cabangTrans = rawList.filter(item => item.cabang?.trim().toUpperCase() === cabangNormalized);

      // Smart Netting: Get total "PEMASUKAN DARI BANK" payments for this cabang in previous month
      let availableBankPayment = cabangTrans
        .filter(i => (i.pos || "").toUpperCase().trim() === "PEMASUKAN DARI BANK")
        .reduce((sum, i) => sum + Number(i.pembayaran || 0), 0);

      // Group rawTunggakanList by setoranTahun & setoranBulan
      // Deduct any "PEMASUKAN DARI BANK" payments from unpaid tagihan items in the same month
      const groupedByMonth = {};
      rawTunggakanList.forEach(t => {
        const key = `${t.setoranTahun}-${t.setoranBulan}`;
        if (!groupedByMonth[key]) groupedByMonth[key] = [];
        groupedByMonth[key].push(t);
      });

      const list = [];
      Object.values(groupedByMonth).forEach(items => {
        let bankPayment = items
          .filter(i => (i.pos || "").toUpperCase().trim() === "PEMASUKAN DARI BANK")
          .reduce((sum, i) => sum + Number(i.pembayaran || 0), 0) + availableBankPayment;

        items
          .filter(i => (i.pos || "").toUpperCase().trim() !== "PEMASUKAN DARI BANK")
          .forEach(item => {
            let tag = Number(item.tagihan || 0);
            let pem = Number(item.pembayaran || 0);
            let sisa = tag - pem;
            if (sisa > 0 && bankPayment > 0) {
              if (bankPayment >= sisa) {
                bankPayment -= sisa;
                pem += sisa;
                sisa = 0;
              } else {
                pem += bankPayment;
                sisa -= bankPayment;
                bankPayment = 0;
              }
            }
            if (sisa > 0) {
              list.push({ ...item, tagihan: tag, pembayaran: pem });
            }
          });
      });

      setTunggakanList(list);
      const total = list.reduce((sum, t) => sum + (Number(t.tagihan) - Number(t.pembayaran || 0)), 0);
      setTotalTunggakan(total);

      const toArray = (d) => Array.isArray(d) ? d : d?.data || [];
      let targetRealisasi = 0;
      let rekapIuranTotal = 0;
      toArray(bankIuran).forEach(item => {
        if ((item.cabang || "").trim().toUpperCase() === cabangNormalized) {
          targetRealisasi += Number(item.potonganBank || 0);
          rekapIuranTotal += (Number(item.pb || 0) + Number(item.provinsi || 0) + Number(item.kabupaten || 0));
        }
      });

      let rekapDerapTotal = 0;
      toArray(rekapDerap).forEach(item => {
        if ((item.cabang || "").trim().toUpperCase() === cabangNormalized) {
          rekapDerapTotal += (Number(item.peruntukanProvinsi || 0) + Number(item.peruntukanKabupaten || 0));
        }
      });

      let rekapDaspenTotal = 0;
      toArray(rekapDaspen).forEach(item => {
        if ((item.cabang || "").trim().toUpperCase() === cabangNormalized) {
          rekapDaspenTotal += Number(item.tagihan || 0);
        }
      });

      const normalizePos = (name) => (name || "").toString().trim().replace(/[\s\-_]+/g, "").toUpperCase();
      const catPosAliases = {
        "IURAN": ["IURANPGRI", "IURAN", "IURANANGGOTA"],
        "SANDUKA": ["SANDUKA", "IURANSANDUKA"],
        "DASPEN": ["DASPEN", "IURANDASPEN"],
        "DERAP": ["DERAP", "IURANDERAP"],
        "KALENDER": ["KALENDER", "IURANKALENDER"],
        "LAIN-LAIN": ["LAINLAIN", "LAIN", "SUMBANGAN", "IURANSUMBANGAN"],
      };

      const posGroup = {};
      cabangTrans.forEach(t => {
        const p = (t.pos || "Lain-lain").trim();
        if (!posGroup[p]) posGroup[p] = { tagihan: 0, pembayaran: 0 };
        posGroup[p].tagihan += Number(t.tagihan || 0);
        posGroup[p].pembayaran += Number(t.pembayaran || 0);
      });

      const usedPosKeys = new Set();
      let calculatedTotalTagihan = 0;

      const baseRows = [
        { label: "IURAN", total: rekapIuranTotal },
        { label: "DASPEN", total: rekapDaspenTotal },
        { label: "DERAP", total: rekapDerapTotal },
      ];

      baseRows.forEach(row => {
        const rowNorm = normalizePos(row.label);
        const aliases = catPosAliases[row.label] || [rowNorm];
        let rowTotal = row.total;
        const matchingEntry = Object.entries(posGroup).find(([k]) => {
          const norm = normalizePos(k);
          return aliases.includes(norm);
        });
        if (matchingEntry) {
          const [matchedPos, tcData] = matchingEntry;
          if (tcData && tcData.tagihan > 0) {
            usedPosKeys.add(matchedPos);
            rowTotal = tcData.tagihan;
          }
        }
        calculatedTotalTagihan += rowTotal;
      });

      Object.entries(posGroup).forEach(([pos, vals]) => {
        const posNorm = normalizePos(pos);
        if (posNorm === "PEMASUKANDARIBANK") return;
        if (!usedPosKeys.has(pos)) {
          const matchedAlias = Object.values(catPosAliases).some(aliasList =>
            aliasList.includes(posNorm)
          );
          if (!matchedAlias) {
            calculatedTotalTagihan += vals.tagihan;
          }
        }
      });

      const excludedPos = ['PEMASUKAN DARI BANK'];
      const rawTagihanSum = cabangTrans
        .filter(item => !excludedPos.includes((item.pos || "").toUpperCase()))
        .reduce((sum, item) => sum + Number(item.tagihan || 0), 0);

      const tagihanWithoutExcluded = Math.max(calculatedTotalTagihan, rawTagihanSum);

      const pemasukanBankTotal = cabangTrans
        .filter(item => (item.pos || "").toUpperCase() === 'PEMASUKAN DARI BANK')
        .reduce((sum, item) => sum + Number(item.pembayaran || 0), 0);

      const targetRealisasiFinal = targetRealisasi + pemasukanBankTotal;
      const selisih = targetRealisasiFinal - tagihanWithoutExcluded;
      const shortage = selisih < 0 ? Math.abs(selisih) : 0;

      const finalKekurangan = Math.max(0, shortage - total);
      setTotalKekuranganBulanSebelumnya(shortage);
      setPiutangCabangBulanLalu(finalKekurangan);
      setShowTunggakan(list.length > 0 || shortage > 0);

      if (autoAdd) {
        const autoAddedItems = [];
        // 1. Add tunggakan items
        list.forEach(t => {
          const sisa = Number(t.tagihan) - Number(t.pembayaran || 0);
          if (sisa > 0) {
            autoAddedItems.push({
              pos: t.pos,
              tagihan: sisa,
              pembayaran: "",
              keterangan: `Tunggakan ${monthNumToLabel(t.setoranBulan)} ${t.setoranTahun}${t.keterangan ? " - " + t.keterangan : ""}`
            });
          }
        });

        // 2. Add finalKekurangan if > 0
        if (finalKekurangan > 0) {
          autoAddedItems.push({
            pos: "Piutang Cabang",
            tagihan: finalKekurangan,
            pembayaran: "",
            keterangan: `Tunggakan ${monthNumToLabel(prevMonthNum)} ${prevYear}`
          });
        }

        if (autoAddedItems.length > 0) {
          setFormCabang(prev => ({
            ...prev,
            items: autoAddedItems
          }));
        } else {
          setFormCabang(prev => ({
            ...prev,
            items: [{ pos: "", tagihan: "", pembayaran: "", keterangan: "" }]
          }));
        }
      }

      return list;
    } catch (error) {
      console.error("Error fetching tunggakan:", error);
      setTunggakanList([]);
      setTotalTunggakan(0);
      setTotalKekuranganBulanSebelumnya(0);
      setShowTunggakan(false);
    }
  };

  const fetchPeruntukanCabang = async (cabang, bulanVal, tahun, itemIndex, pos) => {
    if (!cabang || !bulanVal || !tahun || !pos) return;
    const posNorm = pos.toUpperCase();

    if (posNorm.includes("HUT") || posNorm.includes("LAIN") || posNorm.includes("SUMBANGAN")) {
      try {
        const cNorm = (cabang || "").trim().toUpperCase();

        // 1. Ambil dari Balancing Summary (iuranSumbangan)
        const balRes = await GlobalApi.getBalancingSummaryPerCabang(Number(bulanVal), tahun).catch(() => []);
        const balList = Array.isArray(balRes) ? balRes : balRes?.data || [];
        const balItem = balList.find(b => (b.cabang || "").trim().toUpperCase() === cNorm);

        if (balItem && Number(balItem.iuranSumbangan || 0) > 0) {
          setFormCabang(prev => {
            const newItems = [...prev.items];
            newItems[itemIndex] = { ...newItems[itemIndex], tagihan: Number(balItem.iuranSumbangan) };
            return { ...prev, items: newItems };
          });
          return;
        }

        // 2. Fallback ke getTransaksiBankBalancing jika summary kosong
        try {
          const detailBalRes = await GlobalApi.getTransaksiBankBalancing(cabang, null, tahun, Number(bulanVal)).catch(() => []);
          const detailBalList = Array.isArray(detailBalRes) ? detailBalRes : [];
          const totalSumbangan = detailBalList.reduce((sum, item) => sum + (Number(item.totalIuranSumbangan || item.iuranSumbangan) || 0), 0);
          if (totalSumbangan > 0) {
            setFormCabang(prev => {
              const newItems = [...prev.items];
              newItems[itemIndex] = { ...newItems[itemIndex], tagihan: totalSumbangan };
              return { ...prev, items: newItems };
            });
            return;
          }
        } catch (err) {
          console.error("Error fetching detail balancing sumbangan:", err);
        }

        const namaBulan = monthValueToLabel[bulanVal];
        const [resTarget, resHut] = await Promise.all([
          GlobalApi.getTableTargetLainLain(namaBulan, tahun, cabang).catch(() => []),
          GlobalApi.getTotalIuranSumbanganHut(tahun, Number(bulanVal)).catch(() => []),
        ]);
        const targetList = Array.isArray(resTarget) ? resTarget : resTarget?.data || [];
        const hutList = Array.isArray(resHut) ? resHut : resHut?.data || [];

        const hutItem = hutList.find(h => (h.cabang || "").trim().toUpperCase() === cNorm);
        if (hutItem && Number(hutItem.totalHut || 0) > 0) {
          setFormCabang(prev => {
            const newItems = [...prev.items];
            newItems[itemIndex] = { ...newItems[itemIndex], tagihan: Number(hutItem.totalHut) };
            return { ...prev, items: newItems };
          });
          return;
        }

        const targetItem = targetList.find(t => (t.cabang || "").trim().toUpperCase() === cNorm);
        if (targetItem) {
          const val = Number(targetItem.total || targetItem.perolehanKabupaten || (Number(targetItem.jumlah || 0) * 10000) || 0);
          if (val > 0) {
            setFormCabang(prev => {
              const newItems = [...prev.items];
              newItems[itemIndex] = { ...newItems[itemIndex], tagihan: val };
              return { ...prev, items: newItems };
            });
            return;
          }
        }
      } catch (e) {
        console.error("Error fetching hut/lain peruntukan:", e);
      }
    }

    const cfg = PERUNTUKAN_CONFIG[pos];
    if (cfg) {
      try {
        const namaBulan = monthValueToLabel[bulanVal];
        if (namaBulan) {
          const data = await cfg.api(namaBulan, tahun);
          const records = Array.isArray(data) ? data : data?.data || [];
          const cabangNormalized = cabang.trim().toUpperCase();
          const match = records.find(item => item.cabang?.trim().toUpperCase() === cabangNormalized);
          if (match) {
            let tagihanVal;
            if (pos === "Iuran PGRI") {
              tagihanVal = Number(match.pb || 0) + Number(match.provinsi || 0) + Number(match.kabupaten || 0);
            } else if (pos === "Derap" || pos === "Kalender") {
              tagihanVal = Number(match.peruntukanProvinsi || 0) + Number(match.peruntukanKabupaten || 0);
            } else {
              tagihanVal = cfg.calc ? cfg.calc(match) : match[cfg.tagihanField];
            }
            if (tagihanVal !== null && tagihanVal !== undefined && Number(tagihanVal) > 0) {
              setFormCabang(prev => {
                const newItems = [...prev.items];
                newItems[itemIndex] = { ...newItems[itemIndex], tagihan: Number(tagihanVal) };
                return { ...prev, items: newItems };
              });
              return;
            }
          }
        }
      } catch (error) {
        console.error("Error fetching peruntukan:", error);
      }
    }

    // Fallback: Check balancing summary for other standard pos
    try {
      const cNorm = (cabang || "").trim().toUpperCase();
      const balRes = await GlobalApi.getBalancingSummaryPerCabang(Number(bulanVal), tahun).catch(() => []);
      const balList = Array.isArray(balRes) ? balRes : balRes?.data || [];
      const balItem = balList.find(b => (b.cabang || "").trim().toUpperCase() === cNorm);
      if (balItem) {
        let balVal = 0;
        if (posNorm.includes("DASPEN")) balVal = Number(balItem.iuranDaspen || 0);
        else if (posNorm.includes("SANDUKA")) balVal = Number(balItem.iuranSanduka || 0);
        else if (posNorm.includes("DERAP")) balVal = Number(balItem.iuranDerap || 0);
        else if (posNorm.includes("KALENDER")) balVal = Number(balItem.iuranKalender || 0);

        if (balVal > 0) {
          setFormCabang(prev => {
            const newItems = [...prev.items];
            newItems[itemIndex] = { ...newItems[itemIndex], tagihan: balVal };
            return { ...prev, items: newItems };
          });
          return;
        }
      }
    } catch (e) {
      console.error("Error fallback balancing summary:", e);
    }
  };

  const monthNumToLabel = (num) => {
    const m = months.find(m => m.value === String(num).padStart(2, "0"));
    return m ? m.label : num;
  };

  const groupTunggakanByMonth = (list) => {
    const groups = {};
    list.forEach(t => {
      const key = `${t.setoranTahun}-${String(t.setoranBulan).padStart(2, "0")}`;
      if (!groups[key]) {
        groups[key] = { tahun: t.setoranTahun, bulan: t.setoranBulan, items: [], totalSisa: 0 };
      }
      const sisa = Number(t.tagihan) - Number(t.pembayaran || 0);
      groups[key].items.push({ ...t, sisa });
      groups[key].totalSisa += sisa;
    });

    if (piutangCabangBulanLalu > 0 && formCabang.setoranBulan && formCabang.setoranTahun) {
      let prevMonthNum = Number(formCabang.setoranBulan) - 1;
      let prevYear = Number(formCabang.setoranTahun);
      if (prevMonthNum === 0) {
        prevMonthNum = 12;
        prevYear = prevYear - 1;
      }
      const key = `${prevYear}-${String(prevMonthNum).padStart(2, "0")}`;
      if (!groups[key]) {
        groups[key] = { tahun: prevYear, bulan: prevMonthNum, items: [], totalSisa: 0 };
      }
      if (!groups[key].items.some(item => item.pos === "Piutang Cabang")) {
        groups[key].items.push({
          pos: "Piutang Cabang",
          sisa: piutangCabangBulanLalu
        });
        groups[key].totalSisa += piutangCabangBulanLalu;
      }
    }

    return Object.values(groups).sort((a, b) => b.tahun - a.tahun || b.bulan - a.bulan);
  };

  const addTunggakanToForm = () => {
    if (tunggakanList.length === 0) return;
    const newItems = tunggakanList.map(t => {
      const sisa = Number(t.tagihan) - Number(t.pembayaran || 0);
      return {
        pos: t.pos,
        tagihan: sisa > 0 ? sisa : "",
        pembayaran: "",
        keterangan: `Tunggakan ${monthNumToLabel(t.setoranBulan)} ${t.setoranTahun}${t.keterangan ? " - " + t.keterangan : ""}`
      };
    });
    setFormCabang(prev => ({
      ...prev,
      items: [...prev.items, ...newItems]
    }));
    toast.success(`${newItems.length} item tunggakan ditambahkan ke tagihan`);
  };

  const handleItemPosChange = (itemIndex, selectedPos) => {
    setFormCabang(prev => {
      const newItems = [...prev.items];
      newItems[itemIndex] = { ...newItems[itemIndex], pos: selectedPos };
      return { ...prev, items: newItems };
    });
    if (selectedPos) {
      fetchPeruntukanCabang(formCabang.cabang, formCabang.setoranBulan, formCabang.setoranTahun, itemIndex, selectedPos);
    }
  };

  const addCabangItem = () => {
    setFormCabang(prev => ({
      ...prev,
      items: [...prev.items, { pos: "", tagihan: "", pembayaran: "", keterangan: "" }]
    }));
  };

  const removeCabangItem = (itemIndex) => {
    setFormCabang(prev => {
      const newItems = prev.items.filter((_, i) => i !== itemIndex);
      return { ...prev, items: newItems.length > 0 ? newItems : [{ pos: "", tagihan: "", pembayaran: "", keterangan: "" }] };
    });
  };

  const updateCabangItem = (itemIndex, field, value) => {
    setFormCabang(prev => {
      const newItems = [...prev.items];
      newItems[itemIndex] = { ...newItems[itemIndex], [field]: value };
      return { ...prev, items: newItems };
    });
  };

  const syncSandukaPaymentsToCash = async (savedRows, sourceItems) => {
    const savedList = Array.isArray(savedRows) ? savedRows : savedRows?.data || [];
    const candidates = savedList
      .map((row, index) => ({ row, source: sourceItems[index] }))
      .filter(({ row, source }) => {
        const pos = String(source?.pos || row?.pos || "")
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, "");
        return pos.includes("SANDUKA") && Number(row?.pembayaran ?? source?.pembayaran ?? 0) > 0;
      });

    if (candidates.length === 0) return { eligible: 0, synced: 0, failed: 0 };

    let existingCashRows;
    try {
      existingCashRows = await GlobalApi.getPenerimaanSanduka();
    } catch (error) {
      console.error("Tidak bisa memeriksa sinkronisasi pemasukan Sanduka:", error);
      return { eligible: candidates.length, synced: 0, failed: candidates.length };
    }

    const cashRows = Array.isArray(existingCashRows)
      ? existingCashRows
      : existingCashRows?.data || [];
    const getSourceId = (cash) =>
      String(cash.keterangan || "").match(/sinkron tagihan cabang #(\d+)/i)?.[1];
    const existingMarkers = new Set(cashRows.map(getSourceId).filter(Boolean));
    const usedCashIds = new Set();
    const posPenerimaan =
      posPenerimaanSandukaList.find(
        (pos) =>
          String(pos.namaPosPenerimaan || "").trim().toUpperCase() ===
          "IURAN SANDUKA",
      )?.namaPosPenerimaan || "Iuran Sanduka";
    const normalizeText = (value) =>
      String(value || "").trim().replace(/\s+/g, " ").toUpperCase();

    let synced = 0;
    let failed = 0;
    for (const { row, source } of candidates) {
      const sourceId = String(row.id);
      if (existingMarkers.has(sourceId)) continue;

      const nominal = Number(row.pembayaran ?? source?.pembayaran ?? 0);
      const month = Number(row.setoranBulan || formCabang.setoranBulan);
      const year = Number(row.setoranTahun || formCabang.setoranTahun);
      const branch = row.cabang || source?.cabang || formCabang.cabang;
      const branchName = String(branch || "").trim().toUpperCase();
      const marker = `Sinkron Tagihan Cabang #${sourceId}`;
      const originalNote = String(row.keterangan || source?.keterangan || "").trim();
      const cashDescription = `Pemasukan dari Sumbangan PGRI Cabang ${branchName} (${marker})${originalNote ? ` - ${originalNote}` : ""}`;
      const matchingCash = cashRows.filter(
        (cash) =>
          cash.id != null &&
          !usedCashIds.has(String(cash.id)) &&
          !getSourceId(cash) &&
          Number(cash.setoranBulan) === month &&
          Number(cash.setoranTahun) === year &&
          normalizeText(cash.cabang) === normalizeText(branch) &&
          Math.abs(Number(cash.nominal || 0) - nominal) < 0.01,
      );
      const exactSandukaPos = matchingCash.filter(
        (cash) => normalizeText(cash.posPenerimaan) === "IURAN SANDUKA",
      );
      const noteMentionsSanduka = matchingCash.filter((cash) =>
        /sanduka/i.test(String(cash.keterangan || "")),
      );
      let existingMatch = null;
      if (exactSandukaPos.length === 1) existingMatch = exactSandukaPos[0];
      else if (noteMentionsSanduka.length === 1) existingMatch = noteMentionsSanduka[0];
      else if (matchingCash.length === 1) existingMatch = matchingCash[0];
      else if (matchingCash.length > 1) {
        console.warn("Sinkron Sanduka ambigu; tidak menambah kas baru:", sourceId, matchingCash);
        failed += 1;
        continue;
      }

      try {
        if (existingMatch) {
          const cashDate = Array.isArray(existingMatch.tanggalTransaksi)
            ? `${existingMatch.tanggalTransaksi[0]}-${String(existingMatch.tanggalTransaksi[1]).padStart(2, "0")}-${String(existingMatch.tanggalTransaksi[2]).padStart(2, "0")}`
            : String(existingMatch.tanggalTransaksi || formCabang.tanggalTransaksi).slice(0, 10);
          await GlobalApi.updatePemasukanKasSanduka(existingMatch.id, {
            nomorBukti: existingMatch.nomorBukti,
            tanggalTransaksi: cashDate,
            posPenerimaan,
            setoranBulan: Number(existingMatch.setoranBulan),
            setoranTahun: Number(existingMatch.setoranTahun),
            jenisPenerimaan: existingMatch.jenisPenerimaan || row.jenisPenerimaan || formCabang.jenisPenerimaan,
            cabang: existingMatch.cabang || branch,
            nominal: Number(existingMatch.nominal),
            keterangan: cashDescription,
          });
          usedCashIds.add(String(existingMatch.id));
        } else {
          await GlobalApi.postPemasukanSanduka({
            tanggalTransaksi: formCabang.tanggalTransaksi,
            posPenerimaan,
            setoranBulan: month,
            setoranTahun: year,
            jenisPenerimaan: row.jenisPenerimaan || formCabang.jenisPenerimaan,
            cabang: branch,
            nominal,
            keterangan: cashDescription,
          });
        }
        cashRows.push({ id: `sync-${sourceId}`, keterangan: marker });
        existingMarkers.add(sourceId);
        synced += 1;
      } catch (error) {
        console.error("Gagal menyinkronkan pembayaran Sanduka:", sourceId, error);
        failed += 1;
      }
    }
    return { eligible: candidates.length, synced, failed };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formCabang.cabang || !formCabang.setoranBulan || !formCabang.setoranTahun) {
      toast.error("Harap isi Cabang, Bulan, dan Tahun Pembayaran!");
      return;
    }
    const validItems = formCabang.items.filter(item => item.pos);
    if (validItems.length === 0) {
      toast.error("Minimal satu Pos harus dipilih!");
      return;
    }
    setSubmitting(true);
    try {
      const payload = validItems.map(item => ({
        tanggalTransaksi: formCabang.tanggalTransaksi,
        jenisTransaksi: "PEMASUKAN",
        pos: item.pos,
        cabang: formCabang.cabang,
        setoranBulan: Number(formCabang.setoranBulan),
        setoranTahun: Number(formCabang.setoranTahun),
        jenisPenerimaan: formCabang.jenisPenerimaan,
        keterangan: item.keterangan,
        tagihan: item.tagihan ? Number(item.tagihan) : null,
        pembayaran: item.pembayaran ? Number(item.pembayaran) : null,
        transaksiSukses: transaksiSuksesTotal || null,
        totalTagihan: formCabang.items.reduce((s, i) => s + (Number(i.tagihan) || 0), 0),
        totalPembayaran: formCabang.items.reduce((s, i) => s + (Number(i.pembayaran) || 0), 0),
        totalAkhir: Math.max(0, transaksiSuksesTotal - formCabang.items.reduce((s, i) => s + (Number(i.pembayaran) || 0), 0)),
      }));
      const savedRows = await GlobalApi.createTransaksiCabangBatch(payload);
      const sandukaSync = await syncSandukaPaymentsToCash(savedRows, validItems);
      toast.success(`${validItems.length} transaksi cabang berhasil dicatat!`);
      if (sandukaSync.synced > 0) {
        toast.success(
          `${sandukaSync.synced} pembayaran Sanduka otomatis masuk ke Buku Kas Sanduka.`,
        );
      }
      if (sandukaSync.failed > 0) {
        toast.error(
          `${sandukaSync.failed} pembayaran Sanduka belum tersinkron ke Buku Kas. Periksa kembali transaksi tersebut.`,
          { duration: 7000 },
        );
      }
      setShowModalCabang(false);
      resetForm();
      fetchData();
    } catch (error) {
      console.error("Error post transaksi cabang batch:", error);
      toast.error("Gagal mencatat transaksi cabang.");
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormCabang({
      cabang: "",
      tanggalTransaksi: new Date().toISOString().split('T')[0],
      jenisPenerimaan: "Transfer",
      setoranBulan: months[new Date().getMonth()].value,
      setoranTahun: new Date().getFullYear(),
      items: [{ pos: "", tagihan: "", pembayaran: "", keterangan: "" }]
    });
    setTransaksiSuksesTotal(0);
    setTunggakanList([]);
    setTotalTunggakan(0);
    setTotalKekuranganBulanSebelumnya(0);
    setPiutangCabangBulanLalu(0);
    setShowTunggakan(false);
  };

  return (
    <div className="space-y-6">
      <Toaster position="top-center" />

      {/* Page Title */}
      <div className="flex items-center gap-3 mb-2">
        <BackButton />
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Tagihan Cabang</h1>
          <p className="text-slate-400 text-sm font-medium italic">Kelola tagihan dan pembayaran cabang</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 print:hidden">
        {[
          { label: "Total Tagihan", value: visibleSummary.totalTagihan, color: "text-violet-600", icon: <FaTag /> },
          { label: "Total Pembayaran", value: visibleSummary.totalPembayaran, color: "text-emerald-600", icon: <FaArrowUp /> },
        ].map((item, i) => (
          <div key={i} className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{item.label}</span>
              <span className={`text-base ${item.color} opacity-50`}>{item.icon}</span>
            </div>
            <p className={`text-xl font-bold ${item.color}`}>
              {loading ? "..." : formatCurrency(item.value)}
            </p>
          </div>
        ))}
        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Sisa Tagihan</span>
            <span className="text-base text-rose-600 opacity-50"><FaCheckDouble /></span>
          </div>
          <SisaTagihanLines
            summary={visibleSummary}
            loading={loading}
            className="text-base font-bold sm:text-lg"
          />
        </div>
      </div>

      {/* Action Bar */}
      <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm space-y-4 print:hidden">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-slate-50 rounded-xl p-1 border border-slate-100">
              <select
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="bg-transparent text-sm font-bold px-3 py-2 outline-none text-slate-600"
              >
                {months.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
              <div className="w-px h-4 bg-slate-200 mx-1"></div>
              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(Number(e.target.value))}
                className="bg-transparent text-sm font-bold px-3 py-2 outline-none text-slate-600"
              >
                {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <div className="relative">
              <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
              <input
                type="text"
                placeholder="Cari transaksi..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl outline-none text-sm font-bold w-48 focus:ring-2 focus:ring-violet-500/20"
              />
            </div>
            {!isReadOnly ? (
              <select
                value={cabangFilter}
                onChange={(e) => setCabangFilter(e.target.value)}
                className="bg-slate-50 border border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-600 outline-none focus:ring-2 focus:ring-violet-500/20"
              >
                <option value="">Semua Cabang</option>
                {cabangList.map(c => <option key={c.id} value={c.kecamatan}>{c.kecamatan}</option>)}
              </select>
            ) : (
              <div className="bg-slate-50 border border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-600">
                {userCabang || "Cabang"}
              </div>
            )}
            <div className="flex bg-slate-50 rounded-xl p-0.5 border border-slate-100">
              <button
                onClick={() => setViewMode("rekap")}
                className={`px-3 py-2 rounded-lg text-[10px] font-bold transition-all uppercase tracking-wider ${viewMode === "rekap" ? "bg-violet-500 text-white shadow-sm" : "text-slate-400 hover:text-slate-600"}`}
              >Rekap</button>
              <button
                onClick={() => setViewMode("detail")}
                className={`px-3 py-2 rounded-lg text-[10px] font-bold transition-all uppercase tracking-wider ${viewMode === "detail" ? "bg-violet-500 text-white shadow-sm" : "text-slate-400 hover:text-slate-600"}`}
              >Detail</button>
            </div>
          </div>
          {!isReadOnly && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setShowModalPos(true)}
                className="flex items-center space-x-2 px-4 py-2.5 bg-slate-100 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-200 transition-all"
              >
                <FaCog /> <span>Kelola Pos</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Input Keuangan Cabang */}
      {!isReadOnly && (
        <div className="print:hidden">
          <button
            type="button"
            onClick={() => setShowModalCabang(true)}
            className="group flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-violet-100 bg-white p-4 text-left transition hover:border-violet-500 hover:bg-violet-50 sm:rounded-[32px] sm:p-6"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-600 text-xl text-white shadow-lg transition group-hover:scale-105">
              <FaPlus />
            </span>
            <span>
              <span className="block text-base font-extrabold uppercase text-slate-800">Input Keuangan Cabang</span>
              <span className="mt-1 block text-xs font-semibold text-slate-500">Catat tagihan dan pembayaran cabang</span>
            </span>
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-[32px] border border-slate-100 shadow-xl shadow-slate-200/50 overflow-hidden print:border-none print:shadow-none print:rounded-none print:m-0">
        <div className="p-4 sm:p-6 border-b border-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/30 print:pb-2">
          <h3 className="text-sm sm:text-base font-bold text-slate-800 flex items-center space-x-2">
            <FaBuilding className="text-violet-500 no-print" />
            <span>Data Tagihan Cabang - {months.find(m => m.value === monthFilter)?.label} {yearFilter}</span>
          </h3>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              onClick={exportToExcel}
              className="flex items-center space-x-2 px-3 sm:px-4 py-2 bg-emerald-500 text-white rounded-xl text-[9px] sm:text-[10px] font-bold hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-100 uppercase tracking-wider"
            >
              <FaFileExcel /> <span>Excel</span>
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center space-x-2 px-3 sm:px-4 py-2 bg-slate-800 text-white rounded-xl text-[9px] sm:text-[10px] font-bold hover:bg-slate-900 transition-all shadow-lg shadow-slate-100 uppercase tracking-wider"
            >
              <FaPrint /> <span>Cetak</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 border-b border-slate-100 bg-white p-3 sm:grid-cols-3 sm:p-4">
          <div className="rounded-xl bg-violet-50 px-3 py-2.5">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-violet-700">Jumlah Total Tagihan</span>
            <strong className="mt-1 block text-base font-extrabold tabular-nums text-violet-800 sm:text-lg">{loading ? "Memuat..." : formatCurrency(visibleSummary.totalTagihan)}</strong>
          </div>
          <div className="rounded-xl bg-emerald-50 px-3 py-2.5">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-700">Total Pembayaran</span>
            <strong className="mt-1 block text-base font-extrabold tabular-nums text-emerald-800 sm:text-lg">{loading ? "Memuat..." : formatCurrency(visibleSummary.totalPembayaran)}</strong>
          </div>
          <div className="rounded-xl bg-rose-50 px-3 py-2.5">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-rose-700">Sisa Tagihan</span>
            <SisaTagihanLines
              summary={visibleSummary}
              loading={loading}
              className="mt-1 text-base font-extrabold tabular-nums sm:text-lg"
            />
          </div>
        </div>

        {viewMode === "rekap" ? (
          <>
            <div className="space-y-3 p-3 sm:p-4 lg:hidden">
              {loading ? (
                Array.from({ length: 5 }, (_, i) => (
                  <div key={i} className="h-36 animate-pulse rounded-2xl bg-slate-100" />
                ))
              ) : cabangSummary.length > 0 ? (
                cabangSummary.map((g, i) => (
                  <button
                    key={g.cabang}
                    type="button"
                    onClick={() => {
                      setDetailCabang(g.cabang);
                      setShowDetailModal(true);
                    }}
                    className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-violet-300 hover:bg-violet-50/30"
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-xs font-extrabold text-violet-700">
                          {i + 1}
                        </span>
                        <span className="truncate text-sm font-extrabold text-slate-800">
                          {g.cabang}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-bold text-violet-700">
                        Lihat rincian
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {[
                        { label: "Total Tagihan", value: g.totalTagihan, color: "text-violet-700" },
                        { label: "Pembayaran", value: g.totalPembayaran, color: "text-emerald-700" },
                        { label: "Target Realisasi", value: g.targetRealisasi, color: "text-blue-700" },
                        { label: "Selisih", value: g.selisih, color: g.selisih < 0 ? "text-rose-700" : "text-emerald-700" },
                      ].map((item) => (
                        <div key={item.label} className="rounded-xl bg-slate-50 px-3 py-2">
                          <span className="block text-[9px] font-bold uppercase tracking-wide text-slate-500">
                            {item.label}
                          </span>
                          <span className={`mt-0.5 block break-words text-xs font-extrabold tabular-nums ${item.color}`}>
                            {formatCurrency(Math.abs(Number(item.value) || 0))}
                            {item.label === "Selisih" && g.selisih < 0 ? " (kurang)" : ""}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-slate-100 pt-3 text-[10px] sm:grid-cols-3">
                      {[
                        { label: "Daspen", value: g.daspen },
                        { label: "Iuran", value: g.iuran },
                        { label: "Studi Tiru", value: g.studiTiru },
                        { label: "Derap", value: g.derap },
                        { label: "Sanduka", value: g.sanduka },
                        { label: "Kalender", value: g.kalender },
                        { label: "HUT", value: g.hut },
                        { label: "Lainnya", value: g.lainnya },
                      ].map((item) => (
                        <div key={item.label} className="flex min-w-0 items-center justify-between gap-2">
                          <span className="truncate text-slate-500">{item.label}</span>
                          <span className="shrink-0 font-bold text-slate-700 tabular-nums">
                            {Number(item.value) > 0 ? formatCurrency(item.value) : "—"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </button>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm font-semibold text-slate-500">
                  Data tagihan tidak ditemukan.
                </div>
              )}
            </div>
            <div className="hidden lg:block overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[1450px] text-left border-collapse">
              <thead>
                <tr className="sticky top-0 z-10 bg-slate-900 text-[10px] uppercase font-bold text-white tracking-wider">
                  <th className="px-3 py-3.5 text-center w-6">No</th>
                  <th className="px-3 py-3.5 text-left whitespace-nowrap">Cabang</th>
                  <th className="px-3 py-3.5 text-right whitespace-nowrap">Daspen</th>
                  <th className="px-3 py-3.5 text-right whitespace-nowrap">Iuran</th>
                  <th className="px-3 py-3.5 text-right whitespace-nowrap">Studi Tiru</th>
                  <th className="px-3 py-3.5 text-right whitespace-nowrap">Derap</th>
                  <th className="px-3 py-3.5 text-right whitespace-nowrap">Sanduka</th>
                  <th className="px-3 py-3.5 text-right whitespace-nowrap">Kalender</th>
                  <th className="px-3 py-3.5 text-right whitespace-nowrap">Hut</th>
                  <th className="px-3 py-3.5 text-right whitespace-nowrap">Lainnya</th>
                  <th className="px-3 py-3.5 text-right whitespace-nowrap">Total Tagihan</th>
                  <th className="px-3 py-3.5 text-right whitespace-nowrap">Total Pembayaran</th>
                  <th className="px-3 py-3.5 text-right whitespace-nowrap">Target Realisasi</th>
                  <th className="px-3 py-3.5 text-right whitespace-nowrap">Selisih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array(5).fill(0).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan="14" className="px-3 py-5"><div className="h-4 bg-slate-100 rounded w-full"></div></td>
                    </tr>
                  ))
                ) : cabangSummary.length > 0 ? (
                  cabangSummary.map((g, i) => {
                    return (
                      <tr
                        key={g.cabang}
                        tabIndex={0}
                        aria-label={`Buka rincian tagihan ${g.cabang}`}
                        onClick={() => { setDetailCabang(g.cabang); setShowDetailModal(true); }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setDetailCabang(g.cabang);
                            setShowDetailModal(true);
                          }
                        }}
                        className="cursor-pointer text-xs transition-all hover:bg-violet-50/70 focus:bg-violet-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 xl:text-sm"
                      >
                        <td className="px-3 py-3.5 text-center font-bold text-slate-400">{i + 1}</td>
                        <td className="px-3 py-3.5 font-bold text-slate-700 whitespace-nowrap">{g.cabang}</td>
                        <td className="px-3 py-3.5 text-right font-mono font-bold text-slate-600">{g.daspen > 0 ? formatCurrency(g.daspen) : "-"}</td>
                        <td className="px-3 py-3.5 text-right font-mono font-bold text-slate-600">{g.iuran > 0 ? formatCurrency(g.iuran) : "-"}</td>
                        <td className="px-3 py-3.5 text-right font-mono font-bold text-slate-600">{g.studiTiru > 0 ? formatCurrency(g.studiTiru) : "-"}</td>
                        <td className="px-3 py-3.5 text-right font-mono font-bold text-slate-600">{g.derap > 0 ? formatCurrency(g.derap) : "-"}</td>
                        <td className="px-3 py-3.5 text-right font-mono font-bold text-slate-600">{g.sanduka > 0 ? formatCurrency(g.sanduka) : "-"}</td>
                        <td className="px-3 py-3.5 text-right font-mono font-bold text-slate-600">{g.kalender > 0 ? formatCurrency(g.kalender) : "-"}</td>
                        <td className="px-3 py-3.5 text-right font-mono font-bold text-slate-600">{g.hut > 0 ? formatCurrency(g.hut) : "-"}</td>
                        <td className="px-3 py-3.5 text-right font-mono font-bold text-slate-400">{g.lainnya > 0 ? formatCurrency(g.lainnya) : "-"}</td>
                        <td className="px-3 py-3.5 text-right font-mono font-bold text-violet-600">{formatCurrency(g.totalTagihan)}</td>
                        <td className="px-3 py-3.5 text-right font-mono font-bold text-emerald-600">{formatCurrency(g.totalPembayaran)}</td>
                        <td className="px-3 py-3.5 text-right font-mono font-bold text-blue-600">{g.targetRealisasi > 0 ? formatCurrency(g.targetRealisasi) : "-"}</td>
                        <td className={`px-3 py-3.5 text-right font-mono font-bold ${g.selisih > 0 ? "text-emerald-600" : g.selisih < 0 ? "text-rose-600" : "text-slate-400"}`}>
                          {g.selisih > 0 ? formatCurrency(g.selisih) : g.selisih < 0 ? `- ${formatCurrency(Math.abs(g.selisih))}` : "Rp 0"}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="14" className="px-3 py-16 text-center">
                      <FaInfoCircle className="text-slate-100 text-5xl mx-auto mb-3" />
                      <p className="text-slate-400 font-bold text-sm">Data tagihan tidak ditemukan</p>
                    </td>
                  </tr>
                )}
              </tbody>
              {!loading && cabangSummary.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-800 text-white font-bold text-xs">
                    <td colSpan="2" className="px-3 py-4 uppercase tracking-wider">Jumlah</td>
                    <td className="px-3 py-4 text-right font-mono">{formatCurrency(cabangSummary.reduce((s, g) => s + g.daspen, 0))}</td>
                    <td className="px-3 py-4 text-right font-mono">{formatCurrency(cabangSummary.reduce((s, g) => s + g.iuran, 0))}</td>
                    <td className="px-3 py-4 text-right font-mono">{formatCurrency(cabangSummary.reduce((s, g) => s + g.studiTiru, 0))}</td>
                    <td className="px-3 py-4 text-right font-mono">{formatCurrency(cabangSummary.reduce((s, g) => s + g.derap, 0))}</td>
                    <td className="px-3 py-4 text-right font-mono">{formatCurrency(cabangSummary.reduce((s, g) => s + g.sanduka, 0))}</td>
                    <td className="px-3 py-4 text-right font-mono">{formatCurrency(cabangSummary.reduce((s, g) => s + g.kalender, 0))}</td>
                    <td className="px-3 py-4 text-right font-mono">{formatCurrency(cabangSummary.reduce((s, g) => s + g.hut, 0))}</td>
                    <td className="px-3 py-4 text-right font-mono">{formatCurrency(cabangSummary.reduce((s, g) => s + g.lainnya, 0))}</td>
                    <td className="px-3 py-4 text-right font-mono text-violet-300">{formatCurrency(visibleSummary.totalTagihan)}</td>
                    <td className="px-3 py-4 text-right font-mono text-emerald-300">{formatCurrency(visibleSummary.totalPembayaran)}</td>
                    <td className="px-3 py-4 text-right font-mono text-blue-300">{formatCurrency(cabangSummary.reduce((s, g) => s + g.targetRealisasi, 0))}</td>
                    <td className={`px-3 py-4 text-right font-mono ${(() => { const sel = cabangSummary.reduce((s, g) => s + g.targetRealisasi, 0) - visibleSummary.totalTagihan; return sel > 0 ? "text-emerald-300" : sel < 0 ? "text-rose-300" : "text-slate-300"; })()}`}>
                      {(() => { const sel = cabangSummary.reduce((s, g) => s + g.targetRealisasi, 0) - visibleSummary.totalTagihan; return sel > 0 ? formatCurrency(sel) : sel < 0 ? `- ${formatCurrency(Math.abs(sel))}` : "Rp 0"; })()}
                    </td>
                  </tr>
                </tfoot>
              )}
              </table>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-3 p-3 sm:p-4 lg:hidden">
              {loading ? (
                Array.from({ length: 5 }, (_, i) => (
                  <div key={i} className="h-40 animate-pulse rounded-2xl bg-slate-100" />
                ))
              ) : filteredTransactions.length > 0 ? (
                filteredTransactions.map((t, i) => (
                  <article key={t.id || i} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          {t.formattedDate} · {t.cabang || "-"}
                        </p>
                        <span className="mt-1 inline-flex max-w-full rounded-lg bg-violet-50 px-2.5 py-1 text-[11px] font-bold text-violet-700">
                          <span className="truncate">{t.pos || "-"}</span>
                        </span>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${getRowSisaBadgeClass(t)}`}>
                        {getRowSisaText(t)}
                      </span>
                    </div>
                    <p className="mt-3 whitespace-normal break-words text-xs leading-relaxed text-slate-600">
                      {t.keterangan || "Tidak ada keterangan"}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-violet-50/70 px-3 py-2">
                        <span className="block text-[9px] font-bold uppercase text-slate-500">Tagihan</span>
                        <strong className="mt-0.5 block break-words text-xs text-violet-700">{formatCurrency(t.tagihan)}</strong>
                      </div>
                      <div className="rounded-xl bg-emerald-50/70 px-3 py-2">
                        <span className="block text-[9px] font-bold uppercase text-slate-500">Pembayaran</span>
                        <strong className="mt-0.5 block break-words text-xs text-emerald-700">{formatCurrency(t.pembayaran)}</strong>
                      </div>
                    </div>
                    {!isReadOnly && (
                      <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
                        <button type="button" onClick={() => handleEditClick(t)} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-white px-3 text-xs font-bold text-blue-700 hover:bg-blue-50">
                          <FaEdit /> Edit
                        </button>
                        <button type="button" onClick={() => handleDeleteTransaksi(t.id)} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-3 text-xs font-bold text-rose-700 hover:bg-rose-50">
                          <FaTrash /> Hapus
                        </button>
                      </div>
                    )}
                  </article>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm font-semibold text-slate-500">
                  Data tagihan tidak ditemukan.
                </div>
              )}
              {!loading && filteredTransactions.length > 0 && (
                <div className="rounded-2xl bg-slate-800 p-4 text-white">
                  <p className="text-xs font-bold uppercase tracking-wide">Total Data Tampil</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-[10px]">
                    <div><span className="block text-slate-300">Tagihan</span><strong className="mt-1 block text-xs">{formatCurrency(visibleSummary.totalTagihan)}</strong></div>
                    <div><span className="block text-slate-300">Pembayaran</span><strong className="mt-1 block text-xs">{formatCurrency(visibleSummary.totalPembayaran)}</strong></div>
                    <div className="col-span-2 mt-1 border-t border-white/10 pt-2">
                      <span className="block text-slate-300">Sisa Tagihan</span>
                      <SisaTagihanLines summary={visibleSummary} dark className="mt-1 text-xs font-bold" />
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="hidden lg:block overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[1150px] text-left border-collapse">
              <thead>
                <tr className="sticky top-0 z-10 bg-slate-50 text-xs uppercase font-bold text-slate-700 tracking-wider border-b border-slate-200">
                  <th className="px-3 sm:px-6 py-4 text-center">No</th>
                  <th className="px-3 sm:px-6 py-4">Tgl Transaksi</th>
                  <th className="px-3 sm:px-6 py-4">Cabang</th>
                  <th className="px-3 sm:px-6 py-4">Pos</th>
                  <th className="px-3 sm:px-6 py-4">Keterangan</th>
                  <th className="px-3 sm:px-6 py-4 text-right">Tagihan (Rp)</th>
                  <th className="px-3 sm:px-6 py-4 text-right">Pembayaran (Rp)</th>
                  <th className="px-3 sm:px-6 py-4 text-right">Kurang / Lebih (Rp)</th>
                  <th className="px-3 sm:px-6 py-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {loading ? (
                  Array(5).fill(0).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan="9" className="px-6 py-6"><div className="h-4 bg-slate-100 rounded w-full"></div></td>
                    </tr>
                  ))
                ) : filteredTransactions.length > 0 ? (
                  filteredTransactions.map((t, i) => (
                    <tr key={t.id || i} className="hover:bg-slate-50/50 transition-all group">
                      <td className="px-3 sm:px-6 py-4 text-[10px] sm:text-sm font-bold text-slate-500 text-center">{i + 1}</td>
                      <td className="px-3 sm:px-6 py-4 text-[10px] sm:text-sm font-bold text-slate-500">{t.formattedDate}</td>
                      <td className="px-3 sm:px-6 py-4 text-[10px] sm:text-sm font-bold text-slate-600">{t.cabang}</td>
                      <td className="px-3 sm:px-6 py-4">
                        <span className="inline-block px-2 py-0.5 bg-violet-50 text-violet-600 rounded-lg text-[9px] sm:text-[10px] font-bold">{t.pos}</span>
                      </td>
                      <td className="px-3 sm:px-6 py-4 text-xs sm:text-sm text-slate-600 max-w-[280px] truncate" title={t.keterangan || ""}>
                        {t.keterangan || "-"}
                      </td>
                      <td className="px-3 sm:px-6 py-4 text-right text-xs sm:text-sm font-bold text-violet-700 whitespace-nowrap">
                        {formatCurrency(t.tagihan)}
                      </td>
                      <td className="px-3 sm:px-6 py-4 text-right text-xs sm:text-sm font-bold text-emerald-700 whitespace-nowrap">
                        {t.pembayaran > 0 ? formatCurrency(t.pembayaran) : "0"}
                      </td>
                      <td className={`px-3 sm:px-6 py-4 text-right text-xs sm:text-sm font-bold whitespace-nowrap ${getRowSisaTone(t) === "kurang" ? "text-rose-700" : getRowSisaTone(t) === "lebih" ? "text-emerald-700" : "text-slate-400"}`}>
                        {getRowSisaCellText(t)}
                      </td>
                      <td className="px-3 sm:px-6 py-4 text-center">
                        {!isReadOnly && (
                          <>
                            <button onClick={() => handleEditClick(t)} className="text-blue-500 hover:text-blue-700 hover:bg-blue-50 p-1.5 rounded-lg transition-all text-xs" title="Edit">
                              <FaEdit />
                            </button>
                            <button onClick={() => handleDeleteTransaksi(t.id)} className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 p-1.5 rounded-lg transition-all text-xs" title="Hapus">
                              <FaTrash />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="9" className="px-6 py-20 text-center">
                      <FaInfoCircle className="text-slate-100 text-6xl mx-auto mb-4" />
                      <p className="text-slate-400 font-bold">Data tagihan tidak ditemukan</p>
                    </td>
                  </tr>
                )}
              </tbody>
              {!loading && filteredTransactions.length > 0 && (
                <tfoot className="bg-slate-800 text-white">
                  <tr className="font-bold text-[10px] sm:text-sm">
                    <td colSpan="5" className="px-3 sm:px-6 py-5 uppercase tracking-wider">Total Tagihan Cabang</td>
                    <td className="px-3 sm:px-6 py-5 text-right">{formatCurrency(visibleSummary.totalTagihan)}</td>
                    <td className="px-3 sm:px-6 py-5 text-right">{formatCurrency(visibleSummary.totalPembayaran)}</td>
                    <td className="px-3 sm:px-6 py-5 text-right bg-blue-600">
                      <SisaTagihanLines summary={visibleSummary} dark align="right" className="text-[11px] font-bold sm:text-xs" />
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              )}
              </table>
            </div>
          </>
        )}
      </div>

      {/* Modal: Detail Transaksi Cabang */}
      <AnimatePresence>
        {showDetailModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowDetailModal(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="relative bg-white w-full max-w-4xl rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="p-6 bg-slate-800 text-white flex justify-between items-center">
                <div className="flex items-center space-x-3">
                  <FaBuilding className="text-violet-300 text-lg" />
                  <div>
                    <h3 className="text-lg font-bold uppercase tracking-tight">Detail Transaksi</h3>
                    <p className="text-slate-300 text-xs font-bold">{detailCabang}</p>
                  </div>
                </div>
                <button onClick={() => setShowDetailModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 transition-all"><FaTimes /></button>
              </div>
              <div className="overflow-y-auto">
                <div className="space-y-3 p-3 sm:p-4 lg:hidden">
                  {detailCabangTransactions.length > 0 ? detailCabangTransactions.map((t, i) => (
                    <article key={t.id || i} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[10px] font-bold uppercase text-slate-500">{t.formattedDate}</p>
                          <span className="mt-1 inline-flex rounded-lg bg-violet-50 px-2.5 py-1 text-[11px] font-bold text-violet-700">{t.pos || "-"}</span>
                        </div>
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${getRowSisaBadgeClass(t)}`}>
                          {getRowSisaText(t)}
                        </span>
                      </div>
                      <p className="mt-3 whitespace-normal break-words text-xs leading-relaxed text-slate-600">{t.keterangan || "Tidak ada keterangan"}</p>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div className="rounded-xl bg-violet-50/70 px-3 py-2"><span className="block text-[9px] font-bold uppercase text-slate-500">Tagihan</span><strong className="mt-1 block text-xs text-violet-700">{formatCurrency(t.tagihan)}</strong></div>
                        <div className="rounded-xl bg-emerald-50/70 px-3 py-2"><span className="block text-[9px] font-bold uppercase text-slate-500">Pembayaran</span><strong className="mt-1 block text-xs text-emerald-700">{formatCurrency(t.pembayaran)}</strong></div>
                      </div>
                      {!isReadOnly && (
                        <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
                          <button type="button" onClick={() => { setShowDetailModal(false); handleEditClick(t); }} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-blue-200 text-xs font-bold text-blue-700"><FaEdit /> Edit</button>
                          <button type="button" onClick={() => { setShowDetailModal(false); handleDeleteTransaksi(t.id); }} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-rose-200 text-xs font-bold text-rose-700"><FaTrash /> Hapus</button>
                        </div>
                      )}
                    </article>
                  )) : (
                    <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">Tidak ada transaksi untuk cabang ini.</div>
                  )}
                  {detailCabangTransactions.length > 0 && (
                    <div className="rounded-2xl bg-slate-800 p-4 text-white">
                      <div className="grid grid-cols-2 gap-2 text-[10px]">
                        <div><span className="block text-slate-300">Tagihan</span><strong className="mt-1 block text-xs">{formatCurrency(detailSummary.totalTagihan)}</strong></div>
                        <div><span className="block text-slate-300">Pembayaran</span><strong className="mt-1 block text-xs">{formatCurrency(detailSummary.totalPembayaran)}</strong></div>
                        <div className="col-span-2 mt-1 border-t border-white/10 pt-2">
                          <span className="block text-slate-300">Sisa Tagihan</span>
                          <SisaTagihanLines summary={detailSummary} dark className="mt-1 text-xs font-bold" />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                <div className="hidden lg:block overflow-x-auto">
                <table className="w-full min-w-[1050px] text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 tracking-wider sticky top-0 border-b border-slate-100">
                      <th className="px-4 py-4 text-center">No</th>
                      <th className="px-4 py-4">Tgl</th>
                      <th className="px-4 py-4">Pos</th>
                      <th className="px-4 py-4">Keterangan</th>
                      <th className="px-4 py-4 text-right">Tagihan</th>
                      <th className="px-4 py-4 text-right">Pembayaran</th>
                      <th className="px-4 py-4 text-right">Kurang / Lebih</th>
                      <th className="px-4 py-4 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {detailCabangTransactions.length > 0 ? (
                      detailCabangTransactions.map((t, i) => (
                        <tr key={t.id || i} className="hover:bg-violet-50/30 transition-all">
                          <td className="px-4 py-3.5 text-xs font-bold text-slate-500 text-center">{i + 1}</td>
                          <td className="px-4 py-3.5 text-xs font-bold text-slate-500">{t.formattedDate}</td>
                          <td className="px-4 py-3.5">
                            <span className="inline-block px-2 py-0.5 bg-violet-50 text-violet-600 rounded-lg text-[10px] font-bold">{t.pos}</span>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-500 max-w-[200px] truncate" title={t.keterangan || ""}>{t.keterangan || "-"}</td>
                          <td className="px-4 py-3.5 text-right text-xs font-bold text-violet-600">{formatCurrency(t.tagihan)}</td>
                          <td className="px-4 py-3.5 text-right text-xs font-bold text-emerald-600">{t.pembayaran > 0 ? formatCurrency(t.pembayaran) : "0"}</td>
                          <td className={`px-4 py-3.5 text-right text-xs font-bold whitespace-nowrap ${getRowSisaTone(t) === "kurang" ? "text-rose-600" : getRowSisaTone(t) === "lebih" ? "text-emerald-600" : "text-slate-400"}`}>
                            {getRowSisaCellText(t)}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            {!isReadOnly && (
                              <>
                                <button onClick={() => { setShowDetailModal(false); handleEditClick(t); }} className="text-blue-500 hover:text-blue-700 hover:bg-blue-50 p-1.5 rounded-lg transition-all text-xs" title="Edit">
                                  <FaEdit />
                                </button>
                                <button onClick={() => { setShowDetailModal(false); handleDeleteTransaksi(t.id); }} className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 p-1.5 rounded-lg transition-all text-xs" title="Hapus">
                                  <FaTrash />
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="8" className="px-4 py-16 text-center">
                          <FaInfoCircle className="text-slate-100 text-5xl mx-auto mb-3" />
                          <p className="text-slate-400 font-bold text-sm">Tidak ada transaksi untuk cabang ini</p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                  {detailCabangTransactions.length > 0 && (
                    <tfoot className="bg-slate-800 text-white">
                      <tr className="font-bold text-xs">
                        <td colSpan="4" className="px-4 py-4 uppercase tracking-wider">Total</td>
                        <td className="px-4 py-4 text-right">
                          {formatCurrency(detailSummary.totalTagihan)}
                        </td>
                        <td className="px-4 py-4 text-right">
                          {formatCurrency(detailSummary.totalPembayaran)}
                        </td>
                        <td className="px-4 py-4 text-right bg-blue-600">
                          <SisaTagihanLines summary={detailSummary} dark align="right" className="text-[11px] font-bold" />
                        </td>
                        <td></td>
                      </tr>
                    </tfoot>
                  )}
                </table>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
{/* Modal: Input Keuangan Cabang */}
      <AnimatePresence>
        {showModalCabang && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowModalCabang(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="relative bg-white w-full max-w-2xl rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="p-8 bg-violet-500 text-white flex justify-between items-center">
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center text-2xl backdrop-blur-md"><FaBuilding /></div>
                  <div>
                    <h3 className="text-xl font-bold uppercase tracking-tight">Keuangan Cabang</h3>
                    <p className="text-violet-100 text-xs font-bold">Catat transaksi keuangan cabang</p>
                  </div>
                </div>
                <button onClick={() => setShowModalCabang(false)} className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10 transition-all"><FaTimes /></button>
              </div>
              <form onSubmit={handleSubmit} className="space-y-5 overflow-y-auto p-4 sm:space-y-6 sm:p-8">
                {/* Cabang */}
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block px-1">Cabang</label>
                  <select required value={formCabang.cabang} onChange={(e) => {
                    const cabangVal = e.target.value;
                    setFormCabang(prev => ({ ...prev, cabang: cabangVal, items: [{ pos: "", tagihan: "", pembayaran: "", keterangan: "" }] }));
                    fetchPeruntukanCabang(cabangVal, formCabang.setoranBulan, formCabang.setoranTahun, 0);
                    fetchAllBankValues(cabangVal, formCabang.setoranBulan, formCabang.setoranTahun);
                    fetchTunggakan(cabangVal, formCabang.setoranBulan, formCabang.setoranTahun, true);
                  }} className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-slate-700">
                    <option value="">Pilih Cabang</option>
                    {cabangList.map(c => <option key={c.id} value={c.kecamatan}>{c.kecamatan}</option>)}
                  </select>
                </div>

                {/* Tanggal & Metode */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-6">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block px-1">Tanggal</label>
                    <input type="date" required value={formCabang.tanggalTransaksi} onChange={(e) => setFormCabang({ ...formCabang, tanggalTransaksi: e.target.value })} className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-slate-700" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block px-1">Metode</label>
                    <select required value={formCabang.jenisPenerimaan} onChange={(e) => setFormCabang({ ...formCabang, jenisPenerimaan: e.target.value })} className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-slate-700">
                      <option value="Transfer">Transfer</option>
                      <option value="Tunai">Tunai</option>
                    </select>
                  </div>
                </div>

                {/* Bulan & Tahun */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-6">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block px-1">Bulan Pembayaran</label>
                    <select required value={formCabang.setoranBulan} onChange={(e) => {
                      const bulanVal = e.target.value;
                      setFormCabang(prev => ({ ...prev, setoranBulan: bulanVal }));
                      formCabang.items.forEach((item, idx) => fetchPeruntukanCabang(formCabang.cabang, bulanVal, formCabang.setoranTahun, idx, item.pos));
                      fetchAllBankValues(formCabang.cabang, bulanVal, formCabang.setoranTahun);
                      fetchTunggakan(formCabang.cabang, bulanVal, formCabang.setoranTahun, true);
                    }} className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-slate-700">
                      {months.map((month) => (<option key={month.value} value={month.value}>{month.label}</option>))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block px-1">Tahun Pembayaran</label>
                    <select required value={formCabang.setoranTahun} onChange={(e) => {
                      const tahunVal = Number(e.target.value);
                      setFormCabang(prev => ({ ...prev, setoranTahun: tahunVal }));
                      formCabang.items.forEach((item, idx) => fetchPeruntukanCabang(formCabang.cabang, formCabang.setoranBulan, tahunVal, idx, item.pos));
                      fetchAllBankValues(formCabang.cabang, formCabang.setoranBulan, tahunVal);
                      fetchTunggakan(formCabang.cabang, formCabang.setoranBulan, tahunVal, true);
                    }} className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-slate-700">
                      {yearOptions.map((year) => (<option key={year} value={year}>{year}</option>))}
                    </select>
                  </div>
                </div>

                {/* Transaksi Sukses Total */}
                <div>
                  <label className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mb-2 block px-1">Transaksi Sukses</label>
                  <div className="relative">
                    <span className="absolute left-5 top-1/2 -translate-y-1/2 text-lg font-bold text-blue-400">Rp</span>
                    <input type="text" readOnly value={transaksiSuksesTotal.toLocaleString("id-ID")} placeholder="0" className="w-full pl-14 pr-5 py-5 bg-blue-50 border-2 border-blue-100 rounded-2xl outline-none font-bold text-2xl text-blue-600" />
                  </div>
                </div>

                {/* Tunggakan / Kekurangan Bulan Sebelumnya */}
                {showTunggakan && formCabang.cabang && (
                  <div className="bg-amber-50 border-2 border-amber-200 rounded-[24px] p-4 space-y-3">
                    {/* Header */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <FaInfoCircle className="text-amber-500 text-sm" />
                        <span className="text-xs font-bold text-amber-700 uppercase tracking-widest">
                          Tunggakan {tunggakanList.length} transaksi dari {groupTunggakanByMonth(tunggakanList).length} bulan sebelumnya
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowTunggakan(false)}
                        className="text-amber-400 hover:text-amber-600 p-1"
                      >
                        <FaTimes size={12} />
                      </button>
                    </div>

                    {/* TOTAL KEKURANGAN - prominent aggregate */}
                    <div className="bg-rose-500 rounded-2xl p-4 -mx-1">
                      <div className="text-[10px] font-bold text-rose-100 uppercase tracking-widest mb-1">
                        Total Kekurangan Bulan Sebelumnya
                      </div>
                      <div className="text-3xl font-bold text-white">
                        Rp {totalKekuranganBulanSebelumnya.toLocaleString("id-ID")}
                      </div>
                    </div>

                    {/* Per-bulan breakdown */}
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {groupTunggakanByMonth(tunggakanList).map(group => (
                        <div key={`${group.tahun}-${group.bulan}`} className="bg-white rounded-xl p-3 border border-amber-100">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] font-bold text-amber-700 uppercase">
                              {monthNumToLabel(group.bulan)} {group.tahun}
                            </span>
                            <span className="text-xs font-bold text-rose-600">
                              Rp {group.totalSisa.toLocaleString("id-ID")}
                            </span>
                          </div>
                          {group.items.map((item, i) => (
                            <div key={i} className="flex items-center justify-between text-[10px] text-slate-500 py-0.5">
                              <span>{item.pos}</span>
                              <span className="font-medium">Rp {item.sisa.toLocaleString("id-ID")}</span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between border-t border-amber-200 pt-3">
                      <span className="text-xs font-bold text-amber-700 uppercase">Total Tunggakan</span>
                      <span className="text-sm font-bold text-rose-600">Rp {(totalTunggakan + piutangCabangBulanLalu).toLocaleString("id-ID")}</span>
                    </div>
                  </div>
                )}

                {/* Dynamic Items */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">Pos & Keterangan</label>
                    <button type="button" onClick={addCabangItem} disabled={!formCabang.cabang} className="flex items-center space-x-1 px-3 py-1.5 bg-violet-100 text-violet-600 rounded-xl text-[10px] font-bold hover:bg-violet-200 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
                      <FaPlus size={10} /> <span>Tambah</span>
                    </button>
                  </div>
                  {formCabang.items.map((item, idx) => (
                    <motion.div key={idx} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="p-4 bg-violet-50/50 border border-violet-100 rounded-[24px] space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="flex-1 space-y-3">
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block px-1">Pos</label>
                              <select disabled={!formCabang.cabang} required={idx === 0} value={item.pos} onChange={(e) => {
                                handleItemPosChange(idx, e.target.value);
                              }} className="w-full px-3 py-2.5 bg-white border border-violet-100 rounded-xl outline-none font-bold text-sm text-slate-700 disabled:opacity-50 disabled:cursor-not-allowed">
                                <option value="">{formCabang.cabang ? "Pilih Pos" : "Pilih Cabang dulu"}</option>
                                {posPenerimaanList.map(p => <option key={p.id} value={p.namaPosPenerimaan}>{p.namaPosPenerimaan}</option>)}
                              </select>
                            </div>
                            {item.pos && (
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block px-1">Tagihan</label>
                                  <div className="relative">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">Rp</span>
                                    <input type="text" value={item.tagihan ? Number(item.tagihan).toLocaleString("id-ID") : ""} onChange={(e) => updateCabangItem(idx, "tagihan", e.target.value.replace(/[^0-9]/g, ''))} placeholder="0" className="w-full pl-9 pr-3 py-2.5 bg-white border border-violet-100 rounded-xl outline-none font-bold text-sm text-violet-600" />
                                  </div>
                                </div>
                                <div>
                                  <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block px-1">Pembayaran</label>
                                  <div className="relative">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">Rp</span>
                                    <input type="text" value={item.pembayaran ? Number(item.pembayaran).toLocaleString("id-ID") : ""} onChange={(e) => updateCabangItem(idx, "pembayaran", e.target.value.replace(/[^0-9]/g, ''))} placeholder="0" className="w-full pl-9 pr-3 py-2.5 bg-white border border-violet-100 rounded-xl outline-none font-bold text-sm text-violet-600" />
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                          {item.tagihan > 0 && (
                            <p className="text-[9px] text-slate-400 font-medium italic px-1">
                              {terbilang(Number(item.tagihan))}
                            </p>
                          )}
                          <div>
                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block px-1">Keterangan</label>
                            <input type="text" value={item.keterangan} onChange={(e) => updateCabangItem(idx, "keterangan", e.target.value)} placeholder="Keterangan..." className="w-full px-3 py-2.5 bg-white border border-violet-100 rounded-xl outline-none font-medium text-sm text-slate-700" />
                          </div>
                          {String(item.pos || "").toUpperCase().replace(/[^A-Z0-9]/g, "").includes("SANDUKA") && (
                            <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-[10px] leading-relaxed text-emerald-800">
                              Saat disimpan, nilai <b>Pembayaran</b> akan otomatis dicatat sebagai pemasukan Iuran Sanduka di Buku Kas. Nilai Tagihan saja belum dihitung sebagai uang masuk.
                            </div>
                          )}
                        </div>
                        {formCabang.items.length > 1 && (
                          <button type="button" onClick={() => removeCabangItem(idx)} className="p-2 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all mt-6">
                            <FaTimes size={14} />
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>

                {/* Totals */}
                {formCabang.items.some(i => i.pos) && (
                  <div className="p-5 bg-slate-50 border border-slate-200 rounded-[32px] space-y-3">
                    <div className="flex items-center justify-between py-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Tagihan</span>
                      <span className="text-lg font-bold text-violet-600">Rp {formCabang.items.reduce((s, i) => s + (Number(i.tagihan) || 0), 0).toLocaleString("id-ID")}</span>
                    </div>
                    <div className="flex items-center justify-between py-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Pembayaran</span>
                      <span className="text-lg font-bold text-emerald-600">Rp {formCabang.items.reduce((s, i) => s + (Number(i.pembayaran) || 0), 0).toLocaleString("id-ID")}</span>
                    </div>
                    <div className="border-t border-slate-200 pt-3 flex items-center justify-between">
                      <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest">Total Akhir</span>
                      <span className="text-xl font-bold text-blue-600">Rp {(transaksiSuksesTotal - formCabang.items.reduce((s, i) => s + (Number(i.pembayaran) || 0), 0)).toLocaleString("id-ID")}</span>
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-4 pt-2">
                  <button type="button" onClick={() => setShowModalCabang(false)} className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold uppercase text-xs">Batal</button>
                  <button type="submit" disabled={submitting} className="flex-1 py-4 bg-violet-500 text-white rounded-2xl font-bold uppercase text-xs shadow-lg shadow-violet-100">
                    {submitting ? "Menyimpan..." : `Simpan (${formCabang.items.filter(i => i.pos).length || 0})`}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Kelola Pos */}
      <AnimatePresence>
        {showModalPos && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowModalPos(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="relative bg-white w-full max-w-lg rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
              <div className="p-6 bg-slate-800 text-white flex justify-between items-center">
                <h3 className="text-lg font-bold uppercase tracking-tight">Daftar Pos Penerimaan</h3>
                <button onClick={() => setShowModalPos(false)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 transition-all"><FaTimes /></button>
              </div>
              <div className="p-6 overflow-y-auto">
                {posPenerimaanList.length === 0 ? (
                  <p className="text-slate-400 font-bold text-center py-8">Belum ada pos penerimaan</p>
                ) : (
                  posPenerimaanList.map(p => (
                    <div key={p.id} className="flex items-center justify-between p-3 hover:bg-slate-50 rounded-xl transition-all">
                      <span className="font-bold text-sm text-slate-700">{p.namaPosPenerimaan}</span>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirm Modal */}
      <AnimatePresence>
        {confirmModal.isOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="relative bg-white w-full max-w-md rounded-[32px] p-8 shadow-2xl">
              <h3 className="text-lg font-bold text-slate-800 mb-2">{confirmModal.title}</h3>
              <p className="text-sm text-slate-500 mb-6">{confirmModal.message}</p>
              <div className="flex gap-3">
                <button onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))} className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-2xl font-bold text-xs uppercase">Batal</button>
                <button onClick={confirmModal.onConfirm} disabled={confirmModal.isLoading} className="flex-1 py-3 bg-rose-500 text-white rounded-2xl font-bold text-xs uppercase">
                  {confirmModal.isLoading ? "Memproses..." : "Hapus"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Modal */}
      <AnimatePresence>
        {showEditModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowEditModal(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="relative bg-white w-full max-w-2xl rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="p-8 bg-blue-500 text-white flex justify-between items-center">
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center text-2xl backdrop-blur-md"><FaEdit /></div>
                  <div>
                    <h3 className="text-xl font-bold uppercase tracking-tight">Edit Transaksi Cabang</h3>
                    <p className="text-blue-100 text-xs font-bold">{editForm.cabang} - {editForm.pos}</p>
                  </div>
                </div>
                <button onClick={() => setShowEditModal(false)} className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10 transition-all"><FaTimes /></button>
              </div>
              <form onSubmit={handleSaveEdit} className="space-y-5 overflow-y-auto p-4 sm:space-y-6 sm:p-8">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-6">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block px-1">Tanggal</label>
                    <input type="date" required value={editForm.tanggalTransaksi} onChange={(e) => setEditForm({ ...editForm, tanggalTransaksi: e.target.value })} className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-slate-700" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block px-1">Metode</label>
                    <select required value={editForm.jenisPenerimaan} onChange={(e) => setEditForm({ ...editForm, jenisPenerimaan: e.target.value })} className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-slate-700">
                      <option value="Transfer">Transfer</option>
                      <option value="Tunai">Tunai</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mb-2 block px-1">Transaksi Sukses</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-blue-400">Rp</span>
                    <input type="text" readOnly value={Number(editForm.transaksiSukses).toLocaleString("id-ID")} className="w-full pl-10 pr-4 py-3.5 bg-blue-50 border border-blue-100 rounded-2xl outline-none font-bold text-lg text-blue-600" />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-6">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block px-1">Tagihan</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">Rp</span>
                      <input type="text" required value={Number(editForm.tagihan).toLocaleString("id-ID")} onChange={(e) => setEditForm({ ...editForm, tagihan: e.target.value.replace(/[^0-9]/g, '') })} className="w-full pl-10 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-lg text-violet-600" />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block px-1">Pembayaran</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">Rp</span>
                      <input type="text" value={Number(editForm.pembayaran).toLocaleString("id-ID")} onChange={(e) => setEditForm({ ...editForm, pembayaran: e.target.value.replace(/[^0-9]/g, '') })} className="w-full pl-10 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-lg text-emerald-600" />
                    </div>
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block px-1">Keterangan</label>
                  <textarea value={editForm.keterangan} onChange={(e) => setEditForm({ ...editForm, keterangan: e.target.value })} placeholder="Keterangan..." className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-medium text-slate-700 h-24 resize-none" />
                </div>
                <div className="flex gap-4">
                  <button type="button" onClick={() => setShowEditModal(false)} className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold uppercase text-xs">Batal</button>
                  <button type="submit" disabled={submitting} className="flex-1 py-4 bg-blue-500 text-white rounded-2xl font-bold uppercase text-xs shadow-lg shadow-blue-100">
                    {submitting ? "Menyimpan..." : "Simpan Perubahan"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default TagihanForm;
