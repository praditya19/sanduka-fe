"use client";
import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCheckCircle,
  faTimesCircle,
  faUser,
  faSyncAlt,
  faSearch,
  faArrowRight,
  faCopy,
  faExchangeAlt,
  faUserPlus,
  faMapMarkerAlt,
  faPhone,
  faCalendarAlt,
  faIdCard,
  faChevronLeft,
  faChevronRight,
  faInbox,
} from "@fortawesome/free-solid-svg-icons";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import HeaderMenu from "@/app/_components/HeaderMenu";
import HeaderMobile from "@/app/_components/HeaderMobile";
import Sidebar from "@/app/_components/Sidebar";
import { useAuth } from "@/app/AuthContext";
import GlobalApi from "@/app/_utils/GlobalApi";
import toast, { Toaster } from "react-hot-toast";
import { ClipLoader } from "react-spinners";

const PROFILE_IMAGE = "/profile.png";

// Normalisasi foto dari API (single/double base64) agar tampil sebagai data URI.
const normalizeFoto = (foto) => {
  if (!foto) return null;
  const s = String(foto).trim();
  if (!s) return null;
  if (s.startsWith("data:")) {
    const i = s.indexOf("base64,");
    return i >= 0 ? s.slice(i + 7) : null;
  }
  try {
    const dec = atob(s);
    if (
      dec.startsWith("/9j/") ||
      dec.startsWith("iVBOR") ||
      dec.startsWith("R0lGOD")
    ) {
      return dec;
    }
  } catch (e) {}
  return s;
};

const toWaNumber = (hp) => {
  if (!hp) return "";
  let digits = String(hp).replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  else if (digits.startsWith("8")) digits = "62" + digits;
  else if (!digits.startsWith("62")) digits = "62" + digits;
  return digits;
};

const parseDateTime = (val) => {
  if (!val) return null;
  if (Array.isArray(val)) {
    const [y, m = 1, d = 1, h = 0, mi = 0, s = 0] = val;
    return new Date(y, m - 1, d, h, mi, s);
  }
  const dt = new Date(val);
  return isNaN(dt.getTime()) ? null : dt;
};

const formatTanggal = (val) => {
  if (!val) return "-";
  if (typeof val === "string" && /^\d{4}-\d{2}-\d{2}/.test(val)) {
    const [y, m, d] = val.slice(0, 10).split("-").map(Number);
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(y, m - 1, d));
  }
  const dt = parseDateTime(val);
  if (!dt) return String(val);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(dt);
};

const formatDateTime = (val) => {
  const dt = parseDateTime(val);
  if (!dt) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(dt);
};

// Teks WhatsApp otomatis setelah verifikasi anggota baru.
const buildWaMessage = (user) =>
  `Anda telah terdaftar menjadi anggota Sanduka PGRI Kabupaten Jepara dengan Nama : ${user.namaLengkap || "-"}, NPA : ${user.npaPgri || "-"}, Tanggal Lahir : ${formatTanggal(user.tanggalLahir)}, sejak menjadi anggota Sanduka saat diverifikasi sesuai dengan database.`;

// Suara notifikasi berhasil (tanpa file eksternal, langsung berbunyi).
const playSuccessSound = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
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
      gain.gain.exponentialRampToValueAtTime(0.2, now + t + 0.02);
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
  } catch (e) {
    console.warn("Audio notifikasi tidak tersedia:", e);
  }
};

// Beri tahu header agar badge amplop langsung diperbarui tanpa menunggu interval.
const notifyVerificationCountChanged = () => {
  try {
    window.dispatchEvent(new Event("verification-count-updated"));
  } catch (e) {}
};

const copyText = async (text) => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    toast.success("Pesan berhasil disalin");
  } catch (e) {
    toast.error("Gagal menyalin pesan");
  }
};

const DetailItem = ({ icon, label, value }) => (
  <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5 min-w-0">
    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
      <FontAwesomeIcon icon={icon} className="w-3 h-3" /> {label}
    </p>
    <div className="text-sm font-semibold text-slate-800 mt-1 break-words">
      {value}
    </div>
  </div>
);

const EmptyState = ({ icon, title, subtitle }) => (
  <div className="flex flex-col items-center justify-center px-4 py-12 sm:py-16 text-center">
    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center text-2xl mb-3">
      <FontAwesomeIcon icon={icon} />
    </div>
    <p className="text-sm font-bold text-slate-700">{title}</p>
    {subtitle && <p className="text-xs text-slate-500 mt-1 max-w-sm">{subtitle}</p>}
  </div>
);

const SkeletonRows = ({ rows = 5 }) => (
  <>
    {Array.from({ length: rows }).map((_, i) => (
      <tr key={i} className="animate-pulse">
        <td colSpan={5} className="px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-200" />
            <div className="flex-1 space-y-2">
              <div className="h-2.5 w-1/3 rounded-full bg-slate-200" />
              <div className="h-2 w-1/4 rounded-full bg-slate-100" />
            </div>
          </div>
        </td>
      </tr>
    ))}
  </>
);

