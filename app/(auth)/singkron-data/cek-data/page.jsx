"use client";

import React, { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowLeft,
  faSearch,
  faFileExcel,
  faSpinner,
  faBoxOpen,
  faAngleDoubleLeft,
  faAngleLeft,
  faAngleRight,
  faAngleDoubleRight,
  faIdCard,
  faUsers,
  faLayerGroup
} from "@fortawesome/free-solid-svg-icons";
import HeaderMenu from "@/app/_components/HeaderMenu";
import GlobalApi from "@/app/_utils/GlobalApi";
import * as XLSX from 'xlsx-js-style';

const PAGE_SIZE_OPTIONS = [
  { value: "20", label: "20" },
  { value: "50", label: "50" },
  { value: "100", label: "100" },
  { value: "all", label: "All data" },
];

const ALL_DATA_SIZE = 100000;

const EMPTY_REKAP = {
  ktaDigital: 0,
  sanduka: 0,
  daspen: 0,
  daspenKategoriI: 0,
  daspenKategoriII: 0,
  daspenKategoriIII: 0,
};

const splitList = (value) =>
  value
    ? String(value)
        .split(" | ")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];

const isEmptyList = (list) =>
  list.length === 0 || (list.length === 1 && list[0].toLowerCase() === "tidak ada");

const formatNumber = (value) => Number(value || 0).toLocaleString("id-ID");

