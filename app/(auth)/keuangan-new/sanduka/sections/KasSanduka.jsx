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
import { useMute } from "@/app/MuteContext";
import * as XLSX from "xlsx";
import toast, { Toaster } from "react-hot-toast";

// Suara notifikasi berhasil (tanpa file eksternal), mengikuti pola modul lain.
const playSuccessSound = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      ctx.resume();
    }
    const now = ctx.currentTime;
    const notes = [
      { f: 784.0, t: 0 },
      { f: 987.77, t: 0.12 },
      { f: 1318.51, t: 0.24 },
    ];
    notes.forEach(({ f, t }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.0001, now + t);
      gain.gain.exponentialRampToValueAtTime(0.25, now + t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t);
      osc.stop(now + t + 0.32);
    });
    setTimeout(() => {
      try {
        ctx.close();
      } catch (e) {}
    }, 900);
  } catch (error) {
    console.warn("Gagal memutar suara notifikasi:", error);
  }
};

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

const formatLedgerText = (value) =>
  String(value || "-")
    .replace(/\bpgri\b/gi, "PGRI")
    .replace(/\biuran\b/gi, "Sumbangan");

const getLedgerDescription = (value) => {
  const text = String(value || "").trim();
  const match = text.match(
    /^Pemasukan dari Sumbangan PGRI Cabang\s+(.+?)\s+\(Sinkron Tagihan Cabang #(\d+)\)(?:\s+-\s+([\s\S]+))?$/i,
  );
  if (!match) return { title: formatLedgerText(text), source: "", note: "" };
  return {
    title: `Pemasukan dari Sumbangan PGRI Cabang ${match[1].trim().toUpperCase()}`,
    source: `Tagihan Cabang #${match[2]}`,
    note: match[3] ? formatLedgerText(match[3]) : "",
  };
};

const getTransactionSelectionKey = (transaction) =>
  `${String(transaction?.jenis || "").toUpperCase()}-${transaction?.id}`;

const KasSanduka = () => {
  const muteContext = useMute();
  const isMuted = Boolean(muteContext?.isMuted);

  const notifySaved = (message) => {
    toast.success(message);
    if (!isMuted) playSuccessSound();
  };

  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState([]);
  const [monthFilter, setMonthFilter] = useState(
    String(new Date().getMonth() + 1).padStart(2, "0"),
  );
  const [yearFilter, setYearFilter] = useState(new Date().getFullYear());
  const [searchQuery, setSearchQuery] = useState("");
  const [jumlahAnggotaByCabang, setJumlahAnggotaByCabang] = useState({});
  const branchCountCacheRef = useRef({});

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
  const [selectedTransactionKeys, setSelectedTransactionKeys] = useState(new Set());
  const [deletingSelected, setDeletingSelected] = useState(false);
  const [operationalCalc, setOperationalCalc] = useState({
    loading: false,
    income: 0,
    nominal: 0,
    error: "",
  });
  const operationalRequestSeq = useRef(0);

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
  const [savingEdit, setSavingEdit] = useState(false);
  const [editJenis, setEditJenis] = useState("");
  const [editForm, setEditForm] = useState({});

  const isSantunanDukaSelected =
    formOut.posPengeluaran === "Santunan Duka Anggota";
  const isOperationalSelected = String(formOut.posPengeluaran || "")
    .toLowerCase()
    .includes("pengeluaran operasional sanduka");

  // Guard agar respons lama tidak menimpa periode yang baru dipilih
  const requestSeq = useRef(0);

  useEffect(() => {
    fetchAuxData();
  }, []);

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthFilter, yearFilter]);

  // Ambil jumlah anggota per cabang untuk ditampilkan pada keterangan transaksi.
  useEffect(() => {
    const branches = Array.from(
      new Set(
        transactions
          .filter((t) => String(t.jenis || "").toUpperCase() === "PEMASUKAN")
          .map(
            (t) =>
              extractCabangFromKeterangan(t.keterangan) ||
              String(t.cabang || "").trim().toUpperCase(),
          )
          .filter(Boolean),
      ),
    ).filter((branch) => !(branch in branchCountCacheRef.current));

    if (!branches.length) return;

    let cancelled = false;
    Promise.all(
      branches.map(async (branch) => {
        try {
          const response = await GlobalApi.getTotalAnggotaByCabang(branch);
          const row = Array.isArray(response) ? response[0] : response;
          const total = Number(row?.totalAnggota);
          return [branch, Number.isFinite(total) ? total : null];
        } catch (error) {
          console.warn(
            `Gagal mengambil jumlah anggota cabang ${branch}:`,
            error,
          );
          return [branch, null];
        }
      }),
    ).then((results) => {
      if (cancelled) return;
      const next = { ...branchCountCacheRef.current };
      results.forEach(([branch, total]) => {
        next[branch] = total;
      });
      branchCountCacheRef.current = next;
      setJumlahAnggotaByCabang(next);
    });

    return () => {
      cancelled = true;
    };
  }, [transactions]);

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

  // Pos operasional dihitung otomatis 15% dari seluruh pemasukan pada periode terpilih.
  useEffect(() => {
    const requestId = ++operationalRequestSeq.current;
    if (!isOperationalSelected) {
      setOperationalCalc({ loading: false, income: 0, nominal: 0, error: "" });
      return;
    }

    const monthObj = months.find((m) => m.label === formOut.pengeluaranBulan);
    if (!monthObj || !formOut.pengeluaranTahun) return;

    setOperationalCalc((prev) => ({ ...prev, loading: true, error: "" }));
    GlobalApi.getSaldoKasSanduka(
      Number(monthObj.value),
      Number(formOut.pengeluaranTahun),
    )
      .then((saldo) => {
        if (requestId !== operationalRequestSeq.current) return;
        const income = Math.max(0, Number(saldo?.totalPemasukan) || 0);
        const nominal = Math.round(income * 0.15);
        setOperationalCalc({ loading: false, income, nominal, error: "" });
        setFormOut((prev) => ({
          ...prev,
          cabang: "Pusat",
          nominal,
        }));
      })
      .catch((error) => {
        if (requestId !== operationalRequestSeq.current) return;
        console.error("Gagal menghitung operasional Sanduka:", error);
        setOperationalCalc({
          loading: false,
          income: 0,
          nominal: 0,
          error: "Pemasukan periode ini gagal dimuat. Coba pilih ulang pos/periode.",
        });
        setFormOut((prev) => ({ ...prev, nominal: 0, cabang: "Pusat" }));
      });
  }, [isOperationalSelected, formOut.pengeluaranBulan, formOut.pengeluaranTahun]);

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
    const requestId = ++requestSeq.current;
    setLoading(true);
    try {
      const targetBulan = Number(monthFilter);
      const targetTahun = Number(yearFilter);

      // Ambil jurnal bulan terpilih + ringkasan saldo secara paralel.
      // Ringkasan saldo tidak boleh menggagalkan tampilan buku kas:
      // bila gagal, saldo dihitung dari jurnal bulan tersebut.
      const [currentMonthData, saldo] = await Promise.all([
        GlobalApi.getTableKasSanduka(targetBulan, targetTahun),
        GlobalApi.getSaldoKasSanduka(targetBulan, targetTahun).catch(
          (saldoError) => {
            console.error("Gagal memuat ringkasan saldo sanduka:", saldoError);
            return null;
          },
        ),
      ]);

      if (requestId !== requestSeq.current) return;

      const rawTransactions = Array.isArray(currentMonthData)
        ? currentMonthData
        : currentMonthData?.data || [];

      const isSaldoAwalRow = (item) =>
        String(item?.nomorBukti || "")
          .toUpperCase()
          .includes("SALDO AWAL") ||
        String(item?.jenis || "").toUpperCase() === "SALDO_AWAL";
      const isPemasukanRow = (item) =>
        String(item?.jenis || "").toUpperCase() === "PEMASUKAN";
      const isPengeluaranRow = (item) =>
        String(item?.jenis || "").toUpperCase() === "PENGELUARAN";

      const saldoTersedia =
        saldo &&
        ["saldoAwal", "totalPemasukan", "totalPengeluaran", "saldoAkhir"].every(
          (key) => Number.isFinite(Number(saldo[key])),
        );

      const dbSaldoAwalRow = rawTransactions.find(isSaldoAwalRow);
      const hitungMasuk = rawTransactions
        .filter((item) => isPemasukanRow(item) && !isSaldoAwalRow(item))
        .reduce((total, item) => total + (Number(item.debet) || 0), 0);
      const hitungKeluar = rawTransactions
        .filter(isPengeluaranRow)
        .reduce((total, item) => total + (Number(item.kredit) || 0), 0);
      const saldoAwal = saldoTersedia
        ? Number(saldo.saldoAwal)
        : dbSaldoAwalRow
          ? Number(dbSaldoAwalRow.debet) || 0
          : 0;
      const totalMasuk = saldoTersedia
        ? Number(saldo.totalPemasukan)
        : hitungMasuk;
      const totalKeluar = saldoTersedia
        ? Number(saldo.totalPengeluaran)
        : hitungKeluar;
      const saldoAkhir = saldoTersedia
        ? Number(saldo.saldoAkhir)
        : saldoAwal + totalMasuk - totalKeluar;

      const hasSaldoAwal = Boolean(dbSaldoAwalRow);

      // Bulan selain Maret 2021 belum punya baris saldo awal di database,
      // jadi tampilkan baris virtual agar running saldo dimulai dari saldo awal.
      let processed = [...rawTransactions];
      if (!hasSaldoAwal) {
        processed = [
          {
            id: "virtual-saldo-awal",
            tanggalTransaksi: [targetTahun, targetBulan, 1],
            nomorBukti: "SALDO AWAL SANDUKA",
            keterangan: `Saldo Awal Sanduka Periode ${months[targetBulan - 1]?.label} ${targetTahun}`,
            debet: saldoAwal,
            kredit: 0,
            isVirtual: true,
            jenis: "SALDO_AWAL",
          },
          ...rawTransactions,
        ];
      }

      let currentBalance = 0;
      const transactionsWithBalance = processed.map((item) => {
        const d = Number(item.debet) || 0;
        const k = Number(item.kredit) || 0;
        currentBalance += d - k;

        return {
          ...item,
          debet: d,
          kredit: k,
          runningBalance: currentBalance,
          formattedDate: Array.isArray(item.tanggalTransaksi)
            ? `${String(item.tanggalTransaksi[2]).padStart(2, "0")}-${String(item.tanggalTransaksi[1]).padStart(2, "0")}-${item.tanggalTransaksi[0]}`
            : new Date(item.tanggalTransaksi).toLocaleDateString("id-ID"),
        };
      });

      setTransactions(transactionsWithBalance);
      setSelectedTransactionKeys(new Set());
      setSummary({
        saldoAwal,
        masuk: totalMasuk,
        keluar: totalKeluar,
        saldoAkhir,
      });
    } catch (error) {
      if (requestId !== requestSeq.current) return;
      console.error("Error fetching ledger:", error);
      toast.error("Gagal memuat data buku kas.");
    } finally {
      if (requestId === requestSeq.current) {
        setLoading(false);
      }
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
      notifySaved("Pos berhasil ditambahkan!");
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
      if (String(jenis).toUpperCase() === "PEMASUKAN") {
        await GlobalApi.deletePemasukanSanduka(id);
      } else if (String(jenis).toUpperCase() === "PENGELUARAN") {
        await GlobalApi.deletePengeluaranSanduka(id);
      } else {
        throw new Error("Jenis transaksi tidak dikenali");
      }

      toast.success("Data berhasil dihapus!");
      setSelectedTransactionKeys((prev) => {
        const next = new Set(prev);
        next.delete(`${String(jenis).toUpperCase()}-${id}`);
        return next;
      });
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
        jenis:
          data.jenisPenerimaan ||
          data.jenisPegeluaran ||
          data.jenisPengeluaran ||
          "",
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
    setSavingEdit(true);
    try {
      if (!editForm.tanggalTransaksi) {
        throw new Error("Tanggal wajib diisi");
      }

      const [year, month] = editForm.tanggalTransaksi.split("-");

      if (editJenis === "PEMASUKAN") {
        const payload = {
          id: editForm.id,
          nomorBukti: editForm.nomorBukti || null,
          tanggalTransaksi: editForm.tanggalTransaksi,
          posPenerimaan: editForm.pos, // mapping balik ke backend
          setoranBulan: Number(month),
          setoranTahun: Number(year),
          jenisPenerimaan: editForm.jenis,
          cabang: editForm.cabang,
          nominal: Number(editForm.nominal),
          keterangan: editForm.keterangan || "",
        };

        await GlobalApi.updatePemasukanKasSanduka(editForm.id, payload);
      } else if (editJenis === "PENGELUARAN") {
        const payload = {
          id: editForm.id,
          nomorBukti: editForm.nomorBukti || null,
          tanggalTransaksi: editForm.tanggalTransaksi,
          posPengeluaran: editForm.pos,
          setoranBulan: Number(month),
          setoranTahun: Number(year),
          // Nama property mengikuti field entity lama: jenisPegeluaran.
          jenisPegeluaran: editForm.jenis,
          cabang: editForm.cabang || "Pusat",
          nominal: Number(editForm.nominal),
          yangMeninggal: editForm.yangMeninggal || "",
          namaPenerima: editForm.namaPenerima || "",
          keterangan: editForm.keterangan || "",
        };

        await GlobalApi.updatePengeluaranKasSanduka(editForm.id, payload);
      }

      notifySaved("Perubahan kas sanduka berhasil disimpan!");
      setShowEditModal(false);
      fetchData();
    } catch (error) {
      console.error("Gagal update:", error);
      toast.error("Gagal menyimpan perubahan.");
    } finally {
      setSavingEdit(false);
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

  // Warna & label per jenis transaksi: pemasukan (D-) hijau, pengeluaran (K-) merah, saldo awal kuning
  const getTransactionMeta = (t) => {
    const nomor = String(t.nomorBukti || "").toUpperCase();
    const jenis = String(t.jenis || "").toUpperCase();
    const isSaldoAwal =
      t.isVirtual || jenis === "SALDO_AWAL" || nomor.includes("SALDO AWAL");

    if (isSaldoAwal) {
      return {
        isSaldoAwal: true,
        row: "bg-amber-50/70 hover:bg-amber-100/80",
        border: "border-l-amber-500",
        badge: "bg-amber-100 text-amber-800 border-amber-200",
        code: "text-amber-800",
        label: "SALDO AWAL",
      };
    }

    if (jenis === "PENGELUARAN") {
      return {
        isSaldoAwal: false,
        row: "bg-rose-50/50 hover:bg-rose-100/70",
        border: "border-l-rose-500",
        badge: "bg-rose-100 text-rose-700 border-rose-200",
        code: "text-rose-700",
        label: "KELUAR",
      };
    }

    return {
      isSaldoAwal: false,
      row: "bg-emerald-50/40 hover:bg-emerald-100/70",
      border: "border-l-emerald-500",
      badge: "bg-emerald-100 text-emerald-700 border-emerald-200",
      code: "text-emerald-700",
      label: "MASUK",
    };
  };

  const getJumlahAnggotaTransaksi = (transaction) => {
    if (!transaction) return null;
    const cabang =
      extractCabangFromKeterangan(transaction.keterangan) ||
      String(transaction.cabang || "").trim().toUpperCase();
    if (!cabang) return null;
    const total = jumlahAnggotaByCabang[cabang];
    return Number.isFinite(Number(total)) ? Number(total) : null;
  };

  const withJumlahAnggota = (transaction, text) => {
    const base = formatLedgerText(text);
    const total = getJumlahAnggotaTransaksi(transaction);
    if (total == null) return base;
    return `${base} (${total.toLocaleString("id-ID")} anggota)`;
  };

  const filteredTransactions = transactions.filter(
    (t) =>
      t.keterangan?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.nomorBukti?.toLowerCase().includes(searchQuery.toLowerCase()),
  );
  const selectableTransactions = filteredTransactions.filter(
    (t) => !getTransactionMeta(t).isSaldoAwal && t.id != null,
  );
  const allVisibleTransactionsSelected =
    selectableTransactions.length > 0 &&
    selectableTransactions.every((t) =>
      selectedTransactionKeys.has(getTransactionSelectionKey(t)),
    );

  const toggleSelectAllVisible = () => {
    setSelectedTransactionKeys((prev) => {
      const next = new Set(prev);
      if (allVisibleTransactionsSelected) {
        selectableTransactions.forEach((t) =>
          next.delete(getTransactionSelectionKey(t)),
        );
      } else {
        selectableTransactions.forEach((t) =>
          next.add(getTransactionSelectionKey(t)),
        );
      }
      return next;
    });
  };

  const toggleTransactionSelection = (transaction) => {
    const key = getTransactionSelectionKey(transaction);
    setSelectedTransactionKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleBulkDelete = async () => {
    const selected = transactions.filter(
      (t) =>
        t.id != null &&
        !getTransactionMeta(t).isSaldoAwal &&
        selectedTransactionKeys.has(getTransactionSelectionKey(t)),
    );
    if (selected.length === 0) {
      toast.error("Pilih transaksi yang akan dihapus terlebih dahulu.");
      return;
    }
    if (
      !window.confirm(
        `Hapus ${selected.length} transaksi yang dipilih? Data yang dihapus tidak dapat dikembalikan.`,
      )
    ) {
      return;
    }

    setDeletingSelected(true);
    const results = await Promise.allSettled(
      selected.map((t) =>
        String(t.jenis).toUpperCase() === "PEMASUKAN"
          ? GlobalApi.deletePemasukanSanduka(t.id)
          : GlobalApi.deletePengeluaranSanduka(t.id),
      ),
    );
    const deletedCount = results.filter((r) => r.status === "fulfilled").length;
    const failedCount = results.length - deletedCount;
    setSelectedTransactionKeys(new Set());
    if (failedCount === 0) {
      toast.success(`${deletedCount} transaksi berhasil dihapus.`);
    } else {
      toast.error(`${deletedCount} terhapus, ${failedCount} gagal dihapus.`);
    }
    await fetchData();
    setDeletingSelected(false);
  };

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
          withJumlahAnggota(t, t.keterangan),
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
          notifySaved("Data sesuai target berhasil dibuat!");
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
      notifySaved("Pemasukan kas berhasil dicatat!");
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
    if (isOperationalSelected && operationalCalc.loading) {
      toast.error("Tunggu perhitungan pemasukan bulanan selesai.");
      return;
    }
    if (isOperationalSelected && operationalCalc.error) {
      toast.error(operationalCalc.error);
      return;
    }
    if (
      !formOut.posPengeluaran ||
      (!isSantunanDuka && !isOperationalSelected && !formOut.cabang) ||
      formOut.nominal <= 0
    ) {
      toast.error("Harap isi semua field yang wajib!");
      return;
    }
    setSubmitting(true);
    try {

      // Buat keterangan otomatis untuk pos khusus.
      let autoKeterangan = formOut.keterangan;
      if (isOperationalSelected) {
        const bulanObj = months.find((m) => m.label === formOut.pengeluaranBulan);
        autoKeterangan = `Pengeluaran Operasional Sanduka 15% dari total pemasukan ${formOut.pengeluaranBulan} ${formOut.pengeluaranTahun} (${formatCurrency(operationalCalc.income)} × 15%)${formOut.keterangan ? ` - ${formOut.keterangan}` : ""}`;
        if (!bulanObj) {
          toast.error("Periode pengeluaran tidak valid.");
          setSubmitting(false);
          return;
        }
      } else if (isSantunanDuka) {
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
      notifySaved("Pengeluaran kas berhasil dicatat!");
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
    <div className="space-y-6 keuangan-font">
      <style>{`
        .sanduka-print-report { display: none; }
        @media print {
          @page { size: landscape; margin: 12mm; }
          body * { visibility: hidden !important; }
          .sanduka-print-report,
          .sanduka-print-report * { visibility: visible !important; }
          .sanduka-print-report {
            display: block !important;
            position: absolute !important;
            inset: 0 auto auto 0 !important;
            width: 100% !important;
            padding: 0 !important;
            color: #172033 !important;
            background: #fff !important;
            font-family: Arial, Helvetica, sans-serif !important;
            font-size: 10pt !important;
          }
          .sanduka-print-report h1,
          .sanduka-print-report h2,
          .sanduka-print-report p { margin: 0; }
          .sanduka-print-report .report-heading {
            border-bottom: 2px solid #0f766e;
            padding-bottom: 9px;
            margin-bottom: 12px;
            text-align: center;
          }
          .sanduka-print-report .report-heading h1 {
            font-size: 17pt;
            line-height: 1.15;
            font-weight: 800;
            letter-spacing: 1px;
          }
          .sanduka-print-report .report-heading h2 {
            margin-top: 3px;
            font-size: 11pt;
            font-weight: 700;
          }
          .sanduka-print-report .report-heading p {
            margin-top: 5px;
            font-size: 9pt;
            color: #475569;
          }
          .sanduka-print-report .report-summary {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 8px;
            margin: 10px 0 14px;
          }
          .sanduka-print-report .report-summary div {
            border: 1px solid #cbd5e1;
            border-radius: 5px;
            padding: 7px 9px;
          }
          .sanduka-print-report .report-summary span {
            display: block;
            font-size: 8pt;
            color: #475569;
            text-transform: uppercase;
          }
          .sanduka-print-report .report-summary strong {
            display: block;
            margin-top: 3px;
            font-size: 11pt;
          }
          .sanduka-print-report table {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
          }
          .sanduka-print-report th {
            padding: 7px 6px;
            border: 1px solid #64748b;
            background: #e2e8f0 !important;
            color: #0f172a !important;
            font-size: 8.5pt;
            text-align: center;
            text-transform: uppercase;
          }
          .sanduka-print-report td {
            padding: 6px;
            border: 1px solid #cbd5e1;
            font-size: 9pt;
            vertical-align: top;
            overflow-wrap: anywhere;
          }
          .sanduka-print-report tbody tr { break-inside: avoid; }
          .sanduka-print-report .report-description { font-style: italic; }
          .sanduka-print-report .report-number { text-align: right; white-space: nowrap; }
          .sanduka-print-report tfoot td {
            background: #f1f5f9 !important;
            font-weight: 800;
          }
          .sanduka-print-report .report-footer {
            margin-top: 10px;
            padding-top: 5px;
            border-top: 1px solid #94a3b8;
            color: #475569;
            font-size: 8pt;
            text-align: center;
          }
        }
      `}</style>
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
            <h3 className="text-lg md:text-xl font-extrabold text-slate-900 uppercase tracking-tight">
              Jurnal Transaksi{" "}
              <span className="text-emerald-700 ml-1">
                {months.find((m) => m.value === monthFilter)?.label}{" "}
                {yearFilter}
              </span>
            </h3>
            <div className="hidden xl:flex items-center gap-3 ml-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                Masuk (D-)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                Keluar (K-)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                Saldo Awal
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {selectedTransactionKeys.size > 0 && (
              <button
                type="button"
                onClick={handleBulkDelete}
                disabled={deletingSelected}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-rose-200 transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deletingSelected ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                ) : (
                  <FaTrash size={14} />
                )}
                <span>Hapus Terpilih ({selectedTransactionKeys.size})</span>
              </button>
            )}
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
          <table className="w-full min-w-[1320px] text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 text-xs uppercase font-bold text-slate-700 tracking-wider border-b border-slate-200">
                <th className="px-3 py-4 text-center print:hidden w-14">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua transaksi yang tampil"
                    checked={allVisibleTransactionsSelected}
                    disabled={selectableTransactions.length === 0}
                    onChange={toggleSelectAllVisible}
                    className="h-5 w-5 cursor-pointer accent-rose-600 disabled:cursor-not-allowed"
                  />
                </th>
                <th className="px-5 py-4 text-center whitespace-nowrap w-32">Tgl Transaksi</th>
                <th className="px-5 py-4 min-w-[420px]">Nomor Bukti / Keterangan</th>
                <th className="px-5 py-4 text-right whitespace-nowrap">Debet</th>
                <th className="px-5 py-4 text-right whitespace-nowrap">Kredit</th>
                <th className="px-5 py-4 text-right whitespace-nowrap">Running Saldo</th>
                <th className="px-5 py-4 text-center print:hidden w-48">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-100/70">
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
                filteredTransactions.map((t, i) => {
                  const meta = getTransactionMeta(t);
                  const description = getLedgerDescription(t.keterangan);
                  const jumlahAnggota = getJumlahAnggotaTransaksi(t);
                  return (
                    <tr
                      key={`${t.jenis || "transaksi"}-${t.id || i}`}
                      className={`group transition-colors duration-150 ${meta.row} ${selectedTransactionKeys.has(getTransactionSelectionKey(t)) ? "ring-1 ring-inset ring-rose-300" : ""}`}
                    >
                      <td className="px-3 py-3 text-center print:hidden">
                        {!meta.isSaldoAwal && t.id != null ? (
                          <input
                            type="checkbox"
                            aria-label={`Pilih transaksi ${t.nomorBukti || t.id}`}
                            checked={selectedTransactionKeys.has(getTransactionSelectionKey(t))}
                            onChange={() => toggleTransactionSelection(t)}
                            className="h-5 w-5 cursor-pointer accent-rose-600"
                          />
                        ) : null}
                      </td>
                      <td
                        className={`px-4 py-3 text-sm font-semibold text-slate-700 text-center whitespace-nowrap border-l-4 ${meta.border}`}
                      >
                        {t.formattedDate}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${meta.badge}`}
                          >
                            {meta.label}
                          </span>
                          <span
                            className={`text-sm font-bold ${meta.code} leading-snug break-all`}
                          >
                            {formatLedgerText(t.nomorBukti)}
                          </span>
                        </div>
                        <div className="mt-1 text-sm leading-relaxed break-words">
                          <span className="font-semibold italic text-slate-800">
                            {description.title}
                          </span>
                          {description.note && (
                            <span className="font-medium italic text-slate-600">
                              {` — ${description.note}`}
                            </span>
                          )}
                          {description.source && (
                            <span className="mt-1 flex w-fit items-center rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold not-italic text-emerald-800">
                              Referensi: {description.source}
                            </span>
                          )}
                          {jumlahAnggota != null && (
                            <span className="mt-1 ml-0 sm:ml-1.5 inline-flex w-fit items-center rounded-md bg-sky-100 px-2 py-0.5 text-[10px] font-bold not-italic text-sky-800">
                              Jumlah Anggota:{" "}
                              {jumlahAnggota.toLocaleString("id-ID")}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-bold text-emerald-700 whitespace-nowrap">
                        {t.debet > 0 ? formatCurrency(t.debet) : "Rp 0"}
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-bold text-rose-700 whitespace-nowrap">
                        {t.kredit > 0 ? formatCurrency(t.kredit) : "Rp 0"}
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-bold text-slate-900 whitespace-nowrap">
                        {formatCurrency(t.runningBalance)}
                      </td>
                      <td className="px-4 py-3 text-center print:hidden">
                        {!meta.isSaldoAwal ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleEditClick(t.id, t.jenis)}
                              title="Edit transaksi"
                              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 text-xs font-bold text-indigo-700 shadow-sm transition hover:bg-indigo-50 hover:border-indigo-300"
                            >
                              <FaEdit size={12} /> <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRow(t.id, t.jenis)}
                              title="Hapus transaksi"
                              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 text-xs font-bold text-rose-700 shadow-sm transition hover:bg-rose-50 hover:border-rose-300"
                            >
                              <FaTrash size={12} /> <span>Hapus</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs font-bold bg-amber-100 text-amber-800 px-2 py-1 rounded uppercase tracking-wide shadow-sm">
                            System
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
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
                <tr className="font-bold text-sm">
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

      {/* Tata letak khusus laporan cetak, berbeda dari tampilan tabel layar. */}
      <section className="sanduka-print-report" aria-hidden="true">
        <header className="report-heading">
          <h1>PGRI KABUPATEN JEPARA</h1>
          <h2>LAPORAN BUKU KAS SANDUKA</h2>
          <p>
            Periode {months.find((m) => m.value === monthFilter)?.label} {yearFilter}
            {searchQuery.trim() ? ` · Filter: ${searchQuery.trim()}` : ""}
          </p>
        </header>
        <div className="report-summary">
          <div>
            <span>Saldo Awal</span>
            <strong>{formatCurrency(summary.saldoAwal)}</strong>
          </div>
          <div>
            <span>Total Pemasukan</span>
            <strong>{formatCurrency(summary.masuk)}</strong>
          </div>
          <div>
            <span>Total Pengeluaran</span>
            <strong>{formatCurrency(summary.keluar)}</strong>
          </div>
          <div>
            <span>Saldo Akhir</span>
            <strong>{formatCurrency(summary.saldoAkhir)}</strong>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th style={{ width: "8%" }}>Tanggal</th>
              <th style={{ width: "14%" }}>Nomor Bukti</th>
              <th style={{ width: "9%" }}>Jenis</th>
              <th style={{ width: "37%" }}>Keterangan</th>
              <th style={{ width: "11%" }}>Debet</th>
              <th style={{ width: "11%" }}>Kredit</th>
              <th style={{ width: "10%" }}>Saldo</th>
            </tr>
          </thead>
          <tbody>
            {filteredTransactions.map((t, i) => (
              <tr key={`print-${t.jenis || "transaksi"}-${t.id || i}`}>
                <td>{t.formattedDate || "-"}</td>
                <td>{formatLedgerText(t.nomorBukti)}</td>
                <td>{getTransactionMeta(t).label}</td>
                <td className="report-description">
                  {withJumlahAnggota(t, t.keterangan)}
                </td>
                <td className="report-number">
                  {t.debet > 0 ? formatCurrency(t.debet) : "-"}
                </td>
                <td className="report-number">
                  {t.kredit > 0 ? formatCurrency(t.kredit) : "-"}
                </td>
                <td className="report-number">
                  {formatCurrency(t.runningBalance)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan="4">TOTAL PERIODE</td>
              <td className="report-number">{formatCurrency(summary.masuk)}</td>
              <td className="report-number">{formatCurrency(summary.keluar)}</td>
              <td className="report-number">{formatCurrency(summary.saldoAkhir)}</td>
            </tr>
          </tfoot>
        </table>
        <div className="report-footer">
          Dokumen laporan keuangan · PGRI Kabupaten Jepara · Dicetak {new Date().toLocaleDateString("id-ID")}
        </div>
      </section>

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
                      placeholder="Keterangan tambahan (mis: Sumbangan Sanduka anggota Mei 2024)"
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
                          setFormOut((prev) => ({
                            ...prev,
                            posPengeluaran: e.target.value,
                            ...(e.target.value
                              .toLowerCase()
                              .includes("pengeluaran operasional sanduka") && {
                              cabang: "Pusat",
                            }),
                          }))
                        }
                        className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none font-semibold text-sm sm:text-base text-slate-800 appearance-none transition-all"
                      >
                        <option value="">Pilih Pos</option>
                        {posPengeluaranList.map((p) => {
                          const isOperasional = String(p.namaPosPengeluaran || "")
                            .toLowerCase()
                            .includes("pengeluaran operasional sanduka");
                          return (
                            <option key={p.id} value={p.namaPosPengeluaran}>
                              {isOperasional
                                ? "Pengeluaran Operasional Sanduka — 15% Pemasukan"
                                : p.namaPosPengeluaran}
                            </option>
                          );
                        })}
                        {!posPengeluaranList.some((p) =>
                          String(p.namaPosPengeluaran || "")
                            .toLowerCase()
                            .includes("pengeluaran operasional sanduka"),
                        ) && (
                          <option value="Pengeluaran Operasional Sanduka">
                            Pengeluaran Operasional Sanduka — 15% Pemasukan
                          </option>
                        )}
                      </select>
                    </div>
                  </div>
                  {!isSantunanDukaSelected && !isOperationalSelected && (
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

                {isOperationalSelected && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-extrabold text-amber-900">
                          Operasional Sanduka · 15%
                        </h4>
                        <p className="mt-1 text-xs leading-relaxed text-amber-800">
                          Nominal dihitung otomatis dari seluruh pemasukan pada
                          periode yang dipilih. Silakan periksa lalu simpan.
                        </p>
                      </div>
                      {operationalCalc.loading && (
                        <span className="mt-1 h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-amber-300 border-t-amber-700" />
                      )}
                    </div>
                    {operationalCalc.error ? (
                      <p className="mt-3 rounded-xl bg-rose-100 px-3 py-2 text-xs font-semibold text-rose-800">
                        {operationalCalc.error}
                      </p>
                    ) : (
                      <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        <div className="rounded-xl bg-white/80 p-3">
                          <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                            Total Pemasukan
                          </span>
                          <strong className="mt-1 block text-sm text-slate-800">
                            {operationalCalc.loading
                              ? "Menghitung..."
                              : formatCurrency(operationalCalc.income)}
                          </strong>
                        </div>
                        <div className="rounded-xl bg-white/80 p-3">
                          <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                            Persentase
                          </span>
                          <strong className="mt-1 block text-sm text-slate-800">
                            15%
                          </strong>
                        </div>
                        <div className="rounded-xl bg-white/80 p-3">
                          <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                            Nominal Operasional
                          </span>
                          <strong className="mt-1 block text-sm text-rose-700">
                            {operationalCalc.loading
                              ? "Menghitung..."
                              : formatCurrency(operationalCalc.nominal)}
                          </strong>
                        </div>
                      </div>
                    )}
                  </div>
                )}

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
                      readOnly={isOperationalSelected}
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

      {/* Bottom Sheet Form Edit */}
      <AnimatePresence>
        {showEditModal && (
          <motion.div
            key="edit-sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => !savingEdit && setShowEditModal(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-sm"
          >
            <motion.div
              key="edit-sheet-panel"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-t-[28px] bg-white shadow-2xl overflow-hidden"
              role="dialog"
              aria-modal="true"
              aria-label="Edit Transaksi Kas Sanduka"
            >
              {/* Drag handle + Header */}
              <div className="shrink-0 border-b border-slate-200 bg-white px-5 pt-3 pb-4">
                <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-300" />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base md:text-lg font-bold text-slate-900">
                      Edit Transaksi Kas Sanduka
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Semua keterangan dapat diubah, termasuk transaksi operasional 15%.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    disabled={savingEdit}
                    aria-label="Tutup"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-rose-100 hover:text-rose-700 disabled:opacity-50"
                  >
                    <FaTimes size={14} />
                  </button>
                </div>

                {/* TABS */}
                <div className="mt-4 flex border-b border-slate-200">
                  <button
                    type="button"
                    className={`px-4 py-2 text-sm font-bold transition ${
                      editJenis === "PEMASUKAN"
                        ? "border-b-2 border-emerald-600 text-emerald-700"
                        : "text-slate-500"
                    }`}
                  >
                    Pemasukan
                  </button>
                  <button
                    type="button"
                    className={`px-4 py-2 text-sm font-bold transition ${
                      editJenis === "PENGELUARAN"
                        ? "border-b-2 border-rose-600 text-rose-700"
                        : "text-slate-500"
                    }`}
                  >
                    Pengeluaran
                  </button>
                </div>
              </div>

              {/* Form fields */}
              <div className="flex-1 overflow-y-auto px-5 py-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                      Tanggal Transaksi
                    </span>
                    <input
                      type="date"
                      value={editForm.tanggalTransaksi || ""}
                      onChange={(e) =>
                        setEditForm({ ...editForm, tanggalTransaksi: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                      Nomor Bukti
                    </span>
                    <input
                      type="text"
                      placeholder="Nomor Bukti"
                      value={editForm.nomorBukti || ""}
                      onChange={(e) =>
                        setEditForm({ ...editForm, nomorBukti: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                      Pos
                    </span>
                    <input
                      type="text"
                      placeholder="Pos"
                      value={editForm.pos || ""}
                      onChange={(e) =>
                        setEditForm({ ...editForm, pos: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                      Nominal (Rp)
                    </span>
                    <input
                      type="number"
                      placeholder="Nominal"
                      value={editForm.nominal || ""}
                      onChange={(e) =>
                        setEditForm({ ...editForm, nominal: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                    />
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                      Nama Cabang
                    </span>
                    <input
                      type="text"
                      placeholder="Cabang"
                      value={editForm.cabang || ""}
                      onChange={(e) =>
                        setEditForm({ ...editForm, cabang: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                    />
                  </label>

                  {/* KHUSUS PENGELUARAN */}
                  {editJenis === "PENGELUARAN" && (
                    <>
                      <label className="block">
                        <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                          Yang Meninggal
                        </span>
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
                          className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                          Nama Penerima
                        </span>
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
                          className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                        />
                      </label>
                    </>
                  )}

                  <label className="block sm:col-span-2">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                      Keterangan (bisa diedit, termasuk operasional 15%)
                    </span>
                    <textarea
                      rows={4}
                      placeholder="Keterangan transaksi"
                      value={editForm.keterangan || ""}
                      onChange={(e) =>
                        setEditForm({ ...editForm, keterangan: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm leading-relaxed text-slate-800 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                    />
                  </label>
                </div>
              </div>

              {/* Sticky action footer */}
              <div className="shrink-0 flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  disabled={savingEdit}
                  className="px-5 py-2.5 text-sm font-bold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 transition disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  disabled={savingEdit}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-bold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 shadow-lg shadow-emerald-100 transition disabled:opacity-60"
                >
                  <FaSave size={14} />
                  <span>{savingEdit ? "Menyimpan..." : "Simpan Perubahan"}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default KasSanduka;
