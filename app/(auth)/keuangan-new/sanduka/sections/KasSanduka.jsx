"use client";
import React, { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FaPlus,
  FaSearch,
  FaArrowUp,
  FaArrowDown,
  FaMinus,
  FaFileExport,
  FaFileExcel,
  FaPrint,
  FaCog,
  FaCheckDouble,
  FaTrash,
  FaEdit,
  FaInfoCircle,
  FaWallet,
  FaTimes,
  FaSave,
  FaCalendarAlt,
  FaMoneyBillWave,
  FaTag,
  FaBuilding,
  FaAlignLeft,
  FaUndo,
} from "react-icons/fa";
import BackButton from "../../components/BackButton";
import GlobalApi from "@/app/_utils/GlobalApi";
import * as XLSX from "xlsx";
import toast, { Toaster } from "react-hot-toast";

// Ekstrak nama cabang dari keterangan transaksi
// Contoh: "Pemasukan Sanduka Sumbangan Anggota Cabang PAKIS AJI (Transfer) untuk Maret 2026"
// Output: "PAKIS AJI"
const extractCabangFromKeterangan = (keterangan) => {
  if (!keterangan || typeof keterangan !== "string") return null;
  const match = keterangan.match(/Cabang\s+([^(]+)/i);
  if (match && match[1]) return match[1].trim().toUpperCase();
  const match2 = keterangan.match(/Cabang\s+([^(]+)\s*\(/);
  if (match2 && match2[1]) return match2[1].trim().toUpperCase();
  return null;
};

const KasSanduka = () => {
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState([]);
  const [monthFilter, setMonthFilter] = useState(
    String(new Date().getMonth() + 1).padStart(2, "0"),
  );
  const [yearFilter, setYearFilter] = useState(new Date().getFullYear());
  const [searchQuery, setSearchQuery] = useState("");

  const [summary, setSummary] = useState({
    saldoAwal: 0,
    masuk: 0,
    keluar: 0,
    saldoAkhir: 0,
  });

  const months = [
    { value: "01", label: "Januari" },
    { value: "02", label: "Februari" },
    { value: "03", label: "Maret" },
    { value: "04", label: "April" },
    { value: "05", label: "Mei" },
    { value: "06", label: "Juni" },
    { value: "07", label: "Juli" },
    { value: "08", label: "Agustus" },
    { value: "09", label: "September" },
    { value: "10", label: "Oktober" },
    { value: "11", label: "November" },
    { value: "12", label: "Desember" },
  ];

  // Modal States
  const [showModalIn, setShowModalIn] = useState(false);
  const [showModalOut, setShowModalOut] = useState(false);
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => { },
    type: "danger",
    isLoading: false,
  });
  const [posPenerimaanList, setPosPenerimaanList] = useState([]);
  const [posPengeluaranList, setPosPengeluaranList] = useState([]);
  const [cabangList, setCabangList] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // Kelola Pos States
  const [showModalPos, setShowModalPos] = useState(false);
  const [posTab, setPosTab] = useState("penerimaan"); // "penerimaan" or "pengeluaran"
  const [newPosName, setNewPosName] = useState("");

  // Form States
  const [formIn, setFormIn] = useState({
    tanggalTransaksi: new Date().toISOString().split("T")[0],
    jenisPenerimaan: "Transfer",
    posPenerimaan: "",
    cabang: "",
    setoranBulan: months[new Date().getMonth()].label,
    setoranTahun: new Date().getFullYear(),
    nominal: 0,
    keterangan: "",
  });

  const [formOut, setFormOut] = useState({
    tanggalTransaksi: new Date().toISOString().split("T")[0],
    jenisPengeluaran: "Tunai",
    posPengeluaran: "",
    cabang: "",
    pengeluaranBulan: months[new Date().getMonth()].label,
    pengeluaranTahun: new Date().getFullYear(),
    nominal: 0,
    keterangan: "",
    // Santunan Duka fields
    bulanMeninggal: months[new Date().getMonth()].label,
    tahunMeninggal: new Date().getFullYear(),
    yangMeninggal: "",
    namaPenerima: "",
  });

  // State for deceased members dropdown (Santunan Duka)
  const [allNames, setAllNames] = useState([]);
  const [filteredNames, setFilteredNames] = useState([]);
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);
  const [showManualInput, setShowManualInput] = useState(false);
  const [loadingNames, setLoadingNames] = useState(false);
  const dropdownRef = useRef(null);

  const [showEditModal, setShowEditModal] = useState(false);
  const [editJenis, setEditJenis] = useState("");
  const [editForm, setEditForm] = useState({});

  const isSantunanDukaSelected =
    formOut.posPengeluaran === "Santunan Duka Anggota";

  useEffect(() => {
    fetchData();
    fetchAuxData();
  }, [monthFilter, yearFilter]);

  // Close autocomplete dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownVisible(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch deceased members when bulan/tahun meninggal changes (Santunan Duka)
  useEffect(() => {
    if (!isSantunanDukaSelected) return;
    const monthObj = months.find((m) => m.label === formOut.bulanMeninggal);
    if (!monthObj || !formOut.tahunMeninggal) return;
    fetchDeceasedNames(formOut.tahunMeninggal, Number(monthObj.value));
  }, [isSantunanDukaSelected, formOut.bulanMeninggal, formOut.tahunMeninggal]);

  const fetchDeceasedNames = async (year, month) => {
    setLoadingNames(true);
    try {
      const deceasedData = await GlobalApi.getNamaKwitansi(year, month);
      const list = Array.isArray(deceasedData) ? deceasedData : [];
      setAllNames(list);
      setFilteredNames(list);
    } catch (e) {
      console.warn("Failed to fetch deceased members:", e);
      setAllNames([]);
      setFilteredNames([]);
    } finally {
      setLoadingNames(false);
    }
  };

  const handleSearchYangMeninggal = (e) => {
    const value = e.target.value;
    const searchTerm = value.toLowerCase();
    setFormOut((prev) => ({ ...prev, yangMeninggal: value }));
    setFilteredNames(
      allNames.filter((n) =>
        n.namaLengkap?.toLowerCase().includes(searchTerm),
      ),
    );
    setIsDropdownVisible(true);
  };

  const handleSelectYangMeninggal = (nameObj) => {
    setFormOut((prev) => ({
      ...prev,
      yangMeninggal: nameObj.namaLengkap || nameObj,
    }));
    setIsDropdownVisible(false);
  };

  const fetchAuxData = async () => {
    try {
      const [resPosIn, resPosOut, resCabang] = await Promise.all([
        GlobalApi.getPosPenerimaanSanduka(),
        GlobalApi.getPosPengeluaranSanduka(),
        GlobalApi.getCabang(),
      ]);
      setPosPenerimaanList(
        (resPosIn || []).sort((a, b) =>
          a.namaPosPenerimaan.localeCompare(b.namaPosPenerimaan),
        ),
      );
      setPosPengeluaranList(
        (resPosOut || []).sort((a, b) =>
          a.namaPosPengeluaran.localeCompare(b.namaPosPengeluaran),
        ),
      );
      setCabangList(
        (resCabang.data || []).sort((a, b) => {
          const nameA = a.kecamatan || a.namaCabang || a.cabang || String(a);
          const nameB = b.kecamatan || b.namaCabang || b.cabang || String(b);
          return nameA.localeCompare(nameB);
        }),
      );
    } catch (error) {
      console.error("Error fetching aux data:", error);
    }
  };


  const fetchData = async () => {
    setLoading(true);
    try {
      const targetBulan = Number(monthFilter);
      const targetTahun = Number(yearFilter);

      // 1. Fetch current month data
      const currentMonthData = await GlobalApi.getTableKasSanduka(
        targetBulan,
        targetTahun,
      );

      // 2. Legacy Manual Calculation: Loop back to March 2021 to get Saldo Awal
      const maret2021 = new Date(2021, 2, 1);
      let tempDate = new Date(targetTahun, targetBulan - 1, 1);
      tempDate.setMonth(tempDate.getMonth() - 1);

      let allPreviousData = [];
      while (tempDate >= maret2021) {
        const b = tempDate.getMonth() + 1;
        const y = tempDate.getFullYear();
        try {
          const data = await GlobalApi.getTableKasSanduka(b, y);
          allPreviousData.push(...(Array.isArray(data) ? data : []));
        } catch (e) {
          console.warn(`Failed to fetch legacy data for ${b}-${y}`);
        }
        tempDate.setMonth(tempDate.getMonth() - 1);
      }

      let saldoAwalManual = 0;
      allPreviousData.forEach((item) => {
        saldoAwalManual += (item.debet || 0) - (item.kredit || 0);
      });

      // 3. Replicate Saldo Awal row logic
      const hasSaldoAwal = currentMonthData.some((item) =>
        String(item.nomorBukti || "")
          .toLowerCase()
          .includes("saldo awal sanduka"),
      );

      let processed = [...currentMonthData];
      if (!hasSaldoAwal) {
        processed = [
          {
            id: "virtual-saldo-awal",
            tanggalTransaksi: [targetTahun, targetBulan, 1],
            nomorBukti: "SALDO AWAL SANDUKA",
            keterangan: `Saldo Sanduka Periode ${monthFilter}-${targetTahun}`,
            debet: saldoAwalManual,
            kredit: 0,
            isVirtual: true,
          },
          ...currentMonthData,
        ];
      }

      // 4. Calculate running balance and totals for summary
      let currentBalance = 0;
      let totalMasuk = 0;
      let totalKeluar = 0;

      const transactionsWithBalance = processed.map((item) => {
        const d = item.debet || 0;
        const k = item.kredit || 0;

        if (!item.isVirtual) {
          totalMasuk += d;
          totalKeluar += k;
        }

        currentBalance += d - k;
        return {
          ...item,
          runningBalance: currentBalance,
          formattedDate: Array.isArray(item.tanggalTransaksi)
            ? `${String(item.tanggalTransaksi[2]).padStart(2, "0")}-${String(item.tanggalTransaksi[1]).padStart(2, "0")}-${item.tanggalTransaksi[0]}`
            : new Date(item.tanggalTransaksi).toLocaleDateString("id-ID"),
        };
      });

      setTransactions(transactionsWithBalance);
      setSummary({
        saldoAwal: saldoAwalManual,
        masuk: totalMasuk,
        keluar: totalKeluar,
        saldoAkhir: currentBalance,
      });
    } catch (error) {
      console.error("Error fetching ledger:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddPos = async () => {
    if (!newPosName) {
      toast.error("Nama pos tidak boleh kosong!");
      return;
    }
    setSubmitting(true);
    try {
      if (posTab === "penerimaan") {
        await GlobalApi.postPosPenerimaanSanduka({
          namaPosPenerimaan: newPosName,
        });
      } else {
        await GlobalApi.postPosPengeluaranSanduka({
          namaPosPengeluaran: newPosName,
        });
      }
      toast.success("Pos berhasil ditambahkan!");
      setNewPosName("");
      fetchAuxData();
    } catch (error) {
      console.error("Error add pos:", error);
      toast.error("Gagal menambahkan pos.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePos = async (id, type) => {
    setConfirmModal({
      isOpen: true,
      title: "Hapus Kategori",
      message:
        "Apakah Anda yakin ingin menghapus pos ini? Tindakan ini tidak dapat dibatalkan.",
      type: "danger",
      onConfirm: async () => {
        try {
          if (type === "penerimaan") {
            await GlobalApi.deletePosPenerimaanSanduka(id);
          } else {
            await GlobalApi.deletePosPengeluaranSanduka(id);
          }
          toast.success("Pos berhasil dihapus!");
          fetchAuxData();
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        } catch (error) {
          console.error("Error delete pos:", error);
          toast.error("Gagal menghapus pos. Pos sistem tidak bisa dihapus.");
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  const handleDeleteRow = async (id, jenis) => {
    const confirmDelete = confirm("Yakin ingin menghapus data ini?");
    if (!confirmDelete) return;

    try {
      if (jenis === "PEMASUKAN") {
        await GlobalApi.deletePemasukanSanduka(id);
      } else if (jenis === "PENGELUARAN") {
        await GlobalApi.deletePengeluaranSanduka(id);
      } else {
        throw new Error("Jenis transaksi tidak dikenali");
      }

      toast.success("Data berhasil dihapus!");
      fetchData();
    } catch (error) {
      console.error("Gagal menghapus:", error);
      toast.error("Gagal hapus data.");
    }
  };

  const handleEditClick = async (id, jenis) => {
    try {
      const cleanJenis = jenis?.trim().toUpperCase();
      setEditJenis(cleanJenis);

      let data;

      if (cleanJenis === "PEMASUKAN") {
        data = await GlobalApi.getPemasukanKasSandukaById(id);
      } else if (cleanJenis === "PENGELUARAN") {
        data = await GlobalApi.getPengeluaranKasSandukaById(id);
      } else {
        throw new Error("Jenis tidak valid");
      }

      // format tanggal aman
      const tanggal = Array.isArray(data.tanggalTransaksi)
        ? `${data.tanggalTransaksi[0]}-${String(data.tanggalTransaksi[1]).padStart(2, "0")}-${String(data.tanggalTransaksi[2]).padStart(2, "0")}`
        : data.tanggalTransaksi;

      // mapping seragam (pakai "pos")
      setEditForm({
        id: data.id,
        tanggalTransaksi: tanggal,
        nomorBukti: data.nomorBukti,
        pos: data.posPenerimaan || data.posPengeluaran || "",
        setoranBulan: data.setoranBulan,
        setoranTahun: data.setoranTahun,
        jenis: data.jenisPenerimaan || data.jenisPengeluaran || "",
        cabang: data.cabang,
        nominal: data.nominal,
        keterangan: data.keterangan,
        yangMeninggal: data.yangMeninggal || "",
        namaPenerima: data.namaPenerima || "",
      });

      setShowEditModal(true);
    } catch (error) {
      console.error("Gagal ambil data:", error);
      toast.error("Gagal mengambil data.");
    }
  };

  const handleSaveEdit = async () => {
    try {
      if (!editForm.tanggalTransaksi) {
        throw new Error("Tanggal wajib diisi");
      }

      const [year, month] = editForm.tanggalTransaksi.split("-");

      if (editJenis === "PEMASUKAN") {
        const payload = {
          id: editForm.id,
          tanggalTransaksi: editForm.tanggalTransaksi,
          posPenerimaan: editForm.pos, // mapping balik ke backend
          setoranBulan: Number(month),
          setoranTahun: Number(year),
          jenisPenerimaan: editForm.jenis,
          cabang: editForm.cabang,
          nominal: Number(editForm.nominal),
          keterangan: editForm.keterangan,
        };

        await GlobalApi.updatePemasukanKasSanduka(editForm.id, payload);
      } else if (editJenis === "PENGELUARAN") {
        const payload = {
          tanggalTransaksi: editForm.tanggalTransaksi,
          posPengeluaran: editForm.pos,
          setoranBulan: Number(month),
          setoranTahun: Number(year),
          jenisPengeluaran: editForm.jenis, // ⚠️ pastikan ini BENAR
          cabang: editForm.cabang,
          nominal: Number(editForm.nominal),
          yangMeninggal: editForm.yangMeninggal || "",
          namaPenerima: editForm.namaPenerima || "",
          keterangan: editForm.keterangan,
        };

        await GlobalApi.updatePengeluaranKasSanduka(editForm.id, payload);
      }

      toast.success("Data berhasil diperbarui!");
      setShowEditModal(false);
      fetchData();
    } catch (error) {
      console.error("Gagal update:", error);
      toast.error("Gagal menyimpan perubahan.");
    }
  };

  const terbilang = (n) => {
    if (n === 0 || !n || isNaN(n)) return "Nol";
    const num = Math.floor(Math.abs(Number(n)));
    if (num === 0) return "Nol";

    const bilangan = [
      "",
      "Satu",
      "Dua",
      "Tiga",
      "Empat",
      "Lima",
      "Enam",
      "Tujuh",
      "Delapan",
      "Sembilan",
      "Sepuluh",
      "Sebelas",
    ];

    const convert = (x) => {
      let temp = "";
      if (x < 12) temp = " " + bilangan[x];
      else if (x < 20) temp = convert(x - 10) + " Belas";
      else if (x < 100)
        temp = convert(Math.floor(x / 10)) + " Puluh" + convert(x % 10);
      else if (x < 200) temp = " Seratus" + convert(x - 100);
      else if (x < 1000)
        temp = convert(Math.floor(x / 100)) + " Ratus" + convert(x % 100);
      else if (x < 2000) temp = " Seribu" + convert(x - 1000);
      else if (x < 1000000)
        temp = convert(Math.floor(x / 1000)) + " Ribu" + convert(x % 1000);
      else if (x < 1000000000)
        temp = convert(Math.floor(x / 1000000)) + " Juta" + convert(x % 1000000);
      else if (x < 1000000000000)
        temp =
          convert(Math.floor(x / 1000000000)) +
          " Miliar" +
          convert(x % 1000000000);
      return temp;
    };

    return convert(num).trim().replace(/\s+/g, " ");
  };

  const formatCurrency = (val) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val || 0);

  const filteredTransactions = transactions.filter(
    (t) =>
      t.keterangan?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.nomorBukti?.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const exportToExcel = () => {
    try {
      const excelData = [
        [
          "No",
          "Tanggal",
          "Nomor Bukti",
          "Keterangan",
          "Debet",
          "Kredit",
          "Saldo",
        ],
      ];

      transactions.forEach((t, i) => {
        excelData.push([
          i + 1,
          t.formattedDate,
          t.nomorBukti || "-",
          t.keterangan || "-",
          t.debet,
          t.kredit,
          t.runningBalance,
        ]);
      });

      excelData.push([]);
      excelData.push([
        "",
        "",
        "",
        "TOTAL",
        summary.masuk,
        summary.keluar,
        summary.saldoAkhir,
      ]);

      const ws = XLSX.utils.aoa_to_sheet(excelData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Buku Kas");
      XLSX.writeFile(wb, `Buku_Kas_Sanduka_${monthFilter}_${yearFilter}.xlsx`);
    } catch (err) {
      console.error("Export error:", err);
    }
  };

  const printLedger = () => {
    window.print();
  };

  const handleSesuaiTarget = async () => {
    const targetDate = showModalIn
      ? formIn.tanggalTransaksi
      : new Date().toISOString().split("T")[0];

    setConfirmModal({
      isOpen: true,
      title: "Generate Sesuai Target",
      message: `Apakah Anda yakin ingin men-generate data setoran sesuai target untuk tanggal ${targetDate}? Semua cabang akan tercatat secara otomatis.`,
      type: "info",
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, isLoading: true }));
        setSubmitting(true);
        try {
          await GlobalApi.postSesuaiTargetSanduka(targetDate);
          toast.success("Data sesuai target berhasil dibuat!");
          if (showModalIn) setShowModalIn(false);
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
          fetchData();
        } catch (error) {
          console.error("Error generating target:", error);
          toast.error("Gagal men-generate data. Coba lagi nanti.");
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        } finally {
          setSubmitting(false);
          setConfirmModal((prev) => ({ ...prev, isLoading: false }));
        }
      },
    });
  };

  const handleSubmitIn = async (e) => {
    e.preventDefault();
    if (!formIn.posPenerimaan || !formIn.cabang || formIn.nominal <= 0) {
      toast.error("Harap isi semua field yang wajib!");
      return;
    }
    setSubmitting(true);
    try {
      const monthObj = months.find((m) => m.label === formIn.setoranBulan);
      const monthInt = monthObj ? parseInt(monthObj.value, 10) : new Date().getMonth() + 1;

      const payload = {
        ...formIn,
        setoranBulan: monthInt,
        setoranTahun: parseInt(formIn.setoranTahun, 10),
      };

      await GlobalApi.postPemasukanSanduka(payload);
      toast.success("Pemasukan kas berhasil dicatat!");
      setShowModalIn(false);
      setFormIn({
        tanggalTransaksi: new Date().toISOString().split("T")[0],
        jenisPenerimaan: "Transfer",
        posPenerimaan: "",
        cabang: "",
        setoranBulan: months[new Date().getMonth()].label,
        setoranTahun: new Date().getFullYear(),
        nominal: 0,
        keterangan: "",
      });
      fetchData();
    } catch (error) {
      console.error("Error post pemasukan:", error);
      toast.error("Gagal mencatat pemasukan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitOut = async (e) => {
    e.preventDefault();
    const isSantunanDuka = formOut.posPengeluaran === "Santunan Duka Anggota";
    if (!formOut.posPengeluaran || (!isSantunanDuka && !formOut.cabang) || formOut.nominal <= 0) {
      toast.error("Harap isi semua field yang wajib!");
      return;
    }
    setSubmitting(true);
    try {

      // Build auto keterangan for Santunan Duka
      let autoKeterangan = formOut.keterangan;
      if (isSantunanDuka) {
        const detailDuka = `Santunan Duka ${formOut.bulanMeninggal} ${formOut.tahunMeninggal}`;
        const infoAlmarhum = formOut.yangMeninggal ? ` - Almarhum/Almarhumah: ${formOut.yangMeninggal}` : "";
        const infoPenerima = formOut.namaPenerima ? ` - Penerima: ${formOut.namaPenerima}` : "";
        autoKeterangan = `${detailDuka}${infoAlmarhum}${infoPenerima}${formOut.keterangan ? " - " + formOut.keterangan : ""}`;
      }

      const monthObj = months.find((m) => m.label === formOut.pengeluaranBulan);
      const monthInt = monthObj ? parseInt(monthObj.value, 10) : new Date().getMonth() + 1;

      const payload = {
        tanggalTransaksi: formOut.tanggalTransaksi,
        posPengeluaran: formOut.posPengeluaran,
        jenisPegeluaran: formOut.jenisPengeluaran,
        cabang: formOut.cabang || "Pusat",
        setoranBulan: monthInt,
        setoranTahun: parseInt(formOut.pengeluaranTahun, 10),
        nominal: formOut.nominal,
        keterangan: autoKeterangan,
        // Santunan Duka fields
        ...(isSantunanDuka && {
          yangMeninggal: formOut.yangMeninggal,
          namaPenerima: formOut.namaPenerima,
        }),
      };
      await GlobalApi.postPengeluaranSanduka(payload);
      toast.success("Pengeluaran kas berhasil dicatat!");
      setShowModalOut(false);
      setFormOut({
        tanggalTransaksi: new Date().toISOString().split("T")[0],
        jenisPengeluaran: "Tunai",
        posPengeluaran: "",
        cabang: "",
        pengeluaranBulan: months[new Date().getMonth()].label,
        pengeluaranTahun: new Date().getFullYear(),
        nominal: 0,
        keterangan: "",
        bulanMeninggal: months[new Date().getMonth()].label,
        tahunMeninggal: new Date().getFullYear(),
        yangMeninggal: "",
        namaPenerima: "",
      });
      fetchData();
    } catch (error) {
      console.error("Error post pengeluaran:", error);
      toast.error("Gagal mencatat pengeluaran.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Toaster position="top-center" />

      {/* Page Title */}
      <div className="flex items-center gap-3">
        <BackButton />
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
            Kas Sanduka
          </h1>
          <p className="text-slate-600 text-sm md:text-base font-medium">
            Kelola penerimaan dan pengeluaran kas sanduka
          </p>
        </div>
      </div>

      {/* Period Summary Cards - Integrated & Compact */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 print:hidden">
        {[
          {
            label: `Saldo Awal ${months.find((m) => m.value === monthFilter)?.label}`,
            value: summary.saldoAwal,
            color: "text-slate-800",
            icon: <FaWallet />,
            bg: "bg-slate-50",
          },
          {
            label: "Total Pemasukan",
            value: summary.masuk,
            color: "text-emerald-600",
            icon: <FaArrowUp />,
            bg: "bg-emerald-50/30",
          },
          {
            label: "Total Pengeluaran",
            value: summary.keluar,
            color: "text-rose-600",
            icon: <FaArrowDown />,
            bg: "bg-rose-50/30",
          },
          {
            label: "Saldo Akhir Kas",
            value: summary.saldoAkhir,
            color: "text-indigo-600",
            icon: <FaCheckDouble />,
            bg: "bg-indigo-50/30",
          },
        ].map((item, i) => (
          <div
            key={i}
            className={`p-4 rounded-[24px] border border-slate-200 shadow-sm ${item.bg} transition-all hover:shadow-md`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider">
                {item.label}
              </span>
              <span className={`text-sm ${item.color}`}>
                {item.icon}
              </span>
            </div>
            <p className={`text-lg sm:text-2xl font-bold ${item.color} tracking-tight whitespace-nowrap`}>
              {loading ? "..." : formatCurrency(item.value)}
            </p>
          </div>
        ))}
      </div>

      {/* Advanced Action Bar - Sleek & Compact */}
      <div className="bg-white p-3 rounded-[24px] border border-slate-100 shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="flex items-center bg-slate-50 rounded-xl p-1 border border-slate-100 shadow-inner">
            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="bg-transparent text-xs sm:text-sm font-bold px-3 py-1.5 outline-none text-slate-800 appearance-none cursor-pointer hover:text-emerald-700 transition-all"
            >
              {months.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <div className="w-[1px] h-3 bg-slate-200 mx-1"></div>
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(Number(e.target.value))}
              className="bg-transparent text-xs sm:text-sm font-bold px-3 py-1.5 outline-none text-slate-800 appearance-none cursor-pointer hover:text-emerald-700 transition-all"
            >
              {Array.from(
                { length: new Date().getFullYear() + 2 - 2020 + 1 },
                (_, i) => 2020 + i,
              ).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div className="relative flex-1 lg:flex-none">
            <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm" />
            <input
              type="text"
              placeholder="Cari transaksi..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none text-sm font-semibold text-slate-800 w-full lg:w-56 focus:ring-4 focus:ring-emerald-500/10 focus:bg-white transition-all shadow-inner placeholder:text-slate-500"
            />
          </div>
        </div>
        <div className="flex items-center gap-2 w-full lg:w-auto">
          <button
            onClick={() => setShowModalPos(true)}
            className="flex-1 lg:flex-none flex items-center justify-center space-x-2 px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-xl text-xs sm:text-sm font-bold hover:border-slate-800 hover:text-slate-900 transition-all shadow-sm"
          >
            <FaCog className="text-sm" />{" "}
            <span className="uppercase tracking-widest">Konfigurasi Pos</span>
          </button>
        </div>
      </div>

      {/* Entry Buttons - High Density */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 print:hidden">
        <button
          onClick={() => setShowModalIn(true)}
          className="flex items-center space-x-4 p-4 bg-emerald-600 text-white rounded-[24px] shadow-lg shadow-emerald-100 hover:bg-emerald-700 transition-all active:scale-[0.98] group"
        >
          <div className="w-11 h-11 bg-white/20 rounded-xl flex items-center justify-center text-lg backdrop-blur-md group-hover:rotate-12 transition-all">
            <FaPlus />
          </div>
          <div className="text-left">
            <h4 className="text-base sm:text-lg font-bold uppercase tracking-tight leading-none mb-1.5">
              Pemasukan Kas
            </h4>
            <p className="text-xs sm:text-sm text-white font-medium tracking-wide">
              Catat Penerimaan Dana
            </p>
          </div>
        </button>
        <button
          onClick={() => setShowModalOut(true)}
          className="flex items-center space-x-4 p-4 bg-rose-600 text-white rounded-[24px] shadow-lg shadow-rose-100 hover:bg-rose-700 transition-all active:scale-[0.98] group"
        >
          <div className="w-11 h-11 bg-white/20 rounded-xl flex items-center justify-center text-lg backdrop-blur-md group-hover:-rotate-12 transition-all">
            <FaMinus />
          </div>
          <div className="text-left">
            <h4 className="text-base sm:text-lg font-bold uppercase tracking-tight leading-none mb-1.5">
              Pengeluaran Kas
            </h4>
            <p className="text-xs sm:text-sm text-white font-medium tracking-wide">
              Catat Biaya Operasional
            </p>
          </div>
        </button>
      </div>

      {/* Ledger Table - High Density */}
      <div className="bg-white rounded-[28px] border border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden print:border-none print:shadow-none print:rounded-none print:m-0">
        <div className="p-4 border-b border-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/40 print:pb-2">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-100 no-print">
              <FaFileExport className="text-xs" />
            </div>
            <h3 className="text-base md:text-lg font-bold text-slate-900 uppercase tracking-tight">
              Jurnal Transaksi{" "}
              <span className="text-emerald-700 ml-1">
                {months.find((m) => m.value === monthFilter)?.label}{" "}
                {yearFilter}
              </span>
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              onClick={exportToExcel}
              className="flex items-center space-x-2 px-3 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg text-xs sm:text-sm font-bold hover:border-emerald-600 hover:text-emerald-700 transition-all shadow-sm uppercase tracking-wide"
            >
              <FaFileExcel /> <span>Excel</span>
            </button>
            <button
              onClick={printLedger}
              className="flex items-center space-x-2 px-3 py-2 bg-slate-900 text-white rounded-lg text-xs sm:text-sm font-bold hover:bg-black transition-all shadow-lg shadow-slate-200 uppercase tracking-wide"
            >
              <FaPrint /> <span>Cetak</span>
            </button>
            <div className="hidden sm:block w-[1px] h-4 bg-slate-300 mx-1"></div>
            <span className="text-xs sm:text-sm font-semibold px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-slate-700 uppercase tracking-wide">
              {filteredTransactions.length} Entries
            </span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 text-xs uppercase font-bold text-slate-700 tracking-wider border-b border-slate-200">
                <th className="px-4 py-4 text-center w-24">Tgl Transaksi</th>
                <th className="px-4 py-4">Nomor Bukti / Keterangan</th>
                <th className="px-4 py-4 text-right">Debet</th>
                <th className="px-4 py-4 text-right">Kredit</th>
                <th className="px-4 py-4 text-right">Running Saldo</th>
                <th className="px-4 py-4 text-center print:hidden w-20">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array(10)
                  .fill(0)
                  .map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan="7" className="px-4 py-3">
                        <div className="h-2.5 bg-slate-50 rounded-full w-full"></div>
                      </td>
                    </tr>
                  ))
              ) : filteredTransactions.length > 0 ? (
                filteredTransactions.map((t, i) => (
                  <tr
                    key={t.id || i}
                    className={`hover:bg-slate-50/80 transition-all group ${t.isVirtual ? "bg-amber-50/20" : ""}`}
                  >
                    <td className="px-4 py-3 text-xs sm:text-sm font-semibold text-slate-600 text-center whitespace-nowrap">
                      {t.formattedDate}
                    </td>
                    <td className="px-4 py-3">
                      <div
                        className={`text-sm font-bold ${t.isVirtual ? "text-amber-700" : "text-slate-900"} leading-snug mb-1`}
                      >
                        {t.nomorBukti || "-"}
                      </div>
                      <div className="text-xs sm:text-sm text-slate-600 font-medium leading-snug">
                        {t.keterangan}{" "}
                        {/* {t.cabang  || "-"} */}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-bold text-emerald-700 whitespace-nowrap">
                      {t.debet > 0 ? formatCurrency(t.debet) : "Rp 0"}
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-bold text-rose-700 whitespace-nowrap">
                      {t.kredit > 0 ? formatCurrency(t.kredit) : "Rp 0"}
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-bold text-slate-900 bg-slate-50/60 whitespace-nowrap">
                      {formatCurrency(t.runningBalance)}
                    </td>
                    <td className="px-4 py-3 text-center print:hidden">
                      {!t.isVirtual ? (
                        <div className="flex items-center justify-center space-x-1">
                          <button
                            onClick={() => {
                              console.log("KLIK EDIT:", t.id, t.jenis);
                              handleEditClick(t.id, t.jenis);
                            }}
                            className="w-8 h-8 flex items-center justify-center text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                          >
                            <FaEdit size={13} />
                          </button>
                          <button
                            onClick={() => handleDeleteRow(t.id, t.jenis)}
                            className="w-8 h-8 flex items-center justify-center text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                          >
                            <FaTrash size={13} />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-bold bg-amber-100 text-amber-800 px-2 py-1 rounded uppercase tracking-wide shadow-sm">
                          System
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan="7"
                    className="px-6 py-24 text-center bg-slate-50/10"
                  >
                    <div className="w-16 h-16 bg-white rounded-2xl border border-slate-200 flex items-center justify-center mx-auto mb-4 shadow-xl shadow-slate-200/50">
                      <FaInfoCircle className="text-slate-400 text-3xl" />
                    </div>
                    <p className="text-slate-600 text-sm font-semibold uppercase tracking-wider">
                      Transaksi Tidak Ditemukan
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
            {/* Table Footer - Compact Total */}
            {!loading && filteredTransactions.length > 0 && (
              <tfoot className="bg-slate-900 text-white">
                <tr className="font-bold text-xs sm:text-sm">
                  <td
                    colSpan="3"
                    className="px-4 py-4 uppercase tracking-wider text-slate-100"
                  >
                    Ringkasan Periode
                  </td>
                  <td className="px-4 py-4 text-right text-emerald-300 border-l border-white/10 whitespace-nowrap">
                    {formatCurrency(summary.masuk)}
                  </td>
                  <td className="px-4 py-4 text-right text-rose-300 border-l border-white/10 whitespace-nowrap">
                    {formatCurrency(summary.keluar)}
                  </td>
                  <td className="px-4 py-4 text-right bg-emerald-700 text-white border-l border-white/10 whitespace-nowrap">
                    {formatCurrency(summary.saldoAkhir)}
                  </td>
                  <td className="print:hidden px-4 py-4"></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Modal Input Pemasukan */}
      <AnimatePresence>
        {showModalIn && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowModalIn(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative bg-white w-[95%] sm:w-full max-w-2xl rounded-[32px] sm:rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[95vh] sm:max-h-[90vh]"
            >
              {/* Header */}
              <div className="p-6 sm:p-8 bg-emerald-500 text-white flex justify-between items-center">
                <div className="flex items-center space-x-3 sm:space-x-4">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 bg-white/20 rounded-2xl flex items-center justify-center text-xl sm:text-2xl backdrop-blur-md">
                    <FaPlus />
                  </div>
                  <div>
                    <h3 className="text-lg sm:text-xl font-bold uppercase tracking-tight">
                      Input Pemasukan
                    </h3>
                    <p className="text-white text-xs sm:text-sm font-medium">
                      Catat penerimaan dana kas baru
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowModalIn(false)}
                  className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10 transition-all"
                >
                  <FaTimes />
                </button>
              </div>

              {/* Form Body */}
              <form
                onSubmit={handleSubmitIn}
                className="p-6 sm:p-8 overflow-y-auto space-y-4 sm:space-y-6"
              >
                {/* Quick Action: Sesuai Target */}
                <div className="p-5 bg-blue-50 border border-blue-100 rounded-[32px] flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 bg-blue-500 text-white rounded-2xl flex items-center justify-center text-xl shadow-lg shadow-blue-200">
                      <FaCheckDouble />
                    </div>
                    <div>
                      <h4 className="text-sm sm:text-base font-bold text-blue-900 uppercase tracking-tight">
                        Generate Sesuai Target
                      </h4>
                      <p className="text-xs sm:text-sm text-blue-800 font-medium">
                        Otomatis buat setoran semua cabang
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleSesuaiTarget}
                    className="px-6 py-2.5 bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-bold hover:bg-blue-800 transition-all shadow-md shadow-blue-100 uppercase tracking-wide"
                  >
                    Eksekusi
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                  <div>
                    <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                      Tanggal Transaksi
                    </label>
                    <div className="relative">
                      <FaCalendarAlt className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-500" />
                      <input
                        type="date"
                        required
                        value={formIn.tanggalTransaksi}
                        onChange={(e) =>
                          setFormIn({
                            ...formIn,
                            tanggalTransaksi: e.target.value,
                          })
                        }
                        className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none font-semibold text-sm sm:text-base text-slate-800 transition-all"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                      Jenis Penerimaan
                    </label>
                    <div className="relative">
                      <FaMoneyBillWave className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-500" />
                      <select
                        required
                        value={formIn.jenisPenerimaan}
                        onChange={(e) =>
                          setFormIn({
                            ...formIn,
                            jenisPenerimaan: e.target.value,
                          })
                        }
                        className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none font-semibold text-sm sm:text-base text-slate-800 appearance-none transition-all"
                      >
                        <option value="Transfer">Transfer</option>
                        <option value="Tunai">Tunai</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                  <div>
                    <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                      Pos Penerimaan
                    </label>
                    <div className="relative">
                      <FaTag className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-500" />
                      <select
                        required
                        value={formIn.posPenerimaan}
                        onChange={(e) =>
                          setFormIn({
                            ...formIn,
                            posPenerimaan: e.target.value,
                          })
                        }
                        className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none font-semibold text-sm sm:text-base text-slate-800 appearance-none transition-all"
                      >
                        <option value="">Pilih Pos</option>
                        {posPenerimaanList.map((p) => (
                          <option key={p.id} value={p.namaPosPenerimaan}>
                            {p.namaPosPenerimaan}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                      Cabang
                    </label>
                    <div className="relative">
                      <FaBuilding className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-500" />
                      <select
                        required
                        value={formIn.cabang}
                        onChange={(e) =>
                          setFormIn({ ...formIn, cabang: e.target.value })
                        }
                        className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none font-semibold text-sm sm:text-base text-slate-800 appearance-none transition-all"
                      >
                        <option value="">Pilih Cabang</option>
                        {cabangList.map((c) => (
                          <option key={c.id} value={c.kecamatan}>
                            {c.kecamatan}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                  <div>
                    <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                      Setoran Untuk Bulan
                    </label>
                    <select
                      required
                      value={formIn.setoranBulan}
                      onChange={(e) =>
                        setFormIn({ ...formIn, setoranBulan: e.target.value })
                      }
                      className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none font-semibold text-sm sm:text-base text-slate-800 transition-all"
                    >
                      {months.map((m) => (
                        <option key={m.value} value={m.label}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                      Setoran Untuk Tahun
                    </label>
                    <select
                      required
                      value={formIn.setoranTahun}
                      onChange={(e) =>
                        setFormIn({
                          ...formIn,
                          setoranTahun: Number(e.target.value),
                        })
                      }
                      className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none font-semibold text-sm sm:text-base text-slate-800 transition-all"
                    >
                      {Array.from(
                        { length: new Date().getFullYear() + 2 - 2020 + 1 },
                        (_, i) => 2020 + i,
                      ).map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                    Nominal (Rp)
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-sm sm:text-base text-slate-600">
                      Rp
                    </span>
                    <input
                      type="number"
                      required
                      min="0"
                      value={formIn.nominal}
                      onChange={(e) =>
                        setFormIn({
                          ...formIn,
                          nominal: Number(e.target.value),
                        })
                      }
                      className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none font-bold text-xl text-emerald-600 transition-all"
                    />
                  </div>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 font-medium">
                    Terbilang:{" "}
                    <span className="text-slate-800 font-semibold uppercase">
                      {terbilang(formIn.nominal)}{" "}
                      {formIn.nominal > 0 ? "Rupiah" : ""}
                    </span>
                  </p>
                </div>

                <div>
                  <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                    Keterangan
                  </label>
                  <div className="relative">
                    <FaAlignLeft className="absolute left-4 top-4 text-slate-600" />
                    <textarea
                      value={formIn.keterangan}
                      onChange={(e) =>
                        setFormIn({ ...formIn, keterangan: e.target.value })
                      }
                      placeholder="Keterangan tambahan (mis: Iuran Sanduka anggota Mei 2024)"
                      className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none font-medium text-sm sm:text-base text-slate-800 placeholder:text-slate-500 h-24 resize-none transition-all"
                    />
                  </div>
                </div>

                <div className="flex gap-4 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowModalIn(false)}
                    className="flex-1 py-4 bg-slate-100 text-slate-700 rounded-2xl font-bold uppercase tracking-wider text-sm hover:bg-slate-200 transition-all flex items-center justify-center space-x-2"
                  >
                    <FaUndo /> <span>Batal</span>
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-[2] py-4 bg-emerald-600 text-white rounded-2xl font-bold uppercase tracking-wider text-sm hover:bg-emerald-700 shadow-xl shadow-emerald-200 transition-all flex items-center justify-center space-x-2 disabled:bg-slate-400"
                  >
                    {submitting ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <FaSave /> <span>Simpan Pemasukan</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Input Pengeluaran */}
      <AnimatePresence>
        {showModalOut && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowModalOut(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative bg-white w-[95%] sm:w-full max-w-2xl rounded-[32px] sm:rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[95vh] sm:max-h-[90vh]"
            >
              {/* Header */}
              <div className="p-6 sm:p-8 bg-rose-500 text-white flex justify-between items-center">
                <div className="flex items-center space-x-3 sm:space-x-4">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 bg-white/20 rounded-2xl flex items-center justify-center text-xl sm:text-2xl backdrop-blur-md">
                    <FaMinus />
                  </div>
                  <div>
                    <h3 className="text-lg sm:text-xl font-bold uppercase tracking-tight">
                      Input Pengeluaran
                    </h3>
                    <p className="text-white text-xs sm:text-sm font-medium">
                      Catat biaya & pengeluaran kas baru
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowModalOut(false)}
                  className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10 transition-all"
                >
                  <FaTimes />
                </button>
              </div>

              {/* Form Body */}
              <form
                onSubmit={handleSubmitOut}
                className="p-6 sm:p-8 overflow-y-auto space-y-4 sm:space-y-6"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                  <div>
                    <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                      Tanggal Transaksi
                    </label>
                    <div className="relative">
                      <FaCalendarAlt className="absolute left-4 top-1/2 -translate-y-1/2 text-rose-500" />
                      <input
                        type="date"
                        required
                        value={formOut.tanggalTransaksi}
                        onChange={(e) =>
                          setFormOut({
                            ...formOut,
                            tanggalTransaksi: e.target.value,
                          })
                        }
                        className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none font-semibold text-sm sm:text-base text-slate-800 transition-all"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                      Jenis Pengeluaran
                    </label>
                    <div className="relative">
                      <FaMoneyBillWave className="absolute left-4 top-1/2 -translate-y-1/2 text-rose-500" />
                      <select
                        required
                        value={formOut.jenisPengeluaran}
                        onChange={(e) =>
                          setFormOut({
                            ...formOut,
                            jenisPengeluaran: e.target.value,
                          })
                        }
                        className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none font-semibold text-sm sm:text-base text-slate-800 appearance-none transition-all"
                      >
                        <option value="Tunai">Tunai</option>
                        <option value="Transfer">Transfer</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                  <div>
                    <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                      Pos Pengeluaran
                    </label>
                    <div className="relative">
                      <FaTag className="absolute left-4 top-1/2 -translate-y-1/2 text-rose-500" />
                      <select
                        required
                        value={formOut.posPengeluaran}
                        onChange={(e) =>
                          setFormOut({
                            ...formOut,
                            posPengeluaran: e.target.value,
                          })
                        }
                        className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none font-semibold text-sm sm:text-base text-slate-800 appearance-none transition-all"
                      >
                        <option value="">Pilih Pos</option>
                        {posPengeluaranList.map((p) => (
                          <option key={p.id} value={p.namaPosPengeluaran}>
                            {p.namaPosPengeluaran}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {!isSantunanDukaSelected && (
                    <div>
                      <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                        Cabang
                      </label>
                      <div className="relative">
                        <FaBuilding className="absolute left-4 top-1/2 -translate-y-1/2 text-rose-500" />
                        <select
                          required={!isSantunanDukaSelected}
                          value={formOut.cabang}
                          onChange={(e) =>
                            setFormOut({ ...formOut, cabang: e.target.value })
                          }
                          className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none font-semibold text-sm sm:text-base text-slate-800 appearance-none transition-all"
                        >
                          <option value="">Pilih Cabang</option>
                          {cabangList.map((c) => (
                            <option key={c.id} value={c.kecamatan}>
                              {c.kecamatan}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                  <div>
                    <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                      Pengeluaran Untuk Bulan
                    </label>
                    <select
                      required
                      value={formOut.pengeluaranBulan}
                      onChange={(e) =>
                        setFormOut({
                          ...formOut,
                          pengeluaranBulan: e.target.value,
                        })
                      }
                      className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none font-semibold text-sm sm:text-base text-slate-800 transition-all"
                    >
                      {months.map((m) => (
                        <option key={m.value} value={m.label}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                      Pengeluaran Untuk Tahun
                    </label>
                    <select
                      required
                      value={formOut.pengeluaranTahun}
                      onChange={(e) =>
                        setFormOut({
                          ...formOut,
                          pengeluaranTahun: Number(e.target.value),
                        })
                      }
                      className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none font-semibold text-sm sm:text-base text-slate-800 transition-all"
                    >
                      {Array.from(
                        { length: new Date().getFullYear() + 2 - 2020 + 1 },
                        (_, i) => 2020 + i,
                      ).map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                    Nominal (Rp)
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-sm sm:text-base text-slate-600">
                      Rp
                    </span>
                    <input
                      type="number"
                      required
                      min="0"
                      value={formOut.nominal}
                      onChange={(e) =>
                        setFormOut({
                          ...formOut,
                          nominal: Number(e.target.value),
                        })
                      }
                      className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none font-bold text-xl text-rose-600 transition-all"
                    />
                  </div>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 font-medium">
                    Terbilang:{" "}
                    <span className="text-slate-800 font-semibold uppercase">
                      {terbilang(formOut.nominal)}{" "}
                      {formOut.nominal > 0 ? "Rupiah" : ""}
                    </span>
                  </p>
                </div>

                {isSantunanDukaSelected && (
                  <div className="p-5 bg-rose-50 border border-rose-100 rounded-[28px] space-y-4">
                    <div className="flex items-center space-x-2">
                      <FaInfoCircle className="text-rose-500 text-sm" />
                      <h4 className="text-sm font-bold text-rose-800 uppercase tracking-wider">
                        Data Santunan Duka
                      </h4>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                          Bulan Meninggal
                        </label>
                        <select
                          required
                          value={formOut.bulanMeninggal}
                          onChange={(e) =>
                            setFormOut({
                              ...formOut,
                              bulanMeninggal: e.target.value,
                              yangMeninggal: "",
                            })
                          }
                          className="w-full px-4 py-3.5 bg-white border border-rose-100 rounded-2xl focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none font-semibold text-sm sm:text-base text-slate-800 transition-all"
                        >
                          {months.map((m) => (
                            <option key={m.value} value={m.label}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                          Tahun Meninggal
                        </label>
                        <select
                          required
                          value={formOut.tahunMeninggal}
                          onChange={(e) =>
                            setFormOut({
                              ...formOut,
                              tahunMeninggal: Number(e.target.value),
                              yangMeninggal: "",
                            })
                          }
                          className="w-full px-4 py-3.5 bg-white border border-rose-100 rounded-2xl focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none font-semibold text-sm sm:text-base text-slate-800 transition-all"
                        >
                          {Array.from(
                            { length: new Date().getFullYear() + 2 - 2020 + 1 },
                            (_, i) => 2020 + i,
                          ).map((y) => (
                            <option key={y} value={y}>
                              {y}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                        Yang Meninggal
                      </label>
                      <div className="relative" ref={dropdownRef}>
                        <div className="relative">
                          <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-rose-400 text-sm" />
                          <input
                            type="text"
                            required
                            value={formOut.yangMeninggal}
                            onChange={handleSearchYangMeninggal}
                            onFocus={() => {
                              if (filteredNames.length > 0)
                                setIsDropdownVisible(true);
                            }}
                            placeholder={
                              loadingNames
                                ? "Memuat data..."
                                : "Cari nama yang meninggal..."
                            }
                            disabled={loadingNames}
                            className="w-full pl-12 pr-4 py-3.5 bg-white border border-rose-100 rounded-2xl focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none font-semibold text-sm sm:text-base text-slate-800 transition-all disabled:opacity-50"
                          />
                        </div>
                        {filteredNames.length > 0 && isDropdownVisible && (
                          <ul className="absolute z-20 w-full bg-white border border-slate-200 rounded-2xl shadow-xl mt-1 max-h-48 overflow-y-auto">
                            {filteredNames.map((n) => (
                              <li
                                key={n.id || n.namaLengkap}
                                className="px-4 py-3 hover:bg-rose-50 cursor-pointer text-sm text-slate-700 font-medium border-b border-slate-50 last:border-0"
                                onClick={() => handleSelectYangMeninggal(n)}
                              >
                                {n.namaLengkap}
                              </li>
                            ))}
                          </ul>
                        )}
                        {!loadingNames && allNames.length === 0 && (
                          <p className="mt-2 text-xs sm:text-sm text-slate-600 font-medium px-1">
                            Tidak ada data.{" "}
                            <button
                              type="button"
                              onClick={() => setShowManualInput(true)}
                              className="text-rose-700 font-bold underline"
                            >
                              Input manual
                            </button>
                          </p>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                        Nama Penerima
                      </label>
                      <input
                        type="text"
                        required
                        value={formOut.namaPenerima}
                        onChange={(e) =>
                          setFormOut({
                            ...formOut,
                            namaPenerima: e.target.value,
                          })
                        }
                        placeholder="Nama penerima santunan"
                        className="w-full px-4 py-3.5 bg-white border border-rose-100 rounded-2xl focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none font-semibold text-sm sm:text-base text-slate-800 transition-all"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2 block px-1">
                    Keterangan
                  </label>
                  <div className="relative">
                    <FaAlignLeft className="absolute left-4 top-4 text-slate-600" />
                    <textarea
                      value={formOut.keterangan}
                      onChange={(e) =>
                        setFormOut({ ...formOut, keterangan: e.target.value })
                      }
                      placeholder="Keterangan tambahan (mis: Santunan duka Bpk. Fulan)"
                      className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none font-medium text-sm sm:text-base text-slate-800 placeholder:text-slate-500 h-24 resize-none transition-all"
                    />
                  </div>
                </div>

                <div className="flex gap-4 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowModalOut(false)}

                    className="flex-1 py-4 bg-slate-100 text-slate-700 rounded-2xl font-bold uppercase tracking-wider text-sm hover:bg-slate-200 transition-all flex items-center justify-center space-x-2"
                  >
                    <FaUndo /> <span>Batal</span>
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-[2] py-4 bg-rose-600 text-white rounded-2xl font-bold uppercase tracking-wider text-sm hover:bg-rose-700 shadow-xl shadow-rose-200 transition-all flex items-center justify-center space-x-2 disabled:bg-slate-400"
                  >
                    {submitting ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <FaSave /> <span>Simpan Pengeluaran</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Kelola Pos */}
      <AnimatePresence>
        {showModalPos && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowModalPos(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative bg-white w-[95%] sm:w-full max-w-lg rounded-[32px] sm:rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[95vh] sm:max-h-[90vh]"
            >
              {/* Header */}
              <div className="p-6 sm:p-10 bg-slate-800 text-white relative">
                <h2 className="text-2xl sm:text-4xl font-bold mb-1 sm:mb-2 tracking-tighter uppercase">
                  Kelola Pos Sanduka
                </h2>
                <p className="text-xs sm:text-sm text-slate-200 font-semibold uppercase tracking-wider">
                  Konfigurasi Kategori Transaksi
                </p>
                <button
                  onClick={() => setShowModalPos(false)}
                  className="absolute top-4 sm:top-8 right-4 sm:right-8 p-2 hover:bg-white/10 rounded-full transition-all"
                >
                  <FaTimes />
                </button>
              </div>

              {/* Tabs */}
              <div className="px-4 sm:px-8 bg-slate-800 pb-6 sm:pb-10">
                <div className="p-1 sm:p-2 bg-slate-900/50 rounded-[24px] sm:rounded-[28px] flex items-center border border-white/10">
                  <button
                    onClick={() => setPosTab("penerimaan")}
                    className={`flex-1 flex items-center justify-center space-x-1 sm:space-x-2 py-2.5 sm:py-3 rounded-[20px] sm:rounded-[22px] text-xs sm:text-sm font-bold transition-all ${posTab === "penerimaan" ? "bg-emerald-600 text-white shadow-lg shadow-emerald-500/20" : "text-slate-200 hover:text-white"}`}
                  >
                    <FaArrowUp /> <span>POS PENERIMAAN</span>
                  </button>
                  <button
                    onClick={() => setPosTab("pengeluaran")}
                    className={`flex-1 flex items-center justify-center space-x-1 sm:space-x-2 py-2.5 sm:py-3 rounded-[20px] sm:rounded-[22px] text-xs sm:text-sm font-bold transition-all ${posTab === "pengeluaran" ? "bg-slate-600 text-white shadow-lg" : "text-slate-200 hover:text-white"}`}
                  >
                    <FaArrowDown /> <span>POS PENGELUARAN</span>
                  </button>
                </div>
              </div>

              {/* Form Section */}
              <div className="p-8 border-b border-slate-100 bg-slate-50/50">
                <label className="text-xs sm:text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2.5 block px-1">
                  Nama Pos{" "}
                  {posTab === "penerimaan" ? "Penerimaan" : "Pengeluaran"} Baru
                </label>
                <div className="flex gap-3">
                  <div className="relative flex-1">
                    <FaTag
                      className={`absolute left-4 top-1/2 -translate-y-1/2 ${posTab === "penerimaan" ? "text-emerald-500" : "text-rose-500"}`}
                    />
                    <input
                      type="text"
                      value={newPosName}
                      onChange={(e) => setNewPosName(e.target.value)}
                      placeholder={`Contoh: ${posTab === "penerimaan" ? "Donasi Penerimaan" : "Biaya Perbaikan"}`}
                      className="w-full pl-12 pr-4 py-4 bg-white border border-slate-200 rounded-2xl outline-none font-semibold text-sm sm:text-base text-slate-800 focus:ring-4 focus:ring-slate-500/5 focus:border-slate-400 transition-all placeholder:text-slate-500"
                    />
                  </div>
                  <button
                    onClick={handleAddPos}
                    disabled={submitting || !newPosName}
                    className={`px-8 rounded-2xl font-bold text-sm text-white transition-all shadow-lg disabled:opacity-50 disabled:shadow-none ${posTab === "penerimaan" ? "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200" : "bg-rose-600 hover:bg-rose-700 shadow-rose-200"}`}
                  >
                    {submitting ? "..." : "TAMBAH"}
                  </button>
                </div>
              </div>

              {/* List Section */}
              <div className="p-8 overflow-y-auto flex-1 space-y-3 bg-white">
                <h4 className="text-xs sm:text-sm font-bold text-slate-700 uppercase tracking-wider mb-4 flex items-center justify-between">
                  <span>
                    Daftar Pos{" "}
                    {posTab === "penerimaan" ? "Penerimaan" : "Pengeluaran"}{" "}
                    Saat Ini
                  </span>
                  <span className="bg-slate-100 text-slate-700 px-2 py-1 rounded-md">
                    {
                      (posTab === "penerimaan"
                        ? posPenerimaanList
                        : posPengeluaranList
                      ).length
                    }{" "}
                    Total
                  </span>
                </h4>
                <div className="grid grid-cols-1 gap-2">
                  {(posTab === "penerimaan"
                    ? posPenerimaanList
                    : posPengeluaranList
                  ).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-2xl group hover:border-slate-300 hover:bg-white transition-all"
                    >
                      <div className="flex items-center space-x-3">
                        <div
                          className={`w-2.5 h-2.5 rounded-full ${posTab === "penerimaan" ? "bg-emerald-500" : "bg-rose-500"}`}
                        />
                        <span className="font-semibold text-sm sm:text-base text-slate-800">
                          {item.namaPosPenerimaan || item.namaPosPengeluaran}
                        </span>
                      </div>
                      {!item.isSystem && (
                        <button
                          onClick={() => handleDeletePos(item.id, posTab)}
                          className="w-8 h-8 flex items-center justify-center text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                        >
                          <FaTrash size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                  {(posTab === "penerimaan"
                    ? posPenerimaanList
                    : posPengeluaranList
                  ).length === 0 && (
                      <div className="py-12 text-center">
                        <FaInfoCircle className="mx-auto text-slate-400 text-3xl mb-2" />
                        <p className="text-sm font-semibold text-slate-600">
                          Belum ada data pos
                        </p>
                      </div>
                    )}
                </div>
              </div>

              {/* Footer */}
              <div className="p-6 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <div className="flex items-center space-x-2 text-rose-700">
                  <FaInfoCircle size={14} />
                  <p className="text-xs sm:text-sm font-semibold tracking-tight uppercase">
                    Pos bawaan sistem tidak dapat dihapus.
                  </p>
                </div>
                <button
                  onClick={() => setShowModalPos(false)}
                  className="px-6 py-3 bg-slate-200 text-slate-700 rounded-2xl text-xs sm:text-sm font-bold hover:bg-slate-300 transition-all uppercase tracking-wider"
                >
                  Tutup
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Custom Confirmation Modal */}
      <AnimatePresence>
        {confirmModal.isOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() =>
                !confirmModal.isLoading &&
                setConfirmModal((prev) => ({ ...prev, isOpen: false }))
              }
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-sm rounded-[32px] shadow-2xl overflow-hidden p-8 text-center"
            >
              <div
                className={`w-20 h-20 mx-auto rounded-3xl flex items-center justify-center text-3xl mb-6 shadow-xl ${confirmModal.type === "danger" ? "bg-rose-500 text-white shadow-rose-200" : "bg-blue-500 text-white shadow-blue-200"}`}
              >
                {confirmModal.type === "danger" ? (
                  <FaTrash />
                ) : (
                  <FaCheckDouble />
                )}
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2 uppercase tracking-tight">
                {confirmModal.title}
              </h3>
              <p className="text-sm sm:text-base text-slate-600 font-medium leading-relaxed mb-8">
                {confirmModal.message}
              </p>

              <div className="flex flex-col gap-3">
                <button
                  onClick={confirmModal.onConfirm}
                  disabled={confirmModal.isLoading}
                  className={`w-full py-4 rounded-2xl font-bold uppercase tracking-wider text-sm transition-all flex items-center justify-center space-x-2 ${confirmModal.type === "danger" ? "bg-rose-600 text-white hover:bg-rose-700 shadow-lg shadow-rose-200" : "bg-blue-700 text-white hover:bg-blue-800 shadow-lg shadow-blue-200"}`}
                >
                  {confirmModal.isLoading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <span>Konfirmasi</span>
                  )}
                </button>
                <button
                  onClick={() =>
                    setConfirmModal((prev) => ({ ...prev, isOpen: false }))
                  }
                  disabled={confirmModal.isLoading}
                  className="w-full py-4 bg-slate-100 text-slate-700 rounded-2xl font-bold uppercase tracking-wider text-sm hover:bg-slate-200 transition-all"
                >
                  Batal
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Form Edit */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl p-6 animate-fadeIn">
            {/* HEADER */}
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-slate-900">
                Edit Transaksi
              </h2>
              <button
                onClick={() => setShowEditModal(false)}
                className="text-lg text-slate-600 hover:text-rose-600"
              >
                ✕
              </button>
            </div>

            {/* TABS */}
            <div className="flex mb-6 border-b border-slate-200">
              <button
                className={`px-4 py-2 text-sm sm:text-base font-bold ${editJenis === "PEMASUKAN"
                  ? "border-b-2 border-emerald-600 text-emerald-700"
                  : "text-slate-500"
                  }`}
              >
                Pemasukan
              </button>
              <button
                className={`px-4 py-2 text-sm sm:text-base font-bold ${editJenis === "PENGELUARAN"
                  ? "border-b-2 border-rose-600 text-rose-700"
                  : "text-slate-500"
                  }`}
              >
                Pengeluaran
              </button>
            </div>

            {/* FORM */}
            <div className="grid grid-cols-2 gap-4 text-sm sm:text-base">
              <input
                type="date"
                value={editForm.tanggalTransaksi || ""}
                onChange={(e) =>
                  setEditForm({ ...editForm, tanggalTransaksi: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-3 py-2 text-slate-800 placeholder:text-slate-500"
              />

              <input
                type="text"
                placeholder="Nomor Bukti"
                value={editForm.nomorBukti || ""}
                onChange={(e) =>
                  setEditForm({ ...editForm, nomorBukti: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-3 py-2 text-slate-800 placeholder:text-slate-500"
              />

              <input
                type="text"
                placeholder="Pos"
                value={editForm.pos || ""}
                onChange={(e) =>
                  setEditForm({ ...editForm, pos: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-3 py-2 text-slate-800 placeholder:text-slate-500"
              />

              <input
                type="number"
                placeholder="Nominal"
                value={editForm.nominal || ""}
                onChange={(e) =>
                  setEditForm({ ...editForm, nominal: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-3 py-2 text-slate-800 placeholder:text-slate-500"
              />

              <input
                type="text"
                placeholder="Cabang"
                value={editForm.cabang || ""}
                onChange={(e) =>
                  setEditForm({ ...editForm, cabang: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-3 py-2 text-slate-800 placeholder:text-slate-500"
              />

              <input
                type="text"
                placeholder="Keterangan"
                value={editForm.keterangan || ""}
                onChange={(e) =>
                  setEditForm({ ...editForm, keterangan: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-3 py-2 text-slate-800 placeholder:text-slate-500 col-span-2"
              />

              {/* KHUSUS PENGELUARAN */}
              {editJenis === "PENGELUARAN" && (
                <>
                  <input
                    type="text"
                    placeholder="Yang Meninggal"
                    value={editForm.yangMeninggal || ""}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        yangMeninggal: e.target.value,
                      })
                    }
                    className="border border-slate-300 rounded-lg px-3 py-2 text-slate-800 placeholder:text-slate-500"
                  />

                  <input
                    type="text"
                    placeholder="Nama Penerima"
                    value={editForm.namaPenerima || ""}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        namaPenerima: e.target.value,
                      })
                    }
                    className="border border-slate-300 rounded-lg px-3 py-2 text-slate-800 placeholder:text-slate-500"
                  />
                </>
              )}
            </div>

            {/* ACTION */}
            <div className="flex justify-end gap-2 mt-6">
              <button
                onClick={() => setShowEditModal(false)}
                className="px-4 py-2 text-sm sm:text-base font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Batal
              </button>

              <button
                onClick={handleSaveEdit}
                className="px-4 py-2 text-sm sm:text-base font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default KasSanduka;
