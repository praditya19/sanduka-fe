"use client";
import React, { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFilter, faArrowLeft } from "@fortawesome/free-solid-svg-icons";
import { useRouter } from "next/navigation";
import Sidebar from "@/app/_components/Sidebar";
import GlobalApi from "@/app/_utils/GlobalApi";
import toast, { Toaster } from "react-hot-toast";
import { Input } from "@/components/ui/input";
import {
  FaTimesCircle,
  FaCheckCircle,
  FaTimes,
  FaExclamationCircle,
  FaUserTie,
  FaUser,
  FaBuilding,
  FaStickyNote,
  FaMoneyBillWave,
  FaSearch,
  FaPrint,
  FaCalendarAlt,
  FaClock,
} from "react-icons/fa";
import Kwitansi from "@/app/_components/Kwitansi";
import { ClipLoader } from "react-spinners";

const formatRupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const escapeHtml = (value) =>
  String(value ?? "-").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[c]);

const NotificationPopup = ({ type, message, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(() => onClose(), 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const getBgColor = () => {
    switch (type) {
      case "success":
        return "bg-emerald-50";
      case "error":
        return "bg-red-50";
      default:
        return "bg-sky-50";
    }
  };

  const getIcon = () => {
    switch (type) {
      case "success":
        return <FaCheckCircle className="text-emerald-500 text-3xl" />;
      case "error":
        return <FaExclamationCircle className="text-red-500 text-3xl" />;
      default:
        return null;
    }
  };

  const getTextColor = () => {
    switch (type) {
      case "success":
        return "text-emerald-800";
      case "error":
        return "text-red-800";
      default:
        return "text-sky-800";
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        className={`relative w-full max-w-sm rounded-2xl ${getBgColor()} p-7 text-center shadow-2xl ring-1 ring-white/60`}
      >
        <button
          onClick={onClose}
          className="absolute right-3 top-3 text-slate-400 transition hover:text-red-600"
          aria-label="Tutup"
        >
          <FaTimesCircle size={22} />
        </button>
        <div className="mb-3 animate-bounce">{getIcon()}</div>
        <h3 className={`text-lg font-bold ${getTextColor()}`}>
          {type === "success" ? "Berhasil!" : "Gagal!"}
        </h3>
        <div className={`mt-2 text-sm ${getTextColor()}`}>{message}</div>
      </div>
    </div>
  );
};

const StatusBadge = ({ isTerima }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${
      isTerima
        ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
        : "bg-amber-50 text-amber-700 ring-amber-200"
    }`}
  >
    {isTerima ? <FaCheckCircle /> : <FaExclamationCircle />}
    {isTerima ? "Diterimakan" : "Belum diterimakan"}
  </span>
);

const Field = ({ icon, label, children, className = "" }) => (
  <div className={className}>
    <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-teal-700">
      {icon}
      <span>{label}</span>
    </div>
    <div className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
      {children}
    </div>
  </div>
);

const Page = () => {
  const dropdownRef = useRef(null);
  const router = useRouter();

  const [dataLaporDiterima, setDataLaporDiterima] = useState([]);
  const [dataLaporBelum, setDataLaporBelum] = useState([]);
  const [displayedDataLapor, setDisplayedDataLapor] = useState([]);
  const [bulanList, setBulanList] = useState([]);
  const [selectedBulan, setSelectedBulan] = useState("");
  const [cabangList, setCabangList] = useState([]);
  const [selectedYear, setSelectedYear] = useState("");
  const [filterStatus, setFilterStatus] = useState("Terima");
  const [selectedCabang, setSelectedCabang] = useState("");
  const [filterText, setFilterText] = useState("");
  const [showFilterInput, setShowFilterInput] = useState(false);
  const [filteredCabangList, setFilteredCabangList] = useState(cabangList);
  const [notification, setNotification] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchText, setSearchText] = useState("");
  const [showPopup, setShowPopup] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const cekRole = sessionStorage.getItem("role");
  const currentYear = new Date().getFullYear();
  const startYear = 2020;
  const years = Array.from(
    { length: currentYear - startYear + 1 },
    (_, index) => startYear + index,
  );

  useEffect(() => {
    const fetchDataLapor = async () => {
      setIsLoading(true);
      try {
        const response =
          !selectedBulan && !selectedYear && !selectedCabang
            ? await GlobalApi.getRekapLaporDiterima()
            : await GlobalApi.getRekapLaporDiterima(
                selectedBulan,
                selectedYear,
                selectedCabang,
              );
        const sorted = sortByDateDescending(response || []);
        setDataLaporDiterima(sorted);
      } catch (error) {
        console.error("Error fetching data lapor diterima:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchDataLapor();
  }, [selectedBulan, selectedYear, selectedCabang]);

  useEffect(() => {
    const fetchDataBelum = async () => {
      setIsLoading(true);
      try {
        const response = await GlobalApi.getRekapLaporBelom();
        setDataLaporBelum(sortByDateDescending(response || []));
      } catch (error) {
        console.error("Error fetching data lapor belum:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchDataBelum();
  }, []);

  useEffect(() => {
    const fetchCabangData = async () => {
      try {
        const response = await GlobalApi.getCabang();
        setCabangList(response.data);
      } catch (error) {
        console.error("Error fetching cabang data:", error);
      }
    };
    fetchCabangData();
  }, []);

  useEffect(() => {
    const fetchBulan = async () => {
      try {
        const response = await GlobalApi.getBulan();
        setBulanList(response.data);
      } catch (error) {
        console.error("Error fetching bulan:", error);
      }
    };
    fetchBulan();
  }, []);

  const parseDateFromString = (dateString) => {
    if (!dateString) return new Date(0);
    const match = String(dateString).match(/(\d{2})-(\d{2})-(\d{4})/);
    if (!match) return new Date(0);
    const [, day, month, year] = match;
    return new Date(year, month - 1, day);
  };

  const sortByDateDescending = (data) => {
    if (!Array.isArray(data)) return [];
    return [...data].sort(
      (a, b) =>
        parseDateFromString(b.Date_lapor) - parseDateFromString(a.Date_lapor),
    );
  };

  const cleanKeterangan = (ket) => {
    if (!ket) return "-";
    const cleaned = String(ket)
      .replace(/(?:data\s+)?di\s*ubah\s+oleh\s+sistem(?:\s*[\r\n]+)?/gi, "")
      .replace(/(?:data\s+)?di\s*ubah\s+oleh\s+system(?:\s*[\r\n]+)?/gi, "")
      .trim();
    return cleaned || "-";
  };

  const cleanDataMeninggal = (dm) => {
    if (!dm) return "-";
    const cleaned = String(dm)
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => {
        const lower = line.toLowerCase();
        return lower !== "tidak ada" && lower !== "null" && lower !== "-";
      })
      .join("\n");
    return cleaned || "-";
  };

  // Date_lapor dari backend berupa beberapa baris:
  // [jam, "Hari, dd-mm-yyyy", nama pelapor, npa pelapor]
  const cleanDataPelapor = (value) => {
    if (!value) {
      return { nama: "-", npa: "-", tanggal: "-", jam: "-" };
    }
    const lines = String(value)
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    let jam = "-";
    let tanggal = "-";
    let nama = "-";
    let npa = "-";

    lines.forEach((line) => {
      if (/\d{1,2}:\d{2}(:\d{2})?/.test(line)) {
        jam = line;
        return;
      }
      if (/\d{2}-\d{2}-\d{4}/.test(line)) {
        tanggal = line;
        return;
      }
      if (/^\d{8,20}$/.test(line)) {
        npa = line;
        return;
      }
      if (/^(null|-)$/i.test(line)) {
        return;
      }
      if (nama === "-") {
        nama = line;
      }
    });

    return { nama, npa, tanggal, jam };
  };

  // Frontend menampilkan field khusus Data_Pelapor dari backend bila tersedia.
  // Fallback: parsed dari Date_lapor (format lama).
  const formatDataPelapor = (item) => {
    const raw = item?.Data_Pelapor;
    if (raw) {
      const lines = String(raw)
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      return { nama: lines[0] || "-", meta: lines.slice(1) };
    }
    const parsed = cleanDataPelapor(item?.Date_lapor);
    return {
      nama: parsed.nama,
      meta: [
        `NPA: ${parsed.npa}`,
        `Tanggal lapor: ${parsed.tanggal}`,
        `Jam: ${parsed.jam}`,
      ],
    };
  };

  useEffect(() => {
    const normalize = (data, isTerima) =>
      (data || []).map((item) => ({
        ...item,
        Keterangan: cleanKeterangan(item.Keterangan),
        Data_Meninggal: cleanDataMeninggal(item.Data_Meninggal),
        Data_Pelapor: cleanDataPelapor(item.Date_lapor),
        Pelapor: formatDataPelapor(item),
        isTerima,
      }));

    const terima = normalize(dataLaporDiterima, true);
    const belum = normalize(dataLaporBelum, false);

    let dataToDisplay = [];
    if (filterStatus === "Terima") dataToDisplay = terima;
    else if (filterStatus === "Belum") dataToDisplay = belum;
    else dataToDisplay = [...terima, ...belum];

    const query = searchText.trim().toLowerCase();
    const filtered = query
      ? dataToDisplay.filter((item) => {
          const haystack = [
            item.Data_Meninggal,
            item.Cabang,
            item.Keterangan,
            item.Pelapor?.nama,
            ...(item.Pelapor?.meta || []),
            item.Nama_Penerima,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          return haystack.includes(query);
        })
      : dataToDisplay;

    setDisplayedDataLapor(sortByDateDescending(filtered));
  }, [filterStatus, dataLaporDiterima, dataLaporBelum, searchText]);

  useEffect(() => {
    localStorage.setItem("isSidebarOpen", isSidebarOpen ? "true" : "false");
  }, [isSidebarOpen]);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowFilterInput(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleCabangSelect = (cabang) => {
    setSelectedCabang(cabang ? cabang.kecamatan : "");
    setShowFilterInput(false);
    setFilterText("");
  };

  const handleFilterChange = (event) => {
    setFilterText(event.target.value);
    setFilteredCabangList(
      cabangList.filter((cabang) =>
        cabang.kecamatan.toLowerCase().includes(event.target.value.toLowerCase()),
      ),
    );
  };

  const handleFocus = () => {
    setShowFilterInput(true);
    setFilteredCabangList(cabangList);
  };

  const handlePrint = () => {
    const rows = displayedDataLapor
      .map(
        (item, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>${escapeHtml(item.Pelapor?.nama)}<br>${(item.Pelapor?.meta || []).map((m) => `<small>${escapeHtml(m)}</small>`).join("<br>")}</td>
          <td>${escapeHtml(item.Data_Meninggal)}</td>
          <td>${escapeHtml(item.Cabang)}</td>
          <td>${escapeHtml(item.Keterangan)}</td>
          <td>${item.isTerima ? `Diterimakan (${escapeHtml(item.Nama_Penerima || "-")})` : "Belum diterimakan"}</td>
          <td class="angka">${item.isTerima ? escapeHtml(formatRupiah(item.Nominal)) : "-"}</td>
        </tr>`,
      )
      .join("");

    const printHtml = `<!doctype html><html><head><meta charset="utf-8"><title>Rekap Lapor Sanduka</title>
      <style>
        body{font-family:Arial,sans-serif;font-size:11px;color:#0f172a;margin:24px}
        h2{text-align:center;font-size:16px;margin-bottom:14px;color:#0f766e}
        table{width:100%;border-collapse:collapse}
        th,td{border:1px solid #cbd5e1;padding:6px 8px;vertical-align:top;text-align:left}
        th{background:#0f766e;color:#fff;font-size:11px}
        td.angka{text-align:right;white-space:nowrap;font-weight:bold}
        small{color:#475569}
        @page{size:A4 landscape;margin:12mm}
      </style></head><body>
      <h2>REKAP LAPOR SANDUKA</h2>
      <table><thead><tr>
        <th>No</th><th>Data Pelapor</th><th>Data Meninggal</th><th>Cabang</th>
        <th>Keterangan</th><th>Diterimakan</th><th>Nominal</th>
      </tr></thead><tbody>${rows || '<tr><td colspan="7" style="text-align:center">Tidak ada data</td></tr>'}</tbody></table>
      </body></html>`;

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(printHtml);
    doc.close();
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    setTimeout(() => document.body.removeChild(iframe), 1500);
  };

  const header = (
    <header className="fixed inset-x-0 top-0 z-50 bg-gradient-to-r from-teal-700 to-emerald-700 text-white shadow-lg">
      <div
        className={`flex w-full items-center justify-between px-4 py-3 sm:px-6 lg:px-8 ${
          isSidebarOpen ? "md:pl-[17rem]" : "md:pl-6"
        } pl-12`}
      >
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="rounded-full p-1.5 transition hover:bg-white/15"
            aria-label="Kembali"
          >
            <FontAwesomeIcon icon={faArrowLeft} size="sm" />
          </button>
          <div>
            <p className="text-[10px] uppercase tracking-widest text-teal-100">
              PGRI Kabupaten Jepara
            </p>
            <h1 className="text-sm font-bold sm:text-base">Rekap Lapor Sanduka</h1>
          </div>
        </div>
        <span className="hidden text-xs text-teal-100 sm:block">
          Data duka anggota
        </span>
      </div>
    </header>
  );

  const emptyState = (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <FaSearch />
      </div>
      <p className="font-semibold text-slate-700">Tidak ada data tersedia</p>
      <p className="mt-1 text-xs text-slate-500">
        Coba ubah filter cabang, bulan, tahun, atau kata kunci pencarian.
      </p>
    </div>
  );

  const loadingState = (
    <div className="flex items-center justify-center gap-3 rounded-2xl bg-white py-16 shadow-sm ring-1 ring-slate-200">
      <ClipLoader color="#0d9488" size={38} />
      <span className="text-sm font-medium text-slate-600">Memuat data...</span>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 pt-20">
      {notification && (
        <NotificationPopup
          type={notification.type}
          message={notification.message}
          onClose={() => setNotification(null)}
        />
      )}
      {header}
      <Toaster position="top-center" />

      <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)} />

      <main
        className={`box-border w-full px-3 pb-10 pt-2 sm:px-6 lg:px-8 ${
          isSidebarOpen ? "md:pl-[17rem]" : ""
        }`}
      >
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-600">
              Rekapitulasi
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-800 sm:text-2xl">
              Rekap Lapor Sanduka
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="rounded-full bg-white px-3 py-1.5 shadow-sm ring-1 ring-slate-200">
              {displayedDataLapor.length} data ditampilkan
            </span>
          </div>
        </div>

        <section className="mb-5 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2 lg:col-span-1">
              <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="search">
                Cari data
              </label>
              <div className="relative">
                <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  id="search"
                  type="text"
                  placeholder="Nama, NPA, cabang..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  className="w-full rounded-xl border-slate-200 bg-slate-50 py-2 pl-9 text-sm focus:border-teal-500 focus:ring-teal-500"
                />
              </div>
            </div>

            <div className="relative" ref={dropdownRef}>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="cabang">
                Cabang
              </label>
              <Input
                id="cabang"
                type="text"
                placeholder="Semua cabang"
                value={selectedCabang}
                readOnly
                onFocus={handleFocus}
                className="w-full cursor-pointer rounded-xl border-slate-200 bg-slate-50 text-sm focus:border-teal-500 focus:ring-teal-500"
              />
              {showFilterInput && (
                <div className="absolute z-30 mt-2 w-full rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                  <Input
                    type="text"
                    placeholder="Cari cabang..."
                    value={filterText}
                    onChange={handleFilterChange}
                    autoFocus
                    className="mb-1 w-full rounded-lg border-slate-200 text-sm"
                  />
                  <ul className="max-h-48 overflow-y-auto">
                    <li
                      className="cursor-pointer rounded-lg px-3 py-2 text-sm text-slate-500 hover:bg-slate-50"
                      onClick={() => handleCabangSelect(null)}
                    >
                      Semua cabang
                    </li>
                    {filteredCabangList
                      .slice()
                      .sort((a, b) => a.kecamatan.localeCompare(b.kecamatan, "id"))
                      .map((cabang) => (
                        <li
                          key={cabang.id}
                          className="cursor-pointer rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-teal-50 hover:text-teal-700"
                          onClick={() => handleCabangSelect(cabang)}
                        >
                          {cabang.kecamatan}
                        </li>
                      ))}
                    {filteredCabangList.length === 0 && (
                      <li className="px-3 py-3 text-center text-sm text-slate-400">
                        Cabang tidak ditemukan
                      </li>
                    )}
                  </ul>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="bulan">
                Bulan
              </label>
              <select
                id="bulan"
                value={selectedBulan}
                onChange={(e) => setSelectedBulan(e.target.value)}
                className="w-full rounded-xl border-slate-200 bg-slate-50 p-2 text-sm focus:border-teal-500 focus:ring-teal-500"
              >
                <option value="">Semua bulan</option>
                {bulanList.map((bulan) => (
                  <option key={bulan.angkaBulan} value={bulan.angkaBulan}>
                    {bulan.namaBulan}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="tahun">
                Tahun
              </label>
              <select
                id="tahun"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="w-full rounded-xl border-slate-200 bg-slate-50 p-2 text-sm focus:border-teal-500 focus:ring-teal-500"
              >
                <option value="">Semua tahun</option>
                {years.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>

          </div>

          <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-semibold text-slate-500">Status:</span>
              {[
                { value: "Terima", label: "Sudah diterima" },
                { value: "Belum", label: "Belum diterima" },
                { value: "Semua", label: "Semua" },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setFilterStatus(option.value)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ring-1 ${
                    filterStatus === option.value
                      ? "bg-teal-600 text-white shadow-sm ring-teal-600"
                      : "bg-white text-slate-600 ring-slate-200 hover:bg-teal-50 hover:text-teal-700"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={handlePrint}
                className="h-[38px] rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
              >
                <FaPrint className="mr-2" /> Cetak
              </Button>
              {cekRole === "SUPERADMIN" && (
                <Button
                  onClick={() => setShowPopup(true)}
                  className="h-[38px] rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  Kwitansi
                </Button>
              )}
            </div>
          </div>
        </section>

        {showPopup && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
            <div className="relative h-[85vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
              <Kwitansi />
              <button
                onClick={() => setShowPopup(false)}
                className="absolute right-3 top-3 rounded-full bg-white p-2 shadow ring-1 ring-slate-200"
                aria-label="Tutup kwitansi"
              >
                <FaTimes className="h-5 w-5 text-red-600" />
              </button>
            </div>
          </div>
        )}

        {/* Tampilan handphone: kartu rapi */}
        <div className="space-y-3 md:hidden">
          {isLoading ? (
            loadingState
          ) : displayedDataLapor.length > 0 ? (
            displayedDataLapor.map((item, index) => (
              <article
                key={index}
                className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200"
              >
                <div className="flex items-center justify-between bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-3 text-white">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
                      {index + 1}
                    </span>
                    <span className="text-xs text-teal-50">
                      {item.Data_Pelapor?.tanggal || "-"}
                    </span>
                  </div>
                  <StatusBadge isTerima={item.isTerima} />
                </div>

                <div className="space-y-4 p-4">
                  <Field icon={<FaUserTie />} label="Data Pelapor">
                    <p className="font-semibold text-slate-800">
                      {item.Pelapor?.nama || "-"}
                    </p>
                    {(item.Pelapor?.meta || []).map((line, i) => (
                      <p key={i} className="mt-0.5 text-xs text-slate-500">
                        {line}
                      </p>
                    ))}
                  </Field>

                  <div className="border-t border-slate-100 pt-3">
                    <Field icon={<FaUser />} label="Data Meninggal">
                      <p className="font-semibold text-slate-800">
                        {item.Data_Meninggal}
                      </p>
                      {item.Jabatan && (
                        <p className="mt-0.5 text-xs text-slate-500">{item.Jabatan}</p>
                      )}
                      {item.Alamat_Rumah && (
                        <p className="mt-0.5 text-xs text-slate-500">{item.Alamat_Rumah}</p>
                      )}
                    </Field>
                  </div>

                  <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                    <Field icon={<FaBuilding />} label="Cabang">
                      {item.Cabang}
                    </Field>
                    <Field icon={<FaStickyNote />} label="Keterangan">
                      {item.Keterangan}
                    </Field>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">
                        Diterimakan
                      </p>
                      <p className="text-sm text-slate-700">
                        {item.isTerima
                          ? `✓ ${item.Nama_Penerima || "-"}`
                          : "✗ Belum diterimakan"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">
                        Nominal
                      </p>
                      <p className="text-base font-bold text-teal-700">
                        {item.isTerima ? formatRupiah(item.Nominal) : "-"}
                      </p>
                    </div>
                  </div>
                </div>
              </article>
            ))
          ) : (
            emptyState
          )}
        </div>

        {/* Tampilan desktop: tabel */}
        <div className="hidden overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 md:block">
          <div className="max-h-[70vh] overflow-auto">
            <table id="table-to-print" className="w-full min-w-[1180px] border-collapse text-sm">
              <thead className="sticky top-0 z-10 bg-gradient-to-r from-teal-600 to-emerald-600 text-white">
                <tr>
                  <th className="w-14 px-4 py-3 text-center text-xs font-bold uppercase tracking-wider">No</th>
                  <th className="min-w-[190px] px-4 py-3 text-left text-xs font-bold uppercase tracking-wider">
                    Data Pelapor
                  </th>
                  <th className="min-w-[240px] px-4 py-3 text-left text-xs font-bold uppercase tracking-wider">
                    Data Meninggal
                  </th>
                  <th className="min-w-[130px] px-4 py-3 text-left text-xs font-bold uppercase tracking-wider">
                    Cabang
                  </th>
                  <th className="min-w-[220px] px-4 py-3 text-left text-xs font-bold uppercase tracking-wider">
                    Keterangan
                  </th>
                  <th className="min-w-[180px] px-4 py-3 text-left text-xs font-bold uppercase tracking-wider">
                    Diterimakan
                  </th>
                  <th className="min-w-[150px] px-4 py-3 text-right text-xs font-bold uppercase tracking-wider">
                    Nominal
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-16">
                      {loadingState}
                    </td>
                  </tr>
                ) : displayedDataLapor.length > 0 ? (
                  displayedDataLapor.map((item, index) => (
                    <tr
                      key={index}
                      className="transition-colors duration-150 odd:bg-white even:bg-slate-50/60 hover:bg-teal-50/70"
                    >
                      <td className="px-4 py-3 text-center align-top">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-teal-50 text-xs font-bold text-teal-700 ring-1 ring-teal-200">
                          {index + 1}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <p className="font-semibold text-slate-800">
                          {item.Pelapor?.nama || "-"}
                        </p>
                        {(item.Pelapor?.meta || []).map((line, i) => (
                          <p key={i} className="mt-0.5 text-xs text-slate-500">
                            {line}
                          </p>
                        ))}
                      </td>
                      <td className="whitespace-pre-line px-4 py-3 align-top font-medium text-slate-800">
                        {item.Data_Meninggal}
                        {item.Jabatan && (
                          <p className="mt-0.5 text-xs font-normal text-slate-500">{item.Jabatan}</p>
                        )}
                        {item.Alamat_Rumah && (
                          <p className="mt-0.5 text-xs font-normal text-slate-500">{item.Alamat_Rumah}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top text-slate-700">{item.Cabang}</td>
                      <td className="whitespace-pre-line px-4 py-3 align-top text-slate-600">
                        {item.Keterangan}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <StatusBadge isTerima={item.isTerima} />
                        <p className="mt-1.5 text-xs text-slate-500">
                          {item.isTerima ? item.Nama_Penerima || "-" : "Menunggu penerimaan"}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right align-top font-semibold tabular-nums">
                        {item.isTerima ? (
                          <span className="text-teal-700">{formatRupiah(item.Nominal)}</span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="py-12">
                      {emptyState}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Page;