const CekData = () => {
  // --- STATE MANAGEMENT ---
  const [data, setData] = useState([]);
  const [selectedCabang, setSelectedCabang] = useState("");
  const [unitKerjaList, setUnitKerjaList] = useState([]);
  const [selectedUnitKerja, setSelectedUnitKerja] = useState("");
  const [originalCabangList, setOriginalCabangList] = useState([]);
  const [filteredCabangList, setFilteredCabangList] = useState([]);
  const [showCabangDropdown, setShowCabangDropdown] = useState(false);
  const [filteredUnitKerja, setFilteredUnitKerja] = useState([]);
  const [unitKerjaInput, setUnitKerjaInput] = useState("");
  const [showUnitKerjaDropdown, setShowUnitKerjaDropdown] = useState(false);
  const [searchNama, setSearchNama] = useState("");

  // Pagination State
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [pageSizeOption, setPageSizeOption] = useState("20");

  // Rekap State (hanya 3 data aktif sesuai register_user)
  const [rekap, setRekap] = useState(EMPTY_REKAP);
  const [isRekapLoading, setIsRekapLoading] = useState(true);

  // UI/User Role State
  const [isLoading, setIsLoading] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);
  const [role, setRole] = useState("");
  const [isMobile, setIsMobile] = useState(false);

  const effectivePageSize = pageSizeOption === "all" ? ALL_DATA_SIZE : Number(pageSizeOption);

  // --- REFS ---
  const cabangRef = useRef(null);
  const unitKerjaRef = useRef(null);
  const router = useRouter();

  // --- DATA FETCHING ---
  const fetchData = async (
    page = currentPage,
    size = effectivePageSize,
    cabang = "",
    unitKerja = "",
    search = ""
  ) => {
    setIsLoading(true);
    setIsRekapLoading(true);
    try {
      const [result, rekapResult] = await Promise.all([
        GlobalApi.getCekHistoryData(page, size, cabang, unitKerja, search),
        GlobalApi.getCekRekapData(cabang, unitKerja, search).catch((error) => {
          console.error("Error fetching rekap data:", error);
          return null;
        }),
      ]);

      setData(result?.content || []);
      setTotalPages(result?.totalPages || 0);
      setTotalElements(result?.totalElements || 0);
      if (rekapResult) {
        setRekap({ ...EMPTY_REKAP, ...rekapResult });
      }
      return result?.content || [];
    } catch (error) {
      console.error("Error fetching history data:", error);
      setData([]);
      return [];
    } finally {
      setIsLoading(false);
      setIsRekapLoading(false);
    }
  };

  // --- EFFECTS ---
  // Initial data load and handling external events
  useEffect(() => {
    const storedRole = sessionStorage.getItem("role");
    const storedCabang = sessionStorage.getItem("cabang");
    setRole(storedRole || "");

    if (storedRole === "ADMIN" && storedCabang) {
      setSelectedCabang(storedCabang);
    }

    // Fetch dropdown data and main table data concurrently
    const initializeData = async () => {
      try {
        // Fetch dropdown lists
        const [cabangRes, unitKerjaRes] = await Promise.all([
          GlobalApi.getCabang(),
          GlobalApi.getUnitKerja(),
        ]);
        setOriginalCabangList(cabangRes.data);
        setFilteredCabangList(cabangRes.data);
        setUnitKerjaList(unitKerjaRes.data);

        // Fetch initial table data
        const initialCabang = storedRole === "ADMIN" ? storedCabang : "";
        await fetchData(0, 20, initialCabang, "", "");
      } catch (error) {
        console.error("Error initializing data:", error);
        setIsLoading(false);
        setIsRekapLoading(false);
      }
    };

    initializeData();

    const handleClickOutside = (event) => {
      if (cabangRef.current && !cabangRef.current.contains(event.target)) setShowCabangDropdown(false);
      if (unitKerjaRef.current && !unitKerjaRef.current.contains(event.target)) setShowUnitKerjaDropdown(false);
    };

    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    handleResize(); // Initial check

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("resize", handleResize);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("resize", handleResize);
    };
  }, []); // Runs only once on mount

  // Handles cascading dropdown logic
  useEffect(() => {
    if (selectedCabang && unitKerjaList.length > 0) {
      setSelectedUnitKerja("");
      setUnitKerjaInput("");
      const filtered = unitKerjaList.filter(
        (unit) => unit.cabang?.toLowerCase() === selectedCabang.toLowerCase()
      );
      setFilteredUnitKerja(filtered);
    }
  }, [selectedCabang, unitKerjaList]);

  // --- EVENT HANDLERS ---
  const handlePageChange = (page) => {
    if (page >= 0 && page < totalPages) {
      setCurrentPage(page);
      fetchData(page, effectivePageSize, selectedCabang, selectedUnitKerja, searchNama);
    }
  };

  const handleFilterChange = (cabang, unitKerja, search) => {
    setCurrentPage(0); // Reset to first page on any filter change
    fetchData(0, effectivePageSize, cabang, unitKerja, search);
  };

  const handlePageSizeChange = (e) => {
    const value = e.target.value;
    const newSize = value === "all" ? ALL_DATA_SIZE : Number(value);
    setPageSizeOption(value);
    setCurrentPage(0);
    fetchData(0, newSize, selectedCabang, selectedUnitKerja, searchNama);
  };

  const handleSelectCabang = (cabang) => {
    const newCabang = cabang?.kecamatan || "";
    setSelectedCabang(newCabang);
    setShowCabangDropdown(false);
    setUnitKerjaInput(""); // Clear unit kerja input
    setSelectedUnitKerja(""); // Clear selected unit kerja
    handleFilterChange(newCabang, "", searchNama);
  };

  const handleUnitKerjaSelect = (unitKerja) => {
    const newUnitKerja = unitKerja?.unitKerja || "";
    setSelectedUnitKerja(newUnitKerja);
    setUnitKerjaInput(newUnitKerja);
    setShowUnitKerjaDropdown(false);
    handleFilterChange(selectedCabang, newUnitKerja, searchNama);
  };

  const handleNamaChange = (e) => {
    const query = e.target.value;
    setSearchNama(query);
    handleFilterChange(selectedCabang, selectedUnitKerja, query);
  };

  const filterUnitKerjaForCabang = (cabang) => {
    const filtered = unitKerjaList.filter(
      (unitKerja) => unitKerja.cabang?.toLowerCase() === cabang?.toLowerCase()
    );
    setFilteredUnitKerja(filtered);
  };
  const handleUnitKerjaFocus = () => {
    if (selectedCabang) {
      filterUnitKerjaForCabang(selectedCabang);
      setShowUnitKerjaDropdown(true);
    }
  };
  const handleCabangClick = () => {
    if (role !== "ADMIN") {
      setFilteredCabangList(originalCabangList);
      setShowCabangDropdown(true);
    }
  };
  const handleUnitKerjaChange = (e) => {
    const input = e.target.value;
    setUnitKerjaInput(input);
    setSelectedUnitKerja(input);
    if (selectedCabang) {
      const filtered = unitKerjaList.filter(
        (unitKerja) =>
          unitKerja.cabang?.toLowerCase() === selectedCabang?.toLowerCase() &&
          unitKerja.unitKerja?.toLowerCase().includes(input.toLowerCase())
      );
      setFilteredUnitKerja(filtered);
      setShowUnitKerjaDropdown(true);
    } else {
      setFilteredUnitKerja([]);
      setShowUnitKerjaDropdown(false);
    }
  };
  const handleCabangSearch = (query) => {
    const filtered = originalCabangList.filter((cabang) =>
      cabang.kecamatan?.toLowerCase().includes(query.toLowerCase())
    );
    setFilteredCabangList(filtered);
  };
  const handleUnitKerjaSearch = (searchTerm) => {
    const allFilteredByCabang = unitKerjaList.filter(
      (unitKerja) => unitKerja.cabang?.toLowerCase() === selectedCabang?.toLowerCase()
    );

    if (searchTerm === "") {
      setFilteredUnitKerja(allFilteredByCabang);
    } else {
      const filtered = allFilteredByCabang.filter(
        (unitKerja) => unitKerja.unitKerja?.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredUnitKerja(filtered);
    }
    setShowUnitKerjaDropdown(true);
  };


  // --- EXCEL DOWNLOAD ---
  const handleDownloadExcel = async () => {
    setIsDownloading(true);
    try {
      const allData = await GlobalApi.getCekHistoryData(
        0,
        totalElements > 0 ? totalElements : ALL_DATA_SIZE,
        selectedCabang,
        selectedUnitKerja,
        searchNama
      );

      if (!allData.content || allData.content.length === 0) {
        alert("Tidak ada data untuk diunduh.");
        return;
      }

      const headers = ["No", "Cabang", "Unit Kerja", "Nama Anggota", "Npa", "Nama Anggota KTA Digital", "Jumlah KTA Digital", "Nama Anggota Sanduka", "Jumlah Sanduka", "Nama Anggota Daspen", "Jumlah Daspen"];

      const formatMultiLine = (value) => value ? String(value).split(" | ").filter(Boolean).map((part, idx) => `${idx + 1}. ${part.trim()}`).join('\n') : "-";

      const excelData = allData.content.map((item, index) => [
        index + 1,
        item.cabang || "-",
        item.unitKerja || "-",
        formatMultiLine(item.nama),
        formatMultiLine(item.npa),
        formatMultiLine(item.ktaDigitalNama),
        item.ktaDigitalJumlah || 0,
        formatMultiLine(item.sandukaNama),
        item.sandukaJumlah || 0,
        formatMultiLine(item.daspenNama),
        item.daspenJumlah || 0,
      ]);

      const worksheet = XLSX.utils.aoa_to_sheet([headers, ...excelData]);

      // Apply wrap text style to multi-line columns
      allData.content.forEach((item, originalIndex) => {
        const excelRowIndex = originalIndex + 1; // +1 for header row
        const columnsToWrap = [
          { key: 'nama', colIndex: 3 }, { key: 'npa', colIndex: 4 },
          { key: 'ktaDigitalNama', colIndex: 5 }, { key: 'sandukaNama', colIndex: 7 },
          { key: 'daspenNama', colIndex: 9 }
        ];
        columnsToWrap.forEach(col => {
          if (item[col.key] && String(item[col.key]).includes(' | ')) {
            const cellRef = XLSX.utils.encode_cell({ r: excelRowIndex, c: col.colIndex });
            if (worksheet[cellRef]) {
              worksheet[cellRef].s = { alignment: { wrapText: true, vertical: 'top' } };
            }
          }
        });
      });

      // Auto-fit column widths
      const columnWidths = headers.map((header, i) => ({
        wch: Math.max(
          header.length,
          ...excelData.map(row => String(row[i] || '').split('\n').reduce((max, line) => Math.max(max, line.length), 0))
        ) + 2 // Add padding
      }));
      worksheet['!cols'] = columnWidths;

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Data Anggota");
      XLSX.writeFile(workbook, "Kroscek_Data_Anggota.xlsx");

    } catch (error) {
      console.error("Error during Excel download:", error);
      alert("Gagal mengunduh file Excel. Silakan coba lagi.");
    } finally {
      setIsDownloading(false);
    }
  };

  // --- RENDER METHODS ---
  const renderMobileHeader = () => (
    <header className="bg-teal-700 text-white font-bold p-3 shadow-md fixed top-0 left-0 w-full z-50 flex items-center justify-between">
      <div className="flex items-center gap-4">
        <FontAwesomeIcon icon={faArrowLeft} onClick={() => router.back()} className="cursor-pointer" />
        <h1 className="text-lg">Anggota By Name</h1>
      </div>
    </header>
  );

  const renderRekapCards = () => (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* 1. KTA Digital PGRI */}
      <div className="bg-white rounded-xl shadow-md border-l-4 border-sky-600 p-5 flex items-center gap-4">
        <div className="bg-sky-100 text-sky-700 p-3 rounded-full shrink-0">
          <FontAwesomeIcon icon={faIdCard} className="text-xl" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-500">KTA Digital PGRI Aktif</p>
          {isRekapLoading ? (
            <div className="h-8 w-24 bg-gray-200 rounded-md animate-pulse mt-1"></div>
          ) : (
            <p className="text-2xl md:text-3xl font-bold text-gray-800">{formatNumber(rekap.ktaDigital)}</p>
          )}
          <p className="text-xs text-gray-400 mt-1">Peserta KTA Digital yang berstatus aktif</p>
        </div>
      </div>

      {/* 2. Sanduka */}
      <div className="bg-white rounded-xl shadow-md border-l-4 border-emerald-600 p-5 flex items-center gap-4">
        <div className="bg-emerald-100 text-emerald-700 p-3 rounded-full shrink-0">
          <FontAwesomeIcon icon={faUsers} className="text-xl" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-500">Sanduka Aktif</p>
          {isRekapLoading ? (
            <div className="h-8 w-24 bg-gray-200 rounded-md animate-pulse mt-1"></div>
          ) : (
            <p className="text-2xl md:text-3xl font-bold text-gray-800">{formatNumber(rekap.sanduka)}</p>
          )}
          <p className="text-xs text-gray-400 mt-1">Peserta Sanduka yang berstatus aktif</p>
        </div>
      </div>

      {/* 3. Daspen (Kategori I, II, III) */}
      <div className="bg-white rounded-xl shadow-md border-l-4 border-violet-600 p-5 flex items-center gap-4">
        <div className="bg-violet-100 text-violet-700 p-3 rounded-full shrink-0">
          <FontAwesomeIcon icon={faLayerGroup} className="text-xl" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-gray-500">Daspen Aktif (Kategori I, II, III)</p>
          {isRekapLoading ? (
            <div className="h-8 w-24 bg-gray-200 rounded-md animate-pulse mt-1"></div>
          ) : (
            <p className="text-2xl md:text-3xl font-bold text-gray-800">{formatNumber(rekap.daspen)}</p>
          )}
          <div className="flex flex-wrap gap-1.5 mt-2">
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
              Kat I: {formatNumber(rekap.daspenKategoriI)}
            </span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
              Kat II: {formatNumber(rekap.daspenKategoriII)}
            </span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700">
              Kat III: {formatNumber(rekap.daspenKategoriIII)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  const renderNameList = (value, accentClass) => {
    const list = splitList(value);
    if (isEmptyList(list)) {
      return <span className="text-xs italic text-gray-400">Tidak ada</span>;
    }
    return (
      <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
        {list.map((name, idx) => (
          <div key={idx} className={`flex gap-2 text-xs leading-snug text-gray-700 rounded-md px-2 py-1 ${accentClass}`}>
            <span className="font-semibold text-gray-400 shrink-0">{idx + 1}.</span>
            <span className="break-words">{name}</span>
          </div>
        ))}
      </div>
    );
  };

  const renderMemberList = (item) => {
    const names = splitList(item.nama);
    const npas = splitList(item.npa);
    const isTotalRow = String(item.unitKerja || "").trim().toLowerCase() === "total";

    if (isTotalRow) {
      return <span className="text-xs italic text-gray-500">Total anggota per cabang</span>;
    }
    if (names.length === 0) {
      return <span className="text-xs italic text-gray-400">-</span>;
    }
    return (
      <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
        {names.map((name, idx) => (
          <div key={idx} className="rounded-md bg-gray-50 px-2 py-1">
            <div className="text-xs font-medium text-gray-800 leading-snug break-words">
              {idx + 1}. {name}
            </div>
            {npas[idx] && (
              <div className="text-[11px] text-gray-500">NPA: {npas[idx]}</div>
            )}
          </div>
        ))}
      </div>
    );
  };

  const renderTable = () => (
    <div className="overflow-x-auto relative shadow-md sm:rounded-lg border border-gray-200">
      <table className="w-full min-w-[1100px] text-sm text-left text-gray-600 border-collapse">
        <thead className="text-xs uppercase text-white">
          <tr>
            <th scope="col" className="py-3 px-3 bg-teal-800 border-r border-teal-700 text-center w-14">No</th>
            <th scope="col" className="py-3 px-3 bg-teal-800 border-r border-teal-700">Cabang</th>
            <th scope="col" className="py-3 px-3 bg-teal-800 border-r border-teal-700">Unit Kerja</th>
            <th scope="col" className="py-3 px-3 bg-teal-800 border-r border-white">Anggota (Nama &amp; NPA)</th>
            <th scope="col" className="py-3 px-3 bg-sky-700 border-r border-sky-600 text-center">
              <span className="inline-flex items-center gap-1.5">
                <FontAwesomeIcon icon={faIdCard} /> KTA Digital PGRI
              </span>
            </th>
            <th scope="col" className="py-3 px-3 bg-emerald-700 border-r border-emerald-600 text-center">
              <span className="inline-flex items-center gap-1.5">
                <FontAwesomeIcon icon={faUsers} /> Sanduka
              </span>
            </th>
            <th scope="col" className="py-3 px-3 bg-violet-700 text-center">
              <span className="inline-flex items-center gap-1.5">
                <FontAwesomeIcon icon={faLayerGroup} /> Daspen
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {data.map((item, index) => {
            const isTotalRow = String(item.unitKerja || "").trim().toLowerCase() === "total";
            return (
              <tr key={`${item.cabang}-${item.unitKerja}-${index}`} className={`border-b transition-colors ${isTotalRow ? "bg-slate-50" : "bg-white hover:bg-gray-50/80"}`}>
                <td className={`py-3 px-3 border-r border-gray-200 text-center align-top ${isTotalRow ? "font-bold text-gray-700" : "text-gray-600"}`}>
                  {currentPage * effectivePageSize + index + 1}
                </td>
                <td className="py-3 px-3 border-r border-gray-200 align-top">
                  <span className="font-semibold text-gray-800">{item.cabang || "-"}</span>
                </td>
                <td className="py-3 px-3 border-r border-gray-200 align-top">
                  {isTotalRow ? (
                    <span className="inline-flex items-center rounded-full bg-teal-100 text-teal-800 text-xs font-bold px-2.5 py-0.5">Total Cabang</span>
                  ) : (
                    <span className="text-gray-700">{item.unitKerja || "-"}</span>
                  )}
                </td>
                <td className="py-3 px-3 border-r border-gray-200 align-top">
                  {renderMemberList(item)}
                </td>
                <td className="py-3 px-3 border-r border-gray-200 align-top bg-sky-50/50">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-sky-700">KTA Digital</span>
                    <span className="inline-flex min-w-[2rem] justify-center rounded-full bg-sky-700 px-2 py-0.5 text-xs font-bold text-white">
                      {item.ktaDigitalJumlah || 0}
                    </span>
                  </div>
                  {renderNameList(item.ktaDigitalNama, "bg-sky-50 text-sky-900")}
                </td>
                <td className="py-3 px-3 border-r border-gray-200 align-top bg-emerald-50/50">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">Sanduka</span>
                    <span className="inline-flex min-w-[2rem] justify-center rounded-full bg-emerald-700 px-2 py-0.5 text-xs font-bold text-white">
                      {item.sandukaJumlah || 0}
                    </span>
                  </div>
                  {renderNameList(item.sandukaNama, "bg-emerald-50 text-emerald-900")}
                </td>
                <td className="py-3 px-3 border-gray-200 align-top bg-violet-50/50">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-violet-700">Daspen</span>
                    <span className="inline-flex min-w-[2rem] justify-center rounded-full bg-violet-700 px-2 py-0.5 text-xs font-bold text-white">
                      {item.daspenJumlah || 0}
                    </span>
                  </div>
                  {renderNameList(item.daspenNama, "bg-violet-50 text-violet-900")}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const renderLoadingState = () => (
    <div className="flex justify-center items-center h-64">
      <FontAwesomeIcon icon={faSpinner} className="fa-spin text-teal-700 text-4xl" />
      <p className="ml-4 text-lg text-gray-600">Memuat data...</p>
    </div>
  );

  const renderEmptyState = () => (
    <div className="text-center py-16 px-6 bg-white rounded-lg shadow-md">
      <FontAwesomeIcon icon={faBoxOpen} className="text-5xl text-gray-400 mb-4" />
      <h3 className="text-xl font-semibold text-gray-700">Data Tidak Ditemukan</h3>
      <p className="text-gray-500 mt-2">
        Tidak ada data yang cocok dengan kriteria filter Anda. <br />
        Silakan coba ubah atau hapus filter.
      </p>
    </div>
  );

  const renderPagination = () => {
    if (totalPages <= 1) return null;

    const pageNumbers = [];
    const maxVisiblePages = 5;
    let startPage = Math.max(0, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages - 1, startPage + maxVisiblePages - 1);
    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(0, endPage - maxVisiblePages + 1);
    }
    for (let i = startPage; i <= endPage; i++) {
      pageNumbers.push(i);
    }

    return (
      <div className="flex flex-col sm:flex-row justify-between items-center mt-6 gap-4">
        <span className="text-sm text-gray-700">
          Halaman <span className="font-semibold">{currentPage + 1}</span> dari <span className="font-semibold">{totalPages}</span>. Total <span className="font-semibold">{formatNumber(totalElements)}</span> data.
        </span>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" onClick={() => handlePageChange(0)} disabled={currentPage === 0 || isLoading}><FontAwesomeIcon icon={faAngleDoubleLeft} /></Button>
          <Button variant="outline" size="icon" onClick={() => handlePageChange(currentPage - 1)} disabled={currentPage === 0 || isLoading}><FontAwesomeIcon icon={faAngleLeft} /></Button>
          {pageNumbers.map(num => (
            <Button key={num} variant={num === currentPage ? 'default' : 'outline'} size="icon" onClick={() => handlePageChange(num)} disabled={isLoading}>
              {num + 1}
            </Button>
          ))}
          <Button variant="outline" size="icon" onClick={() => handlePageChange(currentPage + 1)} disabled={currentPage >= totalPages - 1 || isLoading}><FontAwesomeIcon icon={faAngleRight} /></Button>
          <Button variant="outline" size="icon" onClick={() => handlePageChange(totalPages - 1)} disabled={currentPage >= totalPages - 1 || isLoading}><FontAwesomeIcon icon={faAngleDoubleRight} /></Button>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-gray-100 min-h-screen">
      {isMobile ? renderMobileHeader() : <HeaderMenu />}

      <main className="p-4 md:p-8 pt-20 md:pt-8">
        <div className="max-w-screen-2xl mx-auto space-y-6">
          {/* --- Page Header --- */}
          <div className="mb-2 mt-10">
            <h1 className="text-3xl font-bold text-gray-800">Analisis Data Anggota</h1>
            <p className="text-gray-600 mt-1">Pantau rekap 3 data aktif dan lakukan kroscek KTA Digital, Sanduka, serta Daspen.</p>
          </div>

          {/* --- Rekap 3 Data --- */}
          {renderRekapCards()}

          {/* --- Filter and Action Controls --- */}
          <div className="bg-white p-6 rounded-lg shadow-md">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">

              {/* Cabang Filter */}
              <div ref={cabangRef} className="relative">
                <label className="block text-sm font-medium text-gray-700 mb-1">Cabang</label>
                <Input
                  type="text"
                  value={selectedCabang}
                  readOnly
                  onClick={handleCabangClick}
                  placeholder="Pilih Cabang"
                  disabled={role === "ADMIN"}
                  className={`w-full ${role === "ADMIN" ? 'cursor-not-allowed bg-gray-100' : 'cursor-pointer'}`}
                />
                {showCabangDropdown && role !== "ADMIN" && (
                  <div className="absolute z-20 w-full mt-1 border rounded-md bg-white shadow-lg">
                    <div className="p-2">
                      <Input type="text" onChange={(e) => handleCabangSearch(e.target.value)} placeholder="Cari Cabang..." autoFocus />
                    </div>
                    <ul className="max-h-60 overflow-y-auto">
                      <li onClick={() => handleSelectCabang({ kecamatan: "" })} className="px-4 py-2 cursor-pointer hover:bg-gray-100">Semua Cabang</li>
                      {filteredCabangList.map((c) => (
                        <li key={c.id} onClick={() => handleSelectCabang(c)} className="px-4 py-2 cursor-pointer hover:bg-gray-100">{c.kecamatan}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Unit Kerja Filter */}
              <div ref={unitKerjaRef} className="relative">
                <label className="block text-sm font-medium text-gray-700 mb-1">Unit Kerja</label>
                <Input
                  type="text"
                  value={unitKerjaInput}
                  onChange={handleUnitKerjaChange}
                  onFocus={handleUnitKerjaFocus}
                  placeholder="Pilih Unit Kerja"
                  disabled={!selectedCabang}
                  className={`w-full ${!selectedCabang ? 'cursor-not-allowed bg-gray-100' : ''}`}
                />
                {showUnitKerjaDropdown && (
                  <div className="absolute z-20 w-full mt-1 border rounded-md bg-white shadow-lg">
                    <div className="p-2">
                      <Input type="text" onChange={(e) => handleUnitKerjaSearch(e.target.value)} placeholder="Cari Unit Kerja..." autoFocus />
                    </div>
                    <ul className="max-h-60 overflow-y-auto">
                      <li onClick={() => handleUnitKerjaSelect({ unitKerja: "" })} className="px-4 py-2 cursor-pointer hover:bg-gray-100">Semua Unit Kerja</li>
                      {filteredUnitKerja.length > 0 ? (
                        filteredUnitKerja.map((u) => <li key={u.id} onClick={() => handleUnitKerjaSelect(u)} className="px-4 py-2 cursor-pointer hover:bg-gray-100">{u.unitKerja}</li>)
                      ) : <li className="px-4 py-2 text-gray-500">Tidak ada hasil</li>}
                    </ul>
                  </div>
                )}
              </div>

              {/* Search by Name Filter */}
              <div className="relative">
                <label className="block text-sm font-medium text-gray-700 mb-1">Cari Nama Anggota / NPA</label>
                <FontAwesomeIcon icon={faSearch} className="absolute left-3 top-9 text-gray-400" />
                <Input
                  type="text"
                  placeholder="Ketik untuk mencari..."
                  onChange={handleNamaChange}
                  className="pl-10 w-full"
                />
              </div>

              {/* Action Button */}
              <Button
                onClick={handleDownloadExcel}
                disabled={isDownloading || isLoading || data.length === 0}
                className="bg-green-600 hover:bg-green-700 text-white w-full lg:w-auto"
              >
                <FontAwesomeIcon icon={isDownloading ? faSpinner : faFileExcel} className={`mr-2 ${isDownloading ? 'fa-spin' : ''}`} />
                {isDownloading ? "Memproses..." : "Unduh Excel"}
              </Button>
            </div>
          </div>

          {/* --- Data Table Section --- */}
          <div className="bg-white p-4 md:p-6 rounded-lg shadow-md">
            {/* Toolbar: info & show count */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-bold text-gray-800">Data Kroscek Anggota</h2>
                <p className="text-sm text-gray-500">
                  Menampilkan <span className="font-semibold text-gray-700">{formatNumber(data.length)}</span> dari <span className="font-semibold text-gray-700">{formatNumber(totalElements)}</span> baris data
                  {pageSizeOption === "all" ? " (semua data)." : "."}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="show-count" className="text-sm font-medium text-gray-600 whitespace-nowrap">Tampil</label>
                <select
                  id="show-count"
                  value={pageSizeOption}
                  onChange={handlePageSizeChange}
                  disabled={isLoading}
                  className="border border-gray-300 rounded-md px-3 py-2 text-sm bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-gray-100"
                >
                  {PAGE_SIZE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
                <span className="text-sm text-gray-500">baris</span>
              </div>
            </div>

            {isLoading ? renderLoadingState() :
              (data.length > 0 ? renderTable() : renderEmptyState())
            }
            {!isLoading && data.length > 0 && renderPagination()}
          </div>
        </div>
      </main>
    </div>
  );
};

export default CekData;