const VerifikasiAnggotaMutasi = () => {
  const router = useRouter();
  const { token } = useAuth();

  const [ready, setReady] = useState(false);
  const [role, setRole] = useState("");
  const [sessionCabang, setSessionCabang] = useState("");
  const [isMobile, setIsMobile] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [tab, setTab] = useState("baru");

  // Master & filter
  const [cabangList, setCabangList] = useState([]);
  const [unitKerjaList, setUnitKerjaList] = useState([]);
  const [selectedCabang, setSelectedCabang] = useState("");
  const [selectedUnitKerja, setSelectedUnitKerja] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  // Data anggota baru (murni hasil pendaftaran)
  const [anggotaData, setAnggotaData] = useState([]);
  const [fotoList, setFotoList] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [currentPage, setCurrentPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  // Data verifikasi pindah (cabang penerima)
  const [pendingList, setPendingList] = useState([]);
  const [loadingPending, setLoadingPending] = useState(false);

  // Jumlah badge
  const [newCount, setNewCount] = useState(0);
  const [pindahCount, setPindahCount] = useState(0);

  // Modal & aksi
  const [selectedRow, setSelectedRow] = useState(null);
  const [confirmReject, setConfirmReject] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [processingId, setProcessingId] = useState(null);
  const [confirmTolakMutasi, setConfirmTolakMutasi] = useState(null);
  const [zoomedImage, setZoomedImage] = useState(null);
  const [waModal, setWaModal] = useState(null);

  const requestSeq = useRef(0);
  const pendingSeq = useRef(0);
  const verifyLockRef = useRef(false);

  const verifierName = () =>
    sessionStorage.getItem("nama") || sessionStorage.getItem("namaLengkap") || "Admin";

  /* ------------------------------------------------------------------ */
  /* Inisialisasi & layout                                               */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    if (!token) {
      router.push("/sign-in");
      return;
    }
    const r = sessionStorage.getItem("role") || "";
    const c = sessionStorage.getItem("cabang") || "";
    setRole(r);
    setSessionCabang(c);
    if (r === "ADMIN" && c) {
      setSelectedCabang(c);
    }
    setIsSidebarOpen(localStorage.getItem("isSidebarOpen") === "true");
    setReady(true);

    const onResize = () => setIsMobile(window.innerWidth < 768);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [token, router]);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    (async () => {
      try {
        const [cRes, uRes] = await Promise.all([
          GlobalApi.getCabang(),
          GlobalApi.getUnitKerja(),
        ]);
        if (!active) return;
        setCabangList(Array.isArray(cRes?.data) ? cRes.data : []);
        setUnitKerjaList(Array.isArray(uRes?.data) ? uRes.data : []);
      } catch (e) {
        console.error("Gagal memuat data master:", e);
      }
    })();
    return () => {
      active = false;
    };
  }, [ready]);

  // Debounce pencarian agar tidak fetch tiap ketikan.
  useEffect(() => {
    const t = setTimeout(() => setAppliedSearch(searchInput.trim()), 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  /* ------------------------------------------------------------------ */
  /* Fetch data                                                          */
  /* ------------------------------------------------------------------ */
  const fetchUnverified = async (page, size, cabang, unitKerja, keyword) => {
    const reqId = ++requestSeq.current;
    setLoadingList(true);
    try {
      const response = await GlobalApi.getUnverifiedUsers(
        page,
        size,
        cabang || null,
        unitKerja || null,
        keyword || null,
      );
      if (reqId !== requestSeq.current) return;
      const payload = response?.data || {};
      const list = Array.isArray(payload.content) ? payload.content : [];
      setAnggotaData(list);
      setFotoList(list.map((item) => normalizeFoto(item.foto)));
      setTotalPages(Number(payload.totalPages) || 0);
      setTotalElements(Number(payload.totalElements) || list.length);
    } catch (e) {
      if (reqId !== requestSeq.current) return;
      console.error("Gagal memuat anggota belum terverifikasi:", e);
      setAnggotaData([]);
      setFotoList([]);
      setTotalPages(0);
      setTotalElements(0);
      toast.error("Gagal memuat data anggota baru");
    } finally {
      if (reqId === requestSeq.current) setLoadingList(false);
    }
  };

  const fetchPending = async (cabangOverride) => {
    const cabang =
      cabangOverride !== undefined ? cabangOverride : selectedCabang;
    const reqId = ++pendingSeq.current;
    setLoadingPending(true);
    try {
      const data = await GlobalApi.getPendingMutasi(cabang || "");
      if (reqId !== pendingSeq.current) return;
      const list = Array.isArray(data) ? data : data?.data || [];
      setPendingList(list);
    } catch (e) {
      if (reqId !== pendingSeq.current) return;
      console.error("Gagal memuat verifikasi pindah:", e);
      setPendingList([]);
      toast.error("Gagal memuat data verifikasi pindah");
    } finally {
      if (reqId === pendingSeq.current) setLoadingPending(false);
    }
  };

  const fetchCounts = async (cabangOverride) => {
    const cabang =
      cabangOverride !== undefined ? cabangOverride : selectedCabang;
    try {
      let totalBaru = 0;
      if (role === "SUPERADMIN" && !cabang) {
        const res = await GlobalApi.getUnverifiedUsersCountSuperAdmin();
        totalBaru = Number(res?.unverifiedCount || 0);
      } else if (cabang) {
        const res = await GlobalApi.getUnverifiedUsersCountByCabang(cabang);
        const map = res?.data || {};
        totalBaru = Object.values(map).reduce(
          (acc, v) => acc + Number(v || 0),
          0,
        );
      } else {
        const res = await GlobalApi.getUnverifiedUsersCountSuperAdmin();
        totalBaru = Number(res?.unverifiedCount || 0);
      }
      setNewCount(totalBaru);
    } catch (e) {
      console.warn("Gagal memuat jumlah anggota baru:", e);
    }

    try {
      const res = await GlobalApi.getPendingMutasiCount(cabang || "");
      setPindahCount(Number(res?.pending || 0));
    } catch (e) {
      console.warn("Gagal memuat jumlah verifikasi pindah:", e);
    }
  };

  // Daftar anggota baru: dimuat ulang saat filter / halaman berubah.
  useEffect(() => {
    if (!ready) return;
    setCurrentPage(0);
    fetchUnverified(0, pageSize, selectedCabang, selectedUnitKerja, appliedSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, selectedCabang, selectedUnitKerja, appliedSearch, pageSize]);

  // Jumlah badge mengikuti cabang terpilih.
  useEffect(() => {
    if (!ready) return;
    fetchCounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, selectedCabang]);

  // Data pindah dimuat saat tab dibuka / cabang berubah.
  useEffect(() => {
    if (!ready || tab !== "pindah") return;
    fetchPending();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, tab, selectedCabang]);

  // Segarkan saat jendela kembali aktif.
  useEffect(() => {
    if (!ready) return;
    const onFocus = () => {
      fetchCounts();
      if (tab === "pindah") fetchPending();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, selectedCabang, tab]);

  /* ------------------------------------------------------------------ */
  /* Handler                                                             */
  /* ------------------------------------------------------------------ */
  const handleCabangChange = (value) => {
    if (role === "ADMIN") return;
    setSelectedCabang(value);
    setSelectedUnitKerja("");
    setSearchInput("");
    setAppliedSearch("");
  };

  const unitKerjaOptions = unitKerjaList.filter(
    (u) =>
      !selectedCabang ||
      String(u.cabang || "").trim().toLowerCase() ===
        selectedCabang.trim().toLowerCase(),
  );

  const cabangOptions = (() => {
    const list = [...cabangList];
    if (
      role === "ADMIN" &&
      selectedCabang &&
      !list.some((c) => c.kecamatan === selectedCabang)
    ) {
      list.push({ idKecamatan: "sesi", kecamatan: selectedCabang });
    }
    return list.sort((a, b) =>
      String(a.kecamatan || "").localeCompare(String(b.kecamatan || ""), "id"),
    );
  })();

  const getRowFoto = (row) => {
    if (!row) return PROFILE_IMAGE;
    const idx = anggotaData.findIndex((x) => x.id === row.id);
    const foto = idx >= 0 ? fotoList[idx] : normalizeFoto(row.foto);
    return foto ? `data:image/jpeg;base64,${foto}` : PROFILE_IMAGE;
  };

  const handlePageChange = (page) => {
    if (page < 0 || page >= totalPages) return;
    setCurrentPage(page);
    fetchUnverified(
      page,
      pageSize,
      selectedCabang,
      selectedUnitKerja,
      appliedSearch,
    );
  };

  const handlePageSizeChange = (newSize) => {
    setPageSize(newSize);
    setCurrentPage(0);
  };

  const openDetail = (row) => {
    setSelectedRow(row);
    setConfirmReject(false);
  };

  const refreshAfterRemoval = () => {
    const nextPage =
      anggotaData.length <= 1 && currentPage > 0 ? currentPage - 1 : currentPage;
    if (nextPage !== currentPage) setCurrentPage(nextPage);
    fetchUnverified(
      nextPage,
      pageSize,
      selectedCabang,
      selectedUnitKerja,
      appliedSearch,
    );
    fetchCounts();
  };

  // Verifikasi anggota baru + otomatis siapkan WhatsApp + suara berhasil.
  const handleVerify = async (row) => {
    if (!row || processing || verifyLockRef.current) return;
    verifyLockRef.current = true;

    // Buka jendela WA lebih dulu (masih dalam gesture klik) agar tidak diblokir popup blocker.
    let waWin = null;
    try {
      waWin = window.open("", "sanduka_wa_verify", "width=560,height=720");
    } catch (e) {}

    setProcessing(true);
    try {
      await GlobalApi.verifyUser(row.id);

      // Simpan riwayat verifikasi (tidak menggagalkan proses utama bila error).
      try {
        const now = new Date();
        const wibDateParts = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Jakarta",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(now);
        const wibTimeParts = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Jakarta",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }).format(now);
        await GlobalApi.createHistoryData({
          hari: new Intl.DateTimeFormat("id-ID", {
            timeZone: "Asia/Jakarta",
            weekday: "long",
          }).format(now),
          tanggal: wibDateParts,
          jam: wibTimeParts,
          npa: row.npaPgri,
          nama: row.namaLengkap,
          cabang: row.cabang,
          uraian: "Anggota Sudah Diverifikasi",
          masuk: row.cabang,
          keluar: "",
          bulan: new Intl.DateTimeFormat("id-ID", {
            timeZone: "Asia/Jakarta",
            month: "long",
          }).format(now),
          tahun: parseInt(
            new Intl.DateTimeFormat("id-ID", {
              timeZone: "Asia/Jakarta",
              year: "numeric",
            }).format(now),
            10,
          ),
          cabang_ke_2: "",
          user: verifierName(),
        });
      } catch (e) {
        console.warn("Gagal menyimpan riwayat verifikasi:", e);
      }

      const message = buildWaMessage(row);
      const waNumber = toWaNumber(row.nomorHp);
      const waUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;

      let opened = false;
      if (waWin && !waWin.closed) {
        try {
          waWin.opener = null;
          waWin.location.href = waUrl;
          opened = true;
        } catch (e) {}
      }
      if (!opened) {
        try {
          const w = window.open(waUrl, "_blank", "noopener,noreferrer");
          opened = !!w;
        } catch (e) {}
      }

      playSuccessSound();
      toast.success(`Berhasil! ${row.namaLengkap} sudah terverifikasi.`, {
        icon: "✅",
      });

      setSelectedRow(null);
      setConfirmReject(false);
      setAnggotaData((prev) => prev.filter((x) => x.id !== row.id));
      setNewCount((c) => Math.max(0, c - 1));
      refreshAfterRemoval();
      notifyVerificationCountChanged();

      setWaModal({
        nama: row.namaLengkap,
        nomor: waNumber || row.nomorHp || "-",
        message,
        url: waUrl,
        hasNumber: !!waNumber,
        autoOpened: opened,
      });
    } catch (error) {
      if (waWin && !waWin.closed) {
        try {
          waWin.close();
        } catch (e) {}
      }
      console.error("Gagal verifikasi anggota:", error);
      toast.error(error?.message || "Gagal memverifikasi anggota");
    } finally {
      verifyLockRef.current = false;
      setProcessing(false);
    }
  };

  const handleReject = async (row) => {
    if (!row || processing) return;
    setProcessing(true);
    try {
      await GlobalApi.RejectUser(row.id);
      toast.success(`${row.namaLengkap} ditolak & dihapus.`);
      setConfirmReject(false);
      setSelectedRow(null);
      setAnggotaData((prev) => prev.filter((x) => x.id !== row.id));
      setNewCount((c) => Math.max(0, c - 1));
      refreshAfterRemoval();
      notifyVerificationCountChanged();
    } catch (error) {
      toast.error(error?.message || "Gagal menolak anggota");
    } finally {
      setProcessing(false);
    }
  };

  const handleTerimaMutasi = async (item) => {
    if (processingId) return;
    setProcessingId(item.id);
    try {
      await GlobalApi.terimaMutasi(
        item.id,
        verifierName(),
        role === "ADMIN" ? sessionCabang : "",
      );
      playSuccessSound();
      toast.success(
        `Pindah ${item.namaLengkap} ke ${item.cabangTujuan} diterima & tercatat di riwayat.`,
        { icon: "✅" },
      );
      setPendingList((prev) => prev.filter((x) => x.id !== item.id));
      setPindahCount((c) => Math.max(0, c - 1));
      fetchPending();
      fetchCounts();
      notifyVerificationCountChanged();
    } catch (error) {
      toast.error(
        error?.response?.data?.message || error?.message || "Gagal menerima mutasi",
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleTolakMutasi = async (item) => {
    if (processingId) return;
    setProcessingId(item.id);
    try {
      await GlobalApi.tolakMutasi(
        item.id,
        verifierName(),
        role === "ADMIN" ? sessionCabang : "",
      );
      toast.success(
        `Pindah ${item.namaLengkap} ditolak & dikembalikan ke ${item.cabangAsal}.`,
      );
      setConfirmTolakMutasi(null);
      setPendingList((prev) => prev.filter((x) => x.id !== item.id));
      setPindahCount((c) => Math.max(0, c - 1));
      fetchPending();
      fetchCounts();
      notifyVerificationCountChanged();
    } catch (error) {
      toast.error(
        error?.response?.data?.message || error?.message || "Gagal menolak mutasi",
      );
    } finally {
      setProcessingId(null);
    }
  };

  const toggleSidebar = () => {
    const next = !isSidebarOpen;
    setIsSidebarOpen(next);
    localStorage.setItem("isSidebarOpen", next);
  };

  const getPageNumbers = () => {
    const total = totalPages;
    const cur = currentPage;
    if (total <= 5) return Array.from({ length: total }, (_, i) => i);
    const start = Math.max(0, Math.min(cur - 2, total - 5));
    return Array.from({ length: 5 }, (_, i) => start + i);
  };

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <ClipLoader color="#0d9488" size={42} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-white to-emerald-50/40 text-slate-800">
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 2200,
          style: {
            background: "#ffffff",
            color: "#0f172a",
            borderRadius: "14px",
            fontSize: "13px",
            fontWeight: 600,
            padding: "10px 14px",
            boxShadow: "0 12px 30px rgba(15,23,42,0.15)",
            border: "1px solid #e2e8f0",
            maxWidth: "360px",
          },
        }}
      />

      {isMobile ? <HeaderMobile /> : <HeaderMenu />}
      <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} />

      <div
        className={`transition-all duration-300 ${
          isSidebarOpen ? "md:ml-64" : "ml-0"
        }`}
      >
        <main className="pt-16 md:pt-20 pb-20 px-3 sm:px-5 lg:px-8">
          <div className="w-full space-y-4 md:space-y-5">
            {/* Header halaman */}
            <div className="rounded-2xl bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600 text-white shadow-lg p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="text-lg sm:text-2xl font-bold tracking-tight">
                    Verifikasi Anggota &amp; Mutasi
                  </h1>
                  <p className="text-xs sm:text-sm text-teal-50/90 mt-1">
                    Verifikasi pendaftaran anggota baru dan penerimaan mutasi
                    antar cabang oleh cabang tujuan.
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/30 ring-1 ring-emerald-100/40 px-3 py-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap">
                    <FontAwesomeIcon icon={faUserPlus} className="w-3.5 h-3.5" />
                    Anggota Baru: {newCount}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/40 ring-1 ring-indigo-200/50 px-3 py-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap">
                    <FontAwesomeIcon icon={faExchangeAlt} className="w-3.5 h-3.5" />
                    Mutasi Antar Cabang: {pindahCount}
                  </span>
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200">
              <button
                type="button"
                onClick={() => setTab("baru")}
                className={`flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-2 sm:px-3 py-2.5 text-xs sm:text-sm font-bold transition ${
                  tab === "baru"
                    ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
                    : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                }`}
              >
                <FontAwesomeIcon icon={faUserPlus} className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Anggota Baru</span>
                <span className="hidden sm:inline">Verifikasi Anggota Baru</span>
                <span
                  className={`min-w-5 px-1.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold ${
                    tab === "baru"
                      ? "bg-white/25 text-white"
                      : newCount > 0
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {newCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTab("pindah")}
                className={`flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-2 sm:px-3 py-2.5 text-xs sm:text-sm font-bold transition ${
                  tab === "pindah"
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                    : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                }`}
              >
                <FontAwesomeIcon icon={faExchangeAlt} className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Mutasi</span>
                <span className="hidden sm:inline">Mutasi Antar Cabang</span>
                <span
                  className={`min-w-5 px-1.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold ${
                    tab === "pindah"
                      ? "bg-white/25 text-white"
                      : pindahCount > 0
                        ? "bg-indigo-100 text-indigo-700"
                        : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {pindahCount}
                </span>
              </button>
            </div>

            {/* ================= TAB 1: ANGGOTA BARU ================= */}
            {tab === "baru" && (
              <>
                {/* Filter */}
                <div className="rounded-2xl bg-white p-3 sm:p-4 shadow-sm ring-1 ring-slate-200">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="min-w-0">
                      <label className="block text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Cabang
                      </label>
                      <select
                        value={selectedCabang}
                        onChange={(e) => handleCabangChange(e.target.value)}
                        disabled={role === "ADMIN"}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100 disabled:text-slate-500"
                      >
                        {role !== "ADMIN" && (
                          <option value="">Semua Cabang</option>
                        )}
                        {cabangOptions.map((c) => (
                          <option
                            key={c.idKecamatan || c.id || c.kecamatan}
                            value={c.kecamatan}
                          >
                            {c.kecamatan}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="min-w-0">
                      <label className="block text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Unit Kerja
                      </label>
                      <select
                        value={selectedUnitKerja}
                        onChange={(e) => setSelectedUnitKerja(e.target.value)}
                        disabled={!selectedCabang}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100 disabled:text-slate-500"
                      >
                        <option value="">
                          {selectedCabang
                            ? "Semua Unit Kerja"
                            : "Pilih cabang dulu"}
                        </option>
                        {unitKerjaOptions.map((u) => (
                          <option key={u.id || u.unitKerja} value={u.unitKerja}>
                            {u.unitKerja}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="min-w-0">
                      <label className="block text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Cari Anggota
                      </label>
                      <div className="relative">
                        <FontAwesomeIcon
                          icon={faSearch}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5"
                        />
                        <input
                          type="text"
                          value={searchInput}
                          onChange={(e) => setSearchInput(e.target.value)}
                          placeholder="Nama / NPA / Unit kerja"
                          className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                        />
                      </div>
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => {
                          fetchUnverified(
                            0,
                            pageSize,
                            selectedCabang,
                            selectedUnitKerja,
                            appliedSearch,
                          );
                          fetchCounts();
                          setCurrentPage(0);
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold px-4 py-2.5 transition"
                      >
                        <FontAwesomeIcon
                          icon={faSyncAlt}
                          className={loadingList ? "animate-spin" : ""}
                        />
                        Muat Ulang
                      </button>
                    </div>
                  </div>
                </div>

                {/* Tabel desktop + kartu mobile */}
                <div className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-3 border-b border-slate-100">
                    <div>
                      <p className="text-sm font-bold text-slate-800">
                        Pendaftaran Anggota Baru
                      </p>
                      <p className="text-[11px] sm:text-xs text-slate-500">
                        Murni dari hasil pendaftaran • {totalElements} anggota
                        menunggu verifikasi
                      </p>
                    </div>
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      <label className="text-[11px] text-slate-500 whitespace-nowrap">
                        Per halaman
                      </label>
                      <select
                        value={pageSize}
                        onChange={(e) =>
                          handlePageSizeChange(Number(e.target.value))
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-600 outline-none focus:border-teal-500"
                      >
                        {[10, 20, 50].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Desktop */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead className="bg-slate-50 text-slate-500 text-[11px] uppercase tracking-wider">
                        <tr>
                          <th className="px-4 py-3 text-left font-bold w-14">
                            No
                          </th>
                          <th className="px-4 py-3 text-left font-bold">
                            Anggota
                          </th>
                          <th className="px-4 py-3 text-left font-bold">
                            Cabang / Unit Kerja
                          </th>
                          <th className="px-4 py-3 text-left font-bold">
                            Tanggal Daftar
                          </th>
                          <th className="px-4 py-3 text-right font-bold">
                            Aksi
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {loadingList ? (
                          <SkeletonRows rows={Math.min(pageSize, 6)} />
                        ) : anggotaData.length === 0 ? (
                          <tr>
                            <td colSpan={5}>
                              <EmptyState
                                icon={faInbox}
                                title="Tidak ada pendaftaran anggota baru"
                                subtitle="Semua pendaftaran pada filter ini sudah diverifikasi atau belum ada data."
                              />
                            </td>
                          </tr>
                        ) : (
                          anggotaData.map((item, index) => {
                            const nomor =
                              currentPage * pageSize + index + 1;
                            return (
                              <tr
                                key={item.id}
                                onClick={() => openDetail(item)}
                                className="hover:bg-teal-50/40 cursor-pointer transition-colors"
                              >
                                <td className="px-4 py-3 text-slate-500 font-semibold">
                                  {nomor}
                                </td>
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <img
                                      src={
                                        fotoList[index]
                                          ? `data:image/jpeg;base64,${fotoList[index]}`
                                          : PROFILE_IMAGE
                                      }
                                      alt={item.namaLengkap || "Anggota"}
                                      className="w-10 h-10 rounded-xl object-cover ring-1 ring-slate-200 bg-slate-100 shrink-0"
                                    />
                                    <div className="min-w-0">
                                      <p className="font-bold text-slate-900 truncate max-w-[260px]">
                                        {item.namaLengkap || "-"}
                                      </p>
                                      <p className="text-xs text-slate-500 truncate max-w-[260px]">
                                        NPA: {item.npaPgri || "-"} •{" "}
                                        {item.email || "-"}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  <p className="font-semibold text-slate-700">
                                    {item.cabang || "-"}
                                  </p>
                                  <p className="text-xs text-slate-500">
                                    {item.unitKerja || "-"}
                                  </p>
                                </td>
                                <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                                  {formatDateTime(item.createdAt)}
                                </td>
                                <td className="px-4 py-3">
                                  <div
                                    className="flex items-center justify-end gap-2"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => openDetail(item)}
                                      className="rounded-lg border border-slate-200 bg-white text-slate-600 text-xs font-bold px-3 py-2 hover:bg-slate-50"
                                    >
                                      Detail
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openDetail(item)}
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold px-3 py-2 hover:bg-emerald-700"
                                    >
                                      <FontAwesomeIcon
                                        icon={faCheckCircle}
                                        className="w-3 h-3"
                                      />
                                      Verifikasi
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile */}
                  <div className="md:hidden divide-y divide-slate-100">
                    {loadingList ? (
                      Array.from({ length: 4 }).map((_, i) => (
                        <div
                          key={i}
                          className="p-4 animate-pulse flex items-center gap-3"
                        >
                          <div className="w-12 h-12 rounded-xl bg-slate-200" />
                          <div className="flex-1 space-y-2">
                            <div className="h-3 w-2/3 rounded-full bg-slate-200" />
                            <div className="h-2.5 w-1/2 rounded-full bg-slate-100" />
                          </div>
                        </div>
                      ))
                    ) : anggotaData.length === 0 ? (
                      <EmptyState
                        icon={faInbox}
                        title="Tidak ada pendaftaran anggota baru"
                        subtitle="Semua pendaftaran pada filter ini sudah diverifikasi atau belum ada data."
                      />
                    ) : (
                      anggotaData.map((item, index) => (
                        <div
                          key={item.id}
                          className="p-3.5 active:bg-slate-50"
                          onClick={() => openDetail(item)}
                        >
                          <div className="flex items-start gap-3">
                            <img
                              src={
                                fotoList[index]
                                  ? `data:image/jpeg;base64,${fotoList[index]}`
                                  : PROFILE_IMAGE
                              }
                              alt={item.namaLengkap || "Anggota"}
                              className="w-12 h-12 rounded-xl object-cover ring-1 ring-slate-200 bg-slate-100 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="font-bold text-slate-900 break-words leading-snug">
                                {item.namaLengkap || "-"}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5 break-all">
                                NPA: {item.npaPgri || "-"}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5 break-words">
                                {item.cabang || "-"} • {item.unitKerja || "-"}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-rose-50 text-rose-600 px-2 py-0.5 text-[10px] font-bold">
                              Baru
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-3">
                            <span className="text-[11px] text-slate-400">
                              {formatDateTime(item.createdAt)}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openDetail(item);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold px-3 py-2 active:bg-emerald-700"
                            >
                              <FontAwesomeIcon
                                icon={faCheckCircle}
                                className="w-3 h-3"
                              />
                              Verifikasi
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 bg-slate-50/60">
                      <p className="text-xs text-slate-500">
                        Halaman {currentPage + 1} dari {totalPages}
                      </p>
                      <div className="flex items-center gap-1.5 flex-wrap justify-center">
                        <button
                          type="button"
                          onClick={() => handlePageChange(currentPage - 1)}
                          disabled={currentPage === 0}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        >
                          <FontAwesomeIcon
                            icon={faChevronLeft}
                            className="w-3 h-3"
                          />
                        </button>
                        {getPageNumbers().map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => handlePageChange(p)}
                            className={`min-w-8 h-8 px-2 rounded-lg text-xs font-bold border transition ${
                              p === currentPage
                                ? "bg-emerald-600 text-white border-emerald-600"
                                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            {p + 1}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => handlePageChange(currentPage + 1)}
                          disabled={currentPage >= totalPages - 1}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        >
                          <FontAwesomeIcon
                            icon={faChevronRight}
                            className="w-3 h-3"
                          />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* ================= TAB 2: MUTASI ANTAR CABANG ================= */}
            {tab === "pindah" && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-white p-3.5 sm:p-4 shadow-sm ring-1 ring-indigo-200 border-l-4 border-l-indigo-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-indigo-800 flex items-center gap-2">
                      <FontAwesomeIcon icon={faExchangeAlt} className="w-3.5 h-3.5" />
                      Verifikasi Mutasi Antar Cabang
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {role === "ADMIN"
                        ? `Daftar anggota yang pindah masuk ke Cabang ${sessionCabang}. Terima atau tolak perpindahan, setiap keputusan tercatat di riwayat.`
                        : "Daftar seluruh pengajuan mutasi antar cabang yang menunggu verifikasi cabang tujuan."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      fetchPending();
                      fetchCounts();
                    }}
                    className="self-start sm:self-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold px-4 py-2.5 transition"
                  >
                    <FontAwesomeIcon
                      icon={faSyncAlt}
                      className={loadingPending ? "animate-spin" : ""}
                    />
                    Muat Ulang
                  </button>
                </div>

                {loadingPending ? (
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 sm:gap-4">
                    {Array.from({ length: 2 }).map((_, i) => (
                      <div
                        key={i}
                        className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 animate-pulse space-y-3"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-xl bg-slate-200" />
                          <div className="flex-1 space-y-2">
                            <div className="h-3 w-1/2 rounded-full bg-slate-200" />
                            <div className="h-2.5 w-1/3 rounded-full bg-slate-100" />
                          </div>
                        </div>
                        <div className="h-16 rounded-xl bg-slate-100" />
                        <div className="h-9 w-40 rounded-xl bg-slate-100 ml-auto" />
                      </div>
                    ))}
                  </div>
                ) : pendingList.length === 0 ? (
                  <div className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
                    <EmptyState
                      icon={faExchangeAlt}
                      title="Tidak ada mutasi antar cabang yang menunggu verifikasi"
                      subtitle={
                        role === "ADMIN"
                          ? `Belum ada anggota yang pindah masuk ke Cabang ${sessionCabang}.`
                          : "Semua pengajuan mutasi antar cabang sudah diverifikasi oleh cabang tujuan."
                      }
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 sm:gap-4">
                    {pendingList.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-2xl bg-white p-3.5 sm:p-4 shadow-sm ring-1 ring-indigo-100 border-l-4 border-l-indigo-500 flex flex-col gap-3"
                          >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-extrabold text-sm shrink-0">
                              {String(item.namaLengkap || "?")
                                .split(" ")
                                .filter(Boolean)
                                .map((s) => s[0])
                                .slice(0, 2)
                                .join("")
                                .toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 break-words leading-snug">
                                {item.namaLengkap || "-"}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5 break-words">
                                NPA: {item.npaPgri || "-"} • Lahir:{" "}
                                {formatTanggal(item.tanggalLahir)}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-amber-100 text-amber-800 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide">
                            Menunggu
                          </span>
                        </div>

                        <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 flex flex-col sm:flex-row sm:items-center gap-2 text-xs sm:text-sm">
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Dari
                            </p>
                            <p className="font-semibold text-slate-700 break-words">
                              {item.cabangAsal || "-"}
                            </p>
                            <p className="text-xs text-slate-500 break-words">
                              {item.unitKerjaAsal || "-"}
                            </p>
                          </div>
                          <FontAwesomeIcon
                            icon={faArrowRight}
                            className="text-indigo-600 rotate-90 sm:rotate-0 mx-auto sm:mx-1 shrink-0"
                          />
                          <div className="min-w-0 flex-1 sm:text-right">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Ke
                            </p>
                            <p className="font-semibold text-indigo-700 break-words">
                              {item.cabangTujuan || "-"}
                            </p>
                            <p className="text-xs text-slate-500 break-words">
                              {item.unitKerjaTujuan || "-"}
                            </p>
                          </div>
                        </div>

                        {item.keterangan && (
                          <p className="text-xs text-slate-600 bg-amber-50/60 border border-amber-100 rounded-lg px-3 py-2 break-words">
                            Catatan: {item.keterangan}
                          </p>
                        )}

                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                          <p className="text-[11px] text-slate-400">
                            Diajukan: {formatDateTime(item.requestedAt)}
                          </p>
                          <div className="flex items-center gap-2">
                            {item.nomorHp && (
                              <a
                                href={`https://wa.me/${toWaNumber(item.nomorHp)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 hover:bg-emerald-100 shrink-0"
                                title="Chat WhatsApp anggota"
                              >
                                <FontAwesomeIcon icon={faWhatsapp} />
                              </a>
                            )}
                            {confirmTolakMutasi === item.id ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleTolakMutasi(item)}
                                  disabled={processingId === item.id}
                                  className="flex-1 sm:flex-none rounded-xl bg-rose-600 text-white text-xs font-bold px-3 py-2.5 hover:bg-rose-700 disabled:opacity-60 whitespace-nowrap"
                                >
                                  {processingId === item.id
                                    ? "Memproses..."
                                    : "Ya, Tolak"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmTolakMutasi(null)}
                                  disabled={processingId === item.id}
                                  className="rounded-xl bg-slate-100 text-slate-600 text-xs font-bold px-3 py-2.5 hover:bg-slate-200"
                                >
                                  Batal
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setConfirmTolakMutasi(item.id)}
                                  disabled={processingId === item.id}
                                  className="flex-1 sm:flex-none rounded-xl border border-rose-200 bg-white text-rose-600 text-xs font-bold px-3 py-2.5 hover:bg-rose-50 disabled:opacity-60"
                                >
                                  Tolak
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleTerimaMutasi(item)}
                                  disabled={processingId === item.id}
                                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold px-3 py-2.5 hover:bg-indigo-700 disabled:opacity-60 whitespace-nowrap"
                                >
                                  {processingId === item.id ? (
                                    <ClipLoader size={12} color="#fff" />
                                  ) : (
                                    <FontAwesomeIcon
                                      icon={faCheckCircle}
                                      className="w-3.5 h-3.5"
                                    />
                                  )}
                                  {processingId === item.id
                                    ? "Memproses..."
                                    : "Terima Pindah"}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* ================= POPUP DETAIL & VERIFIKASI ================= */}
      {selectedRow && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => {
            if (!processing) {
              setSelectedRow(null);
              setConfirmReject(false);
            }
          }}
        >
          <div
            className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-100 shrink-0">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  Detail &amp; Verifikasi Anggota
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-500">
                  Periksa data sebelum verifikasi
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (processing) return;
                  setSelectedRow(null);
                  setConfirmReject(false);
                  setZoomedImage(null);
                }}
                disabled={processing}
                className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 flex items-center justify-center disabled:opacity-50 shrink-0"
                aria-label="Tutup"
              >
                <FontAwesomeIcon icon={faTimesCircle} />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => setZoomedImage(getRowFoto(selectedRow))}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden ring-2 ring-teal-100 shrink-0 bg-slate-100"
                  title="Perbesar foto"
                >
                  <img
                    src={getRowFoto(selectedRow)}
                    alt={selectedRow.namaLengkap || "Anggota"}
                    className="w-full h-full object-cover"
                  />
                </button>
                <div className="text-center sm:text-left min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 break-words">
                      {selectedRow.namaLengkap || "-"}
                    </h3>
                    <span className="rounded-full bg-rose-100 text-rose-700 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                      Belum Terverifikasi
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    NPA:{" "}
                    <span className="font-semibold text-slate-700">
                      {selectedRow.npaPgri || "-"}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 break-all">
                    {selectedRow.email || "-"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                <DetailItem
                  icon={faCalendarAlt}
                  label="Tanggal Lahir"
                  value={formatTanggal(selectedRow.tanggalLahir)}
                />
                <DetailItem
                  icon={faIdCard}
                  label="Tanggal Daftar"
                  value={formatDateTime(selectedRow.createdAt)}
                />
                <DetailItem
                  icon={faMapMarkerAlt}
                  label="Cabang"
                  value={selectedRow.cabang || "-"}
                />
                <DetailItem
                  icon={faUser}
                  label="Unit Kerja"
                  value={selectedRow.unitKerja || "-"}
                />
                <DetailItem
                  icon={faPhone}
                  label="Nomor HP"
                  value={
                    selectedRow.nomorHp ? (
                      <a
                        href={`https://wa.me/${toWaNumber(selectedRow.nomorHp)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-600 inline-flex items-center gap-1.5"
                      >
                        <FontAwesomeIcon icon={faWhatsapp} />
                        {selectedRow.nomorHp}
                      </a>
                    ) : (
                      "-"
                    )
                  }
                />
                <DetailItem
                  icon={faCheckCircle}
                  label="Peserta Sanduka"
                  value={selectedRow.pesertaSanduka || "-"}
                />
              </div>

              <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 px-3 py-2.5 text-xs text-emerald-800 leading-relaxed">
                Setelah diverifikasi, sistem otomatis menyiapkan pesan WhatsApp
                berisi data keanggotaan dan membunyikan suara notifikasi
                berhasil.
              </div>

              {confirmReject && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 sm:p-4">
                  <p className="text-sm font-bold text-rose-800">
                    Tolak pendaftaran anggota ini?
                  </p>
                  <p className="text-xs text-rose-700 mt-1">
                    Data pendaftaran{" "}
                    <b>{selectedRow.namaLengkap || "anggota"}</b> akan dihapus
                    dan tidak dapat dikembalikan.
                  </p>
                  <div className="flex gap-2 mt-3">
                    <button
                      type="button"
                      onClick={() => handleReject(selectedRow)}
                      disabled={processing}
                      className="flex-1 rounded-xl bg-rose-600 text-white text-sm font-bold py-2.5 hover:bg-rose-700 disabled:opacity-60"
                    >
                      {processing ? "Memproses..." : "Ya, Tolak"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReject(false)}
                      disabled={processing}
                      className="flex-1 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-bold py-2.5 hover:bg-slate-50"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </div>

            {!confirmReject && (
              <div className="px-4 sm:px-6 py-3.5 border-t border-slate-100 bg-slate-50/60 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmReject(true)}
                  disabled={processing}
                  className="rounded-xl border border-rose-200 bg-white text-rose-600 text-sm font-bold px-4 py-2.5 hover:bg-rose-50 disabled:opacity-60"
                >
                  Tolak
                </button>
                <button
                  type="button"
                  onClick={() => handleVerify(selectedRow)}
                  disabled={processing}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 text-white text-sm font-bold px-4 py-2.5 hover:bg-emerald-700 disabled:opacity-60"
                >
                  {processing ? (
                    <>
                      <ClipLoader size={14} color="#fff" /> Memproses...
                    </>
                  ) : (
                    <>
                      <FontAwesomeIcon icon={faWhatsapp} /> Verifikasi &amp;
                      Kirim WhatsApp
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= POPUP WHATSAPP SETELAH VERIFIKASI ================= */}
      {waModal && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
          onClick={() => setWaModal(null)}
        >
          <div
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-emerald-600 px-4 py-3.5 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                  <FontAwesomeIcon icon={faWhatsapp} className="text-lg" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold">Verifikasi Berhasil!</p>
                  <p className="text-[11px] text-emerald-50/90">
                    {waModal.autoOpened
                      ? "WhatsApp otomatis dibuka"
                      : "Kirim pesan WhatsApp ke anggota"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWaModal(null)}
                className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
                aria-label="Tutup"
              >
                <FontAwesomeIcon icon={faTimesCircle} />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Tujuan
                </p>
                <p className="text-sm font-semibold text-slate-800 break-words">
                  {waModal.nama}{" "}
                  {waModal.hasNumber
                    ? `• ${waModal.nomor}`
                    : "• Nomor HP tidak tersedia"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Isi Pesan WhatsApp
                </p>
                <textarea
                  readOnly
                  value={waModal.message}
                  rows={8}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 leading-relaxed resize-none focus:outline-none"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => window.open(waModal.url, "_blank", "noopener,noreferrer")}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 text-white text-sm font-bold px-4 py-2.5 hover:bg-emerald-700"
                >
                  <FontAwesomeIcon icon={faWhatsapp} />
                  {waModal.autoOpened ? "Buka Ulang WhatsApp" : "Kirim via WhatsApp"}
                </button>
                <button
                  type="button"
                  onClick={() => copyText(waModal.message)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-bold px-4 py-2.5 hover:bg-slate-50"
                >
                  <FontAwesomeIcon icon={faCopy} /> Salin Pesan
                </button>
              </div>
              <button
                type="button"
                onClick={() => setWaModal(null)}
                className="w-full rounded-xl bg-slate-100 text-slate-600 text-sm font-bold py-2.5 hover:bg-slate-200"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= ZOOM FOTO ================= */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/80 p-4"
          onClick={() => setZoomedImage(null)}
        >
          <img
            src={zoomedImage}
            alt="Foto anggota"
            className="max-w-[92vw] max-h-[85vh] object-contain rounded-2xl shadow-2xl bg-white"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};

export default VerifikasiAnggotaMutasi;
