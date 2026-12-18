"use client";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCheckCircle,
  faTimesCircle,
  faPlusCircle,
  faMinusCircle,
  faInfoCircle,
} from "@fortawesome/free-solid-svg-icons";
import Modal from "react-modal";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import HeaderMenu from "@/app/_components/HeaderMenu";
import HeaderMobile from "@/app/_components/HeaderMobile";
import { useRouter } from "next/navigation";
import Sidebar from "@/app/_components/Sidebar";
import { useAuth } from "@/app/AuthContext";
import GlobalApi from "@/app/_utils/GlobalApi";
import { Badge } from "@/components/ui/badge";
import toast, { Toaster } from "react-hot-toast";
import { ClipLoader } from "react-spinners";
import {
  FaEdit,
  FaExchangeAlt,
  FaExclamationTriangle,
  FaTimes,
  FaWhatsapp,
  FaCheckCircle,
  FaExclamationCircle,
  FaTimesCircle,
  FaHistory,
  FaUsers,
  FaSearch,
  FaFilter,
  FaPrint,
  FaChevronDown,
  FaChevronLeft,
  FaChevronRight,
  FaAngleDoubleLeft,
  FaAngleDoubleRight,
  FaCheck,
  FaPlus,
  FaMinus,
  FaMapMarkerAlt,
  FaBuilding,
  FaBriefcase,
  FaIdCard,
  FaTrashAlt,
  FaFileInvoiceDollar,
  FaSort,
  FaSortUp,
  FaSortDown,
} from "react-icons/fa";
import Link from "next/link";
import dynamic from "next/dynamic";

const MapComponent = dynamic(
  () => import("../../../_components/MapComponent"),
  {
    ssr: false,
  },
);

const ACTION_ICON_STYLE = { width: 14, height: 14, flexShrink: 0 };
const ACTION_BTN =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-0 p-0 text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:ring-offset-2";
const ACTION_BTN_DISABLED =
  "inline-flex h-8 w-8 shrink-0 cursor-not-allowed items-center justify-center rounded-lg border-0 bg-slate-200 p-0 text-slate-400 opacity-70";

const trimText = (value) =>
  typeof value === "string" ? value.trim() : value ?? "";

const padHistoryNumber = (value) => String(value).padStart(2, "0");

const getHistoryTimestamp = (date = new Date()) => ({
  hari: date.toLocaleDateString("id-ID", { weekday: "long" }),
  tanggal: `${date.getFullYear()}-${padHistoryNumber(
    date.getMonth() + 1,
  )}-${padHistoryNumber(date.getDate())}`,
  jam: `${padHistoryNumber(date.getHours())}:${padHistoryNumber(
    date.getMinutes(),
  )}:${padHistoryNumber(date.getSeconds())}`,
  bulan: date.toLocaleDateString("id-ID", { month: "long" }),
  tahun: date.getFullYear(),
});

const limitHistoryText = (value, maxLength) => {
  const text = String(value ?? "").trim();
  const safe = text && text !== "null" && text !== "undefined" ? text : "-";
  return maxLength ? safe.slice(0, maxLength) : safe;
};

const buildMemberHistoryData = (member, options = {}) => {
  const now = getHistoryTimestamp();
  const role =
    typeof window !== "undefined" ? sessionStorage.getItem("role") : "";
  const sessionUser =
    typeof window !== "undefined" ? sessionStorage.getItem("nama") : "";
  const memberName =
    member?.namaLengkap ||
    member?.namaAnggota ||
    member?.nama ||
    options.nama ||
    "-";
  const memberNpa = member?.npaPgri || member?.npa || options.npa || "-";
  const memberCabang = member?.cabang || options.cabang || "-";
  const actor = role === "USER" ? memberName : sessionUser || memberName || "-";

  return {
    hari: now.hari,
    tanggal: now.tanggal,
    jam: now.jam,
    npa: limitHistoryText(memberNpa, 20),
    nama: limitHistoryText(memberName, 100),
    cabang: limitHistoryText(memberCabang, 50),
    uraian: options.uraian || "Perubahan Data Anggota",
    masuk: limitHistoryText(options.masuk ?? "-", 30),
    keluar: limitHistoryText(options.keluar ?? "-", 30),
    bulan: now.bulan,
    tahun: now.tahun,
    cabang_ke_2: limitHistoryText(options.cabang_ke_2 ?? "-", 50),
    unit_kerja: limitHistoryText(
      options.unit_kerja ?? member?.unitKerja ?? "-",
      100,
    ),
    unit_kerja_ke_2: limitHistoryText(options.unit_kerja_ke_2 ?? "-", 100),
    user: limitHistoryText(actor, 50),
    keterangan: options.keterangan ? String(options.keterangan) : null,
  };
};

const recordMemberHistory = async (member, options = {}) => {
  try {
    await GlobalApi.createHistoryData(
      buildMemberHistoryData(member, options),
    );
    return true;
  } catch (error) {
    console.error("Gagal mencatat riwayat perubahan anggota:", error);
    toast.error("Perubahan tersimpan, tetapi riwayat gagal dicatat.");
    return false;
  }
};

const getMemberForHistory = async (userId) => {
  if (!userId) return null;
  try {
    return await GlobalApi.getUserById(userId);
  } catch (error) {
    console.error("Gagal mengambil data anggota untuk riwayat:", error);
    return null;
  }
};

const cleanPhoneNumber = (phone) => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
};

const hasValidCoordinates = (latitude, longitude) => {
  if (latitude === null || latitude === undefined || latitude === "") return false;
  if (longitude === null || longitude === undefined || longitude === "") return false;
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return !(lat === 0 && lng === 0);
};

const formatCoordinate = (value) => Number(value).toFixed(6);

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const DataAnggota = () => {
  const [selectedRow, setSelectedRow] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { token } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [cabang, setCabang] = useState([]);
  const [unitKerja, setUnitKerja] = useState([]);
  const [filteredUnitKerja, setFilteredUnitKerja] = useState([]);
  const [selectedCabang, setSelectedCabang] = useState("");
  const [selectedUnitKerja, setSelectedUnitKerja] = useState("");
  const [anggotaData, setAnggotaData] = useState([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);
  const [fotoBase64, setFotoBase64] = useState("");
  const [selectedRowIndex, setSelectedRowIndex] = useState(null);
  const [nama, setNama] = useState("");
  const [status, setStatus] = React.useState("Aktif");
  const [role, setRole] = useState("");
  const [totalElements, setTotalElements] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [filesByNip, setFilesByNip] = useState([]);
  const requestIdRef = useRef(0);

  const fetchDataAnggota = async (
    page = 0,
    size = 10,
    cabang = null,
    unitKerja = null,
    keyword = null,
    statusKeanggotaan = "Aktif",
    updateTableState = true,
  ) => {
    const requestId = ++requestIdRef.current;
    const normalizedCabang =
      typeof cabang === "string" ? cabang.trim() : cabang;
    const normalizedUnitKerja =
      typeof unitKerja === "string" ? unitKerja.trim() : unitKerja;
    const normalizedKeyword =
      typeof keyword === "string" ? keyword.trim() : keyword;

    if (updateTableState) {
      setLoading(true);
    }

    try {
      const response = await GlobalApi.getAllAnggota(
        page,
        size,
        normalizedCabang,
        normalizedUnitKerja,
        normalizedKeyword,
        statusKeanggotaan,
      );

      const fetchedData = response.content || [];
      const fotoBase64Array = [];
      const filesByNipArray = [];

      if (requestId !== requestIdRef.current) {
        return fetchedData;
      }

      if (fetchedData && fetchedData.length > 0) {
        fetchedData.forEach((item) => {
          // console.log("NIP:", item.nip);
          if (item.foto) {
            try {
              const decodedString = atob(item.foto);
              fotoBase64Array.push(decodedString);
            } catch (error) {
              console.error("Error decoding Base64:", error);
              fotoBase64Array.push(null);
            }
          } else {
            fotoBase64Array.push(null);
          }
        });

        const filePromises = fetchedData.map(async (item) => {
          try {
            const fileResponse = await GlobalApi.getFileByNip(item.nip);
            return fileResponse;
          } catch (error) {
            console.error(`Error fetching file for NIP ${item.nip}:`, error);
            return null;
          }
        });

        const resolvedFiles = await Promise.all(filePromises);
        filesByNipArray.push(...resolvedFiles);
      } else {
        console.warn("No data found.");
      }

      if (requestId !== requestIdRef.current) {
        return fetchedData;
      }

      if (updateTableState) {
        setAnggotaData(fetchedData);
        setFotoBase64(fotoBase64Array);
        setTotalPages(response.totalPages || 0);
        setTotalElements(response.totalElements || 0);
        setFilesByNip(filesByNipArray);
        setLoading(false);
      }

      return fetchedData;
    } catch (error) {
      console.error("Error fetching anggota data:", error);
      if (updateTableState && requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  };

  const getUserById = async (userId) => {
    try {
      const response = await GlobalApi.getUserById(userId);
      setAnggotaData(response ? [response] : []);
    } catch (error) {
      console.error("Error fetching cabang:", error);
    }
  };

  const fetchData = async () => {
    try {
      const response = await GlobalApi.getCabang();
      setCabang(response.data);
    } catch (error) {
      console.error("Error fetching cabang:", error);
    }
  };

  const fetchUnitKerja = async () => {
    try {
      const response = await GlobalApi.getUnitKerja();
      setUnitKerja(response.data);
    } catch (error) {
      console.error("Error fetching unit kerja:", error);
    }
  };

  const handleNamaChange = (e) => {
    const namaAnggota = e.target.value;
    setNama(namaAnggota);
    fetchDataAnggota(
      0,
      pageSize,
      selectedCabang,
      selectedUnitKerja,
      namaAnggota,
      status,
    );
  };

  const handleCabangChange = (value) => {
    const selectedKecamatan = value;
    setSelectedCabang(selectedKecamatan);
    updateUnitKerja(selectedKecamatan);
    setSelectedUnitKerja("");
    setCurrentPage(0);
    fetchDataAnggota(0, pageSize, selectedKecamatan, "", nama, status);
  };

  const handleUnitKerjaChange = (value) => {
    setSelectedUnitKerja(value);
    setCurrentPage(0);
    fetchDataAnggota(0, pageSize, selectedCabang, value, nama, status);
  };

  const updateUnitKerja = (kecamatan) => {
    const filteredUnitKerja = unitKerja.filter(
      (item) => item.cabang === kecamatan,
    );
    setFilteredUnitKerja(filteredUnitKerja);
  };

  useEffect(() => {
    const initializeData = async () => {
      if (!token) {
        router.push("/sign-in");
      } else {
        setLoading(false);
        fetchData();
        fetchUnitKerja();

        const userId = sessionStorage.getItem("userId");
        const role = sessionStorage.getItem("role");
        const cabangFromSession = sessionStorage.getItem("cabang") || "";
        if (role === "ADMIN" && cabangFromSession) {
          setSelectedCabang(cabangFromSession);
          handleCabangChange(cabangFromSession);
        } else if (role === "USER") {
          getUserById(userId);
          setRole(role);
        } else {
          fetchDataAnggota(currentPage, pageSize, null, null, null, status);
        }

        const sidebarState = localStorage.getItem("isSidebarOpen") === "true";
        setIsSidebarOpen(window.innerWidth <= 768 ? false : sidebarState);

        const handleResize = () => {
          setIsMobile(window.innerWidth <= 768);
        };

        handleResize();
        window.addEventListener("resize", handleResize);

        return () => {
          window.removeEventListener("resize", handleResize);
        };
      }
    };

    initializeData();
  }, [token, router]);

  const handleUserClick = (rowId, index) => {
    const row = anggotaData.find((item) => item.id === rowId);
    setSelectedRow(row);
    setSelectedRowIndex(index);
  };

  const handleClosePopup = () => {
    setSelectedRow(null);
    setSelectedRowIndex(null);
  };

  const toggleSidebar = () => {
    const newSidebarState = !isSidebarOpen;
    setIsSidebarOpen(newSidebarState);
    localStorage.setItem("isSidebarOpen", newSidebarState);
  };

  const handlePageChange = (newPage) => {
    fetchDataAnggota(
      newPage,
      pageSize,
      selectedCabang,
      selectedUnitKerja,
      nama,
      status,
    );
    setCurrentPage(newPage);
  };

  const handleSizeChange = (newSize) => {
    setPageSize(newSize);
    setCurrentPage(0);
    fetchDataAnggota(
      0,
      newSize,
      selectedCabang,
      selectedUnitKerja,
      nama,
      status,
    );
  };

  const handleSearchClick = () => {
    setCurrentPage(0);
    fetchDataAnggota(
      0,
      pageSize,
      selectedCabang,
      selectedUnitKerja,
      nama,
      status,
    );
  };

  const formatDate = (dateValue) => {
    if (!dateValue) {
      return "-";
    }

    if (Array.isArray(dateValue)) {
      if (dateValue.length < 3) return "-";
      const [year, month, day] = dateValue.map(Number);
      if ([year, month, day].some((part) => Number.isNaN(part))) return "-";
      const formattedDay = String(day).padStart(2, "0");
      const formattedMonth = String(month).padStart(2, "0");
      return `${formattedDay}-${formattedMonth}-${year}`;
    }

    const parsed = new Date(dateValue);
    if (Number.isNaN(parsed.getTime())) return "-";
    const formattedDay = String(parsed.getDate()).padStart(2, "0");
    const formattedMonth = String(parsed.getMonth() + 1).padStart(2, "0");
    return `${formattedDay}-${formattedMonth}-${parsed.getFullYear()}`;
  };

  const calculateAge = (birthDate) => {
    if (!birthDate) return "-";
    let birthDateObj;
    if (Array.isArray(birthDate) && birthDate.length >= 3) {
      const [year, month, day] = birthDate.map(Number);
      birthDateObj = new Date(year, month - 1, day);
    } else {
      birthDateObj = new Date(birthDate);
    }
    if (Number.isNaN(birthDateObj.getTime())) return "-";
    const today = new Date();
    let age = today.getFullYear() - birthDateObj.getFullYear();
    const monthDifference = today.getMonth() - birthDateObj.getMonth();
    if (
      monthDifference < 0 ||
      (monthDifference === 0 && today.getDate() < birthDateObj.getDate())
    ) {
      age--;
    }
    return `${age} tahun`;
  };

  const formatRetirementDate = (timestamp) => {
    const retirementDate = new Date(timestamp);

    const formattedRetirementDate = retirementDate
      .toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
      .replace(/\//g, "-");

    return formattedRetirementDate;
  };

  const handleEditClick = () => {
    router.push("/anggota/edit-anggota");
  };

  const handlePindahCabangUnit = () => {
    router.push("/anggota/data-anggota/mutasiCabangUnit");
  };

  const handleStatusChange = (e) => {
    const newStatus = e.target.value;
    setStatus(newStatus);
    setCurrentPage(0);
    fetchDataAnggota(
      0,
      pageSize,
      selectedCabang,
      selectedUnitKerja,
      nama,
      newStatus,
    );
  };

  const formatCurrency = (amount) =>
    `Rp ${parseInt(amount).toLocaleString("id-ID")}`;

  const handlePrint = async () => {
    setIsLoading(true);

    const printWindow = window.open("", "_blank", "width=1000,height=800");
    if (!printWindow) {
      alert("Mohon izinkan pop-up browser untuk mencetak dokumen.");
      setIsLoading(false);
      return;
    }

    printWindow.document.write("<html><head><title>Memuat Data...</title></head><body style='font-family:sans-serif; text-align:center; padding-top:20%;'><h2 id='msg' style='color:#00796b;'>Sedang menarik data dari server...</h2><p style='color:#666;'>(Mohon tunggu, menarik data beserta foto dalam jumlah besar memakan waktu)</p></body></html>");

    try {
      const printCabang = selectedCabang ? selectedCabang.trim() : "";
      const printUnitKerja = selectedUnitKerja ? selectedUnitKerja.trim() : "";
      const printKeyword = nama ? nama.trim() : "";
      const printStatus = typeof status !== "undefined" && status !== "Semua" ? status : "";

      let filteredDataForPrint = [];
      const chunkSize = 100;
      let currentPageFetch = 0;
      let hasMore = true;
      const targetElements = typeof totalElements !== "undefined" && totalElements > 0 ? totalElements : 10000;

      while (hasMore && filteredDataForPrint.length < targetElements) {
        const response = await GlobalApi.getAllAnggota(
          currentPageFetch,
          chunkSize,
          printCabang,
          printUnitKerja,
          printKeyword,
          printStatus
        );

        let chunk = [];
        if (Array.isArray(response)) {
          chunk = response;
        } else if (response && Array.isArray(response.content)) {
          chunk = response.content;
        } else if (response?.data && Array.isArray(response.data.content)) {
          chunk = response.data.content;
        }

        if (chunk.length === 0) {
          hasMore = false;
        } else {
          filteredDataForPrint = filteredDataForPrint.concat(chunk);
          currentPageFetch++;

          if (printWindow && !printWindow.closed) {
            const msgEl = printWindow.document.getElementById('msg');
            if (msgEl) {
              msgEl.innerText = "Sedang menarik " + filteredDataForPrint.length + " data dari server...";
            }
          }
        }
      }

      if (!filteredDataForPrint || filteredDataForPrint.length === 0) {
        if (!printWindow.closed) {
          printWindow.document.getElementById('msg').innerText = "Data tidak ditemukan atau kosong.";
        }
        setIsLoading(false);
        return;
      }

      if (!printWindow.closed) {
        printWindow.document.getElementById('msg').innerText = "Merakit " + filteredDataForPrint.length + " baris data dan foto... (Browser mungkin agak lag, mohon ditunggu)";
      }

      const titleCabang = printCabang !== "" ? `Cabang ${printCabang}` : "Semua Cabang";

      // Samakan urutan default dengan tabel (Nama A-Z)
      filteredDataForPrint.sort((a, b) =>
        String(trimText(a.namaLengkap) || "").localeCompare(
          String(trimText(b.namaLengkap) || ""),
          "id",
          { numeric: true, sensitivity: "base" },
        ),
      );

      let rowsHtml = "";
      filteredDataForPrint.forEach((item, index) => {
        const nama = trimText(item.namaLengkap) || "-";
        const npa = trimText(item.npaPgri) || "-";
        const jabatan = trimText(item.jabatan);
        const nip = trimText(item.nip);
        const hasNip = nip && nip !== "0";

        let imgTag = "<span class='muted'>-</span>";
        if (item.foto) {
          try {
            const decodedString = atob(item.foto);
            imgTag =
              "<img src='data:image/jpeg;base64," +
              decodedString +
              "' alt='foto' width='52' height='52' decoding='async' style='width:52px; height:52px; object-fit:cover; border-radius:6px; border:1px solid #cbd5e1;'/>";
          } catch (e) {
            imgTag = "<span class='muted'>-</span>";
          }
        }

        const tglLahir = formatDate(item.tanggalLahir);
        const umur = calculateAge(item.tanggalLahir);

        let tglPensiun = "-";
        if (item.prediksiPensiun) {
          try {
            tglPensiun =
              typeof formatRetirementDate === "function"
                ? formatRetirementDate(item.prediksiPensiun)
                : item.prediksiPensiun;
          } catch (e) {
            tglPensiun = item.prediksiPensiun;
          }
        }

        const updateAtStr =
          item.updatedAt && item.updatedAt.length >= 3
            ? `${String(item.updatedAt[2]).padStart(2, "0")}-${String(
                item.updatedAt[1],
              ).padStart(2, "0")}-${item.updatedAt[0]}`
            : "";

        const isActiveMember =
          String(item.statusKeanggotaan || "").trim().toLowerCase() === "aktif";
        const isDaspenVerified =
          item.pesertaDaspen === "Ya" ||
          (filesByNip || []).find(
            (file) => String(file?.nip) === String(item.nip),
          )?.verifikasi === true;
        const locationValid = hasValidCoordinates(
          item.latitude,
          item.longitude,
        );

        rowsHtml +=
          "<tr>" +
          "<td class='center'>" +
          (index + 1) +
          "</td>" +
          "<td class='center'>" +
          "<div>" +
          imgTag +
          "</div>" +
          (updateAtStr
            ? "<div class='muted tiny' style='margin-top:3px; white-space:nowrap;'>Update: " +
              updateAtStr +
              "</div>"
            : "") +
          "</td>" +
          "<td>" +
          "<div class='fw-bold name'>" +
          escapeHtml(nama) +
          "</div>" +
          "<div class='small muted'>NPA " +
          escapeHtml(npa) +
          (jabatan ? " &bull; " + escapeHtml(jabatan) : "") +
          "</div>" +
          "<span class='badge " +
          (hasNip ? "badge-green" : "badge-red") +
          "'>" +
          (hasNip ? "NIP " + escapeHtml(nip) : "Tidak Terdaftar Daspen") +
          "</span>" +
          "</td>" +
          "<td class='small'>" +
          "<div class='fw-semibold text-dark'>" +
          escapeHtml(trimText(item.tempatLahir) || "-") +
          "</div>" +
          "<div>" +
          tglLahir +
          "</div>" +
          "<span class='badge badge-blue'>" +
          escapeHtml(umur) +
          "</span>" +
          "<div class='muted' style='margin-top:3px;'>Pensiun: <span class='fw-semibold text-dark'>" +
          escapeHtml(tglPensiun) +
          "</span></div>" +
          "</td>" +
          "<td class='small'>" +
          "<div class='fw-semibold text-dark'>" +
          escapeHtml(trimText(item.cabang) || "-") +
          "</div>" +
          "<div>" +
          escapeHtml(trimText(item.unitKerja) || "-") +
          "</div>" +
          "<div class='muted'>No. Rekening: <span class='fw-semibold text-dark'>" +
          escapeHtml(trimText(item.nomorRekening) || "-") +
          "</span></div>" +
          "<span class='badge badge-gray'>" +
          escapeHtml(item.pangkatGolongan || "-") +
          "</span>" +
          "</td>" +
          "<td class='center small'>" +
          "<div><span class='badge " +
          (isActiveMember ? "badge-green" : "badge-red") +
          "'>" +
          escapeHtml(item.statusKeanggotaan || "-") +
          "</span></div>" +
          "<div style='margin-top:4px;'><span class='badge " +
          (isDaspenVerified ? "badge-green" : "badge-red") +
          "'>" +
          (isDaspenVerified
            ? "Terdaftar Daspen"
            : "Belum Terdaftar Daspen") +
          "</span></div>" +
          "<div style='margin-top:5px;'>" +
          (locationValid
            ? "<span class='loc'>Lokasi: " +
              formatCoordinate(item.latitude) +
              ", " +
              formatCoordinate(item.longitude) +
              "</span>"
            : "<span class='muted'>Lokasi belum tersedia</span>") +
          "</div>" +
          "</td>" +
          "</tr>";
      });

      const filterInfo = [
        printCabang ? `Cabang: ${printCabang}` : null,
        printUnitKerja ? `Unit Kerja: ${printUnitKerja}` : null,
        printStatus ? `Status: ${printStatus}` : null,
        printKeyword ? `Pencarian: ${printKeyword}` : null,
      ]
        .filter(Boolean)
        .join(" • ");
      const printedAt = new Date().toLocaleString("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });

      const htmlContent = `
        <html>
          <head>
            <meta charset="utf-8" />
            <title>Data Anggota ${escapeHtml(titleCabang)}</title>
            <style>
              @page { size: A4 landscape; margin: 10mm; }
              * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
              body { font-family: Arial, Helvetica, sans-serif; margin: 0; color: #334155; }
              .title { text-align: center; font-size: 22px; font-weight: 800; color: #0f766e; margin: 0 0 4px; }
              .subtitle { text-align: center; font-size: 12px; color: #475569; margin-bottom: 2px; font-weight: 600; }
              .meta { text-align: center; font-size: 10px; color: #64748b; margin-bottom: 10px; }
              table { width: 100%; border-collapse: collapse; table-layout: fixed; }
              thead { display: table-header-group; }
              tr { page-break-inside: avoid; break-inside: avoid; }
              th { background: #0f766e; color: #ffffff; border: 1px solid #0f766e; padding: 7px 6px; font-size: 10px; text-transform: uppercase; letter-spacing: .03em; text-align: center; }
              td { border: 1px solid #cbd5e1; padding: 6px; vertical-align: middle; font-size: 10px; line-height: 1.35; }
              tbody tr:nth-child(even) td { background: #f8fafc; }
              .center { text-align: center; }
              .small { font-size: 10px; }
              .tiny { font-size: 8px; }
              .muted { color: #64748b; }
              .text-dark { color: #0f172a; }
              .fw-bold { font-weight: 800; }
              .fw-semibold { font-weight: 600; }
              .name { font-size: 11px; color: #0f172a; margin-bottom: 2px; }
              .badge { display: inline-block; margin-top: 3px; padding: 1px 6px; border-radius: 999px; font-size: 8.5px; font-weight: 700; border: 1px solid transparent; }
              .badge-green { background: #dcfce7; color: #166534; border-color: #bbf7d0; }
              .badge-red { background: #ffe4e6; color: #9f1239; border-color: #fecdd3; }
              .badge-blue { background: #dbeafe; color: #1d4ed8; border-color: #bfdbfe; }
              .badge-gray { background: #f1f5f9; color: #475569; border-color: #e2e8f0; }
              .loc { color: #0f766e; font-weight: 600; word-break: break-word; }
            </style>
          </head>
          <body>
            <div class="title">Data Anggota ${escapeHtml(titleCabang)}</div>
            <div class="subtitle">Jumlah Anggota: ${filteredDataForPrint.length}</div>
            <div class="meta">${filterInfo ? escapeHtml(filterInfo) + " • " : ""}Dicetak: ${escapeHtml(printedAt)}</div>
            <table>
              <colgroup>
                <col style="width: 4%;" />
                <col style="width: 9%;" />
                <col style="width: 24%;" />
                <col style="width: 17%;" />
                <col style="width: 21%;" />
                <col style="width: 25%;" />
              </colgroup>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Foto</th>
                  <th>Nama</th>
                  <th>Tanggal Lahir</th>
                  <th>Unit Kerja</th>
                  <th>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </body>
        </html>
      `;

      printWindow.document.open();
      printWindow.document.write(htmlContent);
      printWindow.document.close();

      // WAKTU TUNGGU DINAMIS: Karena kita memuat ribuan foto, browser butuh waktu bernafas
      // Delay Minimal 3 detik, ditambah 2 detik tiap kelipatan 1000 data
      const printDelay = Math.max(3000, (filteredDataForPrint.length / 1000) * 2000);

      setTimeout(() => {
        printWindow.focus();
        printWindow.print();
        printWindow.close();
      }, printDelay);

    } catch (error) {
      console.error("Error during print process:", error);
      if (!printWindow.closed) {
        printWindow.document.body.innerHTML = "<h2 style='color:red; font-family:sans-serif; text-align:center; margin-top:20%;'>Terjadi kesalahan: " + error.message + "</h2>";
      }
    } finally {
      setIsLoading(false);
    }
  };

  const resolveSelectedMember = (rowId) =>
    anggotaData.find((item) => String(item.id) === String(rowId)) ||
    selectedRow;

  const handleVerifyUserClick = async (rowId) => {
    const member = resolveSelectedMember(rowId);
    try {
      await GlobalApi.verifyUser(rowId);
      await recordMemberHistory(member, {
        uraian: "Verifikasi Anggota",
        keterangan: "Anggota sudah diverifikasi",
        masuk: member?.cabang || "-",
      });
      toast.success("Anggota berhasil diverifikasi");
      handleClosePopup();
      await fetchDataAnggota(
        currentPage,
        pageSize,
        selectedCabang,
        selectedUnitKerja,
        nama,
        status,
      );
    } catch (error) {
      console.error("Gagal memverifikasi anggota:", error);
      toast.error("Gagal memverifikasi anggota");
    }
  };

  const handleRejectUserClick = async (rowId) => {
    const member = resolveSelectedMember(rowId);
    try {
      await GlobalApi.RejectUser(rowId);
      await recordMemberHistory(member, {
        uraian: "Verifikasi Anggota Ditolak",
        keterangan: "Verifikasi anggota ditolak dan data anggota dihapus",
      });
      toast.success("Verifikasi anggota berhasil ditolak");
      handleClosePopup();
      await fetchDataAnggota(
        currentPage,
        pageSize,
        selectedCabang,
        selectedUnitKerja,
        nama,
        status,
      );
    } catch (error) {
      console.error("Gagal menolak verifikasi anggota:", error);
      toast.error("Gagal menolak verifikasi anggota");
    }
  };

  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden bg-slate-100 text-slate-800">
      <Toaster
        toastOptions={{
          style: {
            marginTop: "4.5rem",
            fontSize: "14px",
            fontWeight: 500,
            padding: "10px 16px",
            borderRadius: "12px",
            boxShadow: "0 12px 30px -8px rgba(15, 118, 110, 0.35)",
            backgroundColor: "#fff",
            color: "#0f172a",
            zIndex: 9999,
          },
          success: {
            style: {
              background: "#fff",
              color: "#0f172a",
            },
          },
          error: {
            style: {
              background: "#fff",
              color: "#0f172a",
            },
          },
        }}
      />
      {isMobile ? <HeaderMobile /> : <HeaderMenu />}
      <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} />

      <div
        className={`w-full transition-all duration-300 ease-in-out ${
          isSidebarOpen ? "md:ml-64 md:w-[calc(100%-16rem)]" : "ml-0"
        }`}
      >
        <main className="w-full px-3 pb-10 pt-16 sm:px-4 md:px-4 md:pt-20 lg:px-4">
          {/* Page Header */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-4 shadow-sm sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-600/20">
                <FaUsers className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  Data Anggota
                </h1>
                <p className="truncate text-xs text-slate-500 sm:text-sm">
                  Kelola dan pantau data anggota PGRI Kabupaten Jepara
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-100 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-700">
                <FaUsers className="h-3 w-3" />
                {totalElements} Anggota
              </span>
              {role && (
                <span className="hidden rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 sm:inline-flex">
                  {role}
                </span>
              )}
            </div>
          </div>

          <FilterSection
            cabang={cabang}
            unitKerja={filteredUnitKerja}
            selectedCabang={selectedCabang}
            selectedUnitKerja={selectedUnitKerja}
            handleCabangChange={handleCabangChange}
            handleUnitKerjaChange={handleUnitKerjaChange}
            handleSearchClick={handleSearchClick}
            handleNamaChange={handleNamaChange}
            nama={nama}
            handleStatusChange={handleStatusChange}
            status={status}
            role={role}
            handlePrint={handlePrint}
            totalElements={totalElements}
            isLoading={isLoading}
            pageSize={pageSize}
            handleSizeChange={handleSizeChange}
          />

          <DataTable
            anggotaData={anggotaData}
            formatDate={formatDate}
            calculateAge={calculateAge}
            handleEditClick={handleEditClick}
            handlePindahCabangUnit={handlePindahCabangUnit}
            formatRetirementDate={formatRetirementDate}
            handleUserClick={handleUserClick}
            fotoBase64={fotoBase64}
            loading={loading}
            currentPage={currentPage}
            pageSize={pageSize}
            filesByNip={filesByNip}
            fetchDataAnggota={fetchDataAnggota}
            selectedCabang={selectedCabang}
            selectedUnitKerja={selectedUnitKerja}
            nama={nama}
            status={status}
          />

          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
            onSizeChange={handleSizeChange}
            pageSize={pageSize}
          />
        </main>
      </div>
      {selectedRow && (
        <PopupDetail
          selectedRow={selectedRow}
          handleClosePopup={handleClosePopup}
          fotoBase64={fotoBase64}
          selectedRowIndex={selectedRowIndex}
          handleVerifyUserClick={handleVerifyUserClick}
          handleRejectUserClick={handleRejectUserClick}
        />
      )}
    </div>
  );
};

const FilterSection = ({
  cabang,
  selectedCabang,
  selectedUnitKerja,
  handleCabangChange,
  handleUnitKerjaChange,
  handleNamaChange,
  nama,
  handleStatusChange,
  status,
  role,
  handlePrint,
  totalElements,
  isLoading,
  pageSize,
  handleSizeChange,
}) => {
  if (role === "USER") return null;

  return (
    <section className="mb-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <FaFilter className="h-3.5 w-3.5" />
          </span>
          Filter &amp; Pencarian
        </div>
        <span className="text-xs text-slate-500">
          Menampilkan{" "}
          <span className="font-bold text-slate-700">{totalElements}</span>{" "}
          anggota
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <DropdownCabang
          label="Cabang"
          options={cabang}
          selectedCabang={selectedCabang}
          handleChange={handleCabangChange}
        />

        <DropdownUnitKerja
          label="Unit Kerja"
          selectedCabang={selectedCabang}
          selectedUnitKerja={selectedUnitKerja}
          handleChange={handleUnitKerjaChange}
        />

        <div className="min-w-0">
          <label
            htmlFor="searchInput"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            <FaSearch className="text-[10px] text-teal-600" />
            Cari Anggota
          </label>
          <div className="relative">
            <FaSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
            <input
              id="searchInput"
              type="text"
              placeholder="Nama, NPA, atau NIP..."
              value={nama}
              onChange={handleNamaChange}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/20"
            />
          </div>
        </div>

        <div className="min-w-0">
          <label
            htmlFor="statusInput"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            <FaUsers className="text-[10px] text-teal-600" />
            Status Anggota
          </label>
          <div className="relative">
            <select
              id="statusInput"
              value={status}
              onChange={handleStatusChange}
              className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-slate-50 px-3 pr-9 text-sm text-slate-700 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/20"
            >
              <option value="Semua">Semua</option>
              <option value="Aktif">Aktif</option>
              <option value="Tidak Aktif">Tidak Aktif</option>
              <option value="Pensiun">Pensiun</option>
              <option value="Meninggal">Meninggal</option>
            </select>
            <FaChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" />
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 sm:text-sm">
          <FaUsers className="text-teal-600" />
          Jumlah Anggota:
          <span className="font-bold text-slate-800">{totalElements}</span>
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label className="whitespace-nowrap text-xs font-semibold text-slate-500">
              Tampilkan
            </label>
            <div className="relative">
              <select
                className="h-10 cursor-pointer appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-3 pr-8 text-sm font-semibold text-slate-700 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/20"
                value={pageSize}
                onChange={(e) => handleSizeChange(Number(e.target.value))}
              >
                <option value={10}>10</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={150}>150</option>
                <option value={200}>200</option>
              </select>
              <FaChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" />
            </div>
          </div>

          <Button
            type="button"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border-0 bg-teal-600 px-5 text-sm font-semibold text-white shadow-sm shadow-teal-600/20 transition hover:bg-teal-700 active:scale-95 disabled:opacity-60"
            onClick={handlePrint}
            disabled={role === "USER" || isLoading}
          >
            {isLoading ? (
              <svg
                className="h-4 w-4 animate-spin text-white"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v8H4z"
                ></path>
              </svg>
            ) : (
              <>
                <FaPrint className="h-3.5 w-3.5" />
                Cetak
              </>
            )}
          </Button>
        </div>
      </div>
    </section>
  );
};

const DropdownCabang = ({ label, options, selectedCabang, handleChange }) => {
  const [query, setQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [filterQuery, setFilterQuery] = useState("");
  const [isDisabled, setIsDisabled] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const roleFromSession = sessionStorage.getItem("role");
    const cabangFromSession = sessionStorage.getItem("cabang") || "";

    if (roleFromSession === "ADMIN") {
      setIsDisabled(true);
      setQuery(cabangFromSession);
      handleChange(cabangFromSession);
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const filteredOptions = options.filter((option) =>
    option.kecamatan.toLowerCase().includes(filterQuery.toLowerCase()),
  );

  useEffect(() => {
    if (!isDisabled) {
      setQuery(selectedCabang);
    }
  }, [selectedCabang]);

  return (
    <div className="relative w-full" ref={dropdownRef}>
      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
        <FaBuilding className="text-[10px] text-teal-600" />
        {label}
      </label>
      <div className="relative">
        <input
          type="text"
          className={`h-10 w-full cursor-pointer rounded-xl border border-slate-200 px-3 pr-9 text-sm outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/20 ${
            isDisabled
              ? "cursor-not-allowed bg-slate-100 text-slate-500"
              : "bg-slate-50 text-slate-700"
          }`}
          placeholder={`Pilih ${label}`}
          value={isDisabled ? sessionStorage.getItem("cabang") : query}
          readOnly
          onFocus={() => {
            if (!isDisabled) {
              setQuery("");
              setShowDropdown(true);
              setFilterQuery("");
            }
          }}
          onClick={() => {
            if (!isDisabled) {
              setShowDropdown(true);
            }
          }}
          disabled={isDisabled}
        />
        <FaChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" />
      </div>

      {showDropdown && !isDisabled && (
        <div className="absolute left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="border-b border-slate-100 p-2">
            <div className="relative">
              <FaSearch className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" />
              <input
                type="text"
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2 text-sm text-slate-700 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/20"
                placeholder={`Filter ${label}`}
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                autoFocus
              />
            </div>
          </div>
          <ul className="max-h-56 overflow-y-auto py-1 text-sm">
            <li
              key="default-option"
              className="cursor-pointer px-3 py-2 font-medium text-slate-500 transition hover:bg-slate-50"
              onClick={() => {
                setQuery("");
                handleChange("");
                setShowDropdown(false);
                setFilterQuery("");
              }}
            >
              Pilih Cabang
            </li>

            {filteredOptions.length > 0 ? (
              filteredOptions
                .sort((a, b) => a.kecamatan.localeCompare(b.kecamatan, "id"))
                .map((item) => (
                  <li
                    key={item.idKecamatan}
                    className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-slate-700 transition hover:bg-teal-50 hover:text-teal-700 ${
                      selectedCabang === item.kecamatan
                        ? "bg-teal-50 font-semibold text-teal-700"
                        : ""
                    }`}
                    onClick={() => {
                      setQuery(item.kecamatan);
                      handleChange(item.kecamatan);
                      setShowDropdown(false);
                      setFilterQuery("");
                    }}
                  >
                    <span className="truncate">{item.kecamatan}</span>
                    {selectedCabang === item.kecamatan && (
                      <FaCheck className="shrink-0 text-[10px] text-teal-600" />
                    )}
                  </li>
                ))
            ) : (
              <li className="px-3 py-3 text-center text-xs text-slate-400">
                Tidak ditemukan
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
};

const DropdownUnitKerja = ({
  label,
  selectedCabang,
  selectedUnitKerja,
  handleChange,
}) => {
  const [query, setQuery] = React.useState(selectedUnitKerja || "");
  const [showDropdown, setShowDropdown] = React.useState(false);
  const [filterQuery, setFilterQuery] = React.useState("");
  const [unitKerja, setUnitKerja] = React.useState([]);
  const dropdownRef = React.useRef(null);

  React.useEffect(() => {
    const fetchUnitKerja = async () => {
      try {
        const response = await GlobalApi.getUnitKerja();
        setUnitKerja(response.data);
      } catch (error) {
        console.error("Error fetching unit kerja:", error);
      }
    };

    fetchUnitKerja();
  }, []);

  const filteredOptions = unitKerja
    .filter((option) =>
      selectedCabang
        ? option.cabang.trim().toLowerCase() ===
        selectedCabang.trim().toLowerCase()
        : true,
    )
    .filter((option) =>
      option.unitKerja.toLowerCase().includes(filterQuery.toLowerCase()),
    );

  const handleOptionSelect = (item) => {
    setQuery(item.unitKerja || "");
    setShowDropdown(false);
    handleChange(item.unitKerja || "");
  };

  React.useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  React.useEffect(() => {
    setQuery("");
  }, [selectedCabang]);

  return (
    <div className="relative w-full" ref={dropdownRef}>
      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
        <FaBriefcase className="text-[10px] text-teal-600" />
        {label}
      </label>
      <div className="relative">
        <input
          type="text"
          className={`h-10 w-full cursor-pointer rounded-xl border border-slate-200 px-3 pr-9 text-sm outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/20 ${
            !selectedCabang
              ? "cursor-not-allowed bg-slate-100 text-slate-400"
              : "bg-slate-50 text-slate-700"
          }`}
          placeholder={
            !selectedCabang
              ? "Pilih cabang terlebih dahulu"
              : `Pilih ${label}`
          }
          value={query}
          readOnly
          onFocus={() => {
            if (selectedCabang) {
              setFilterQuery("");
              setShowDropdown(true);
            }
          }}
          onClick={() => {
            if (selectedCabang) {
              setShowDropdown(true);
            }
          }}
          disabled={!selectedCabang}
        />
        <FaChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" />
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <ul className="max-h-56 overflow-y-auto py-1 text-sm">
            {unitKerja.length === 0 ? (
              <li className="px-3 py-3 text-center text-xs text-slate-400">
                Loading...
              </li>
            ) : (
              <>
                <li className="border-b border-slate-100 p-2">
                  <div className="relative">
                    <FaSearch className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" />
                    <input
                      type="text"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2 text-sm text-slate-700 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/20"
                      placeholder={`Filter ${label}`}
                      value={filterQuery}
                      onChange={(e) => setFilterQuery(e.target.value)}
                      autoFocus
                    />
                  </div>
                </li>
                <li
                  className="cursor-pointer px-3 py-2 font-medium text-slate-500 transition hover:bg-slate-50"
                  onClick={() => handleOptionSelect({ unitKerja: "" })}
                >
                  Pilih Unit Kerja
                </li>
                {filteredOptions
                  .sort((a, b) => a.unitKerja.localeCompare(b.unitKerja, "id"))
                  .map((item) => (
                    <li
                      key={item.id}
                      className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-slate-700 transition hover:bg-teal-50 hover:text-teal-700 ${
                        query === item.unitKerja
                          ? "bg-teal-50 font-semibold text-teal-700"
                          : ""
                      }`}
                      onClick={() => handleOptionSelect(item)}
                    >
                      <span className="truncate">{item.unitKerja}</span>
                      {query === item.unitKerja && (
                        <FaCheck className="shrink-0 text-[10px] text-teal-600" />
                      )}
                    </li>
                  ))}
              </>
            )}
          </ul>
        </div>
      )}
    </div>
  );
};

const DataTable = ({
  anggotaData,
  formatDate,
  calculateAge,
  formatRetirementDate,
  fotoBase64,
  currentPage,
  pageSize,
  handleEditClick,
  handlePindahCabangUnit,
  loading,
  filesByNip,
  fetchDataAnggota,
  selectedCabang,
  selectedUnitKerja,
  nama,
  status,
}) => {
  const currentPageNumber = Number(currentPage) || 0;
  const pageSizeNumber = Number(pageSize) || 20;
  const [expandedRow, setExpandedRow] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const [isPopupVisible, setIsPopupVisible] = useState(false);
  const [isPopupDaspen, setIsPopupDaspen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentItem, setCurrentItem] = useState(null);
  const [popupVisibleKeluar, setPopupVisibleKeluar] = useState(false);
  const [popupVisible, setPopupVisible] = useState(false);
  const [popupVisibleAktifasi, setPopupVisibleAktifasi] = useState(false);
  const [kategoriDaspen, setKategoriDaspen] = useState("");
  const [daspenData, setDaspenData] = useState(null);
  const [isKategoriChanged, setIsKategoriChanged] = useState(false);
  const [loadingButton, setLoadingButton] = useState(false);
  const [loadingCancel, setLoadingCancel] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [previousKategoriDaspen, setPreviousKategoriDaspen] =
    useState(kategoriDaspen);
  const profileImageUrl = "/profile.png";
  const [zoomedImage, setZoomedImage] = useState(null);
  const router = useRouter();
  const [keteranganKeluar, setKeteranganKeluar] = useState("");
  
  const handleOpenPopup = () => {
    setIsPopupVisible(true);
  };

  const handleClosePopup = () => {
    setIsPopupVisible(false);
  };

  const handleConfirmChange = async () => {
    const anggotaId = sessionStorage.getItem("anggotaId");

    if (anggotaId) {
      try {
        const userData = await GlobalApi.getUserById(anggotaId);

        if (userData) {
          const formData = new FormData();
          formData.append("kategoriDaspen", kategoriDaspen);

          const response = await GlobalApi.updateUserById(anggotaId, formData);

          await recordMemberHistory(
            { ...userData, kategoriDaspen },
            {
              uraian: "Edit Kategori Daspen",
              keterangan: `Kategori Daspen diubah dari ${
                previousKategoriDaspen || userData.kategoriDaspen || "-"
              } menjadi ${kategoriDaspen || "-"}`,
            },
          );

          setDaspenData(response);
          setIsKategoriChanged(false);
          setIsPopupDaspen(false);

          toast.success(
            <div className="flex flex-col items-center space-y-4">
              <div className="animate-bounce">
                <FaCheckCircle className="text-green-500 text-5xl" />
              </div>
              <h4 className="text-xl font-bold text-green-800">Berhasil!</h4>
              <div className="text-green-800 text-center">
                Kategori Daspen Berhasil Diupdate!
              </div>
            </div>,
            {
              icon: null,
              duration: 3000,
              style: {
                background: "rgb(220, 252, 231)",
                borderRadius: "0.5rem",
                padding: "2rem",
                width: "24rem",
                maxWidth: "90%",
                boxShadow:
                  "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
                position: "relative",
                zIndex: 50,
              },
              closeButton: true,
              closeOnClick: true,
            },
          );
        } else {
          // console.log("Data pengguna tidak ditemukan.");
        }
      } catch (error) {
        console.error("Terjadi kesalahan:", error);
        toast.error(
          <div className="flex flex-col items-center space-y-4">
            <div className="animate-bounce">
              <FaExclamationCircle className="text-red-500 text-5xl" />
            </div>
            <h4 className="text-xl font-bold text-red-800">Gagal!</h4>
            <div className="text-red-800 text-center">
              Gagal memperbarui data. Periksa kembali input.
            </div>
          </div>,
          {
            icon: null,
            duration: 3000,
            style: {
              background: "rgb(254, 226, 226)",
              borderRadius: "0.5rem",
              padding: "2rem",
              width: "24rem",
              maxWidth: "90%",
              boxShadow:
                "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
              position: "relative",
              zIndex: 50,
            },
            closeButton: true,
            closeOnClick: true,
          },
        );
      }
    } else {
      // console.log("Anggota ID tidak ditemukan di sessionStorage");
    }
  };

  const handleDataDaspen = async () => {
    const anggotaId = sessionStorage.getItem("anggotaId");
    if (anggotaId) {
      try {
        const response = await GlobalApi.getUserById(anggotaId);

        if (response) {
          setKategoriDaspen(response.kategoriDaspen || "Tidak tersedia");
          setPreviousKategoriDaspen(
            response.kategoriDaspen || "Tidak tersedia",
          );

          const nip = response.nip?.trim();

          if (nip) {
            const fileResponse = await GlobalApi.getFileByNip(nip);

            if (fileResponse) {
              setDaspenData(fileResponse);
              setIsPopupDaspen(true);
            } else {
              // console.log("File tidak ditemukan untuk NIP:", nip);
            }
          } else {
            toast.error(
              <div className="flex flex-col items-center space-y-4">
                <div className="animate-bounce">
                  <FaExclamationCircle className="text-red-500 text-5xl" />
                </div>
                <h4 className="text-xl font-bold text-red-800">Gagal!</h4>
                <div className="text-red-800 text-center">
                  Data Sinkron tidak ada. Silahkan hubungi admin!
                </div>
              </div>,
              {
                icon: null,
                duration: 3000,
                style: {
                  background: "rgb(254, 226, 226)",
                  borderRadius: "0.5rem",
                  padding: "2rem",
                  width: "24rem",
                  maxWidth: "90%",
                  boxShadow:
                    "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
                  position: "relative",
                  zIndex: 50,
                },
                closeButton: true,
                closeOnClick: true,
              },
            );
          }
        } else {
          // console.log("Data anggota tidak ditemukan");
        }
      } catch (error) {
        console.error("Error fetching data:", error);
        toast.error(
          <div className="flex flex-col items-center space-y-4">
            <div className="animate-bounce">
              <FaExclamationCircle className="text-red-500 text-5xl" />
            </div>
            <h4 className="text-xl font-bold text-red-800">Gagal!</h4>
            <div className="text-red-800 text-center">
              Data Sinkron tidak ada. Silahkan hubungi admin!
            </div>
          </div>,
          {
            icon: null,
            duration: 3000,
            style: {
              background: "rgb(254, 226, 226)",
              borderRadius: "0.5rem",
              padding: "2rem",
              width: "24rem",
              maxWidth: "90%",
              boxShadow:
                "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
              position: "relative",
              zIndex: 50,
            },
            closeButton: true,
            closeOnClick: true,
          },
        );
      }
    } else {
      // console.log("Anggota ID tidak ditemukan di sessionStorage");
    }
  };

  const handlePensiunAnggota = async () => {
    try {
      const anggotaId = sessionStorage.getItem("anggotaId");
      if (!anggotaId) {
        throw new Error("ID anggota tidak ditemukan");
      }

      const member = await getMemberForHistory(anggotaId);
      await GlobalApi.pensiunAnggota(anggotaId);
      await recordMemberHistory(member, {
        uraian: "Pensiun Anggota",
        keluar: member?.cabang || "-",
        keterangan: "Status anggota diubah menjadi Pensiun",
      });
      setPopupVisible(false);
      toast.success(
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-bounce">
            <FaCheckCircle className="text-green-500 text-5xl" />
          </div>
          <h4 className="text-xl font-bold text-green-800">Berhasil!</h4>
          <div className="text-green-800 text-center">
            Anggota berhasil dipensiunkan.
          </div>
        </div>,
        {
          icon: null,
          duration: 3000,
          style: {
            background: "rgb(220, 252, 231)",
            borderRadius: "0.5rem",
            padding: "2rem",
            width: "24rem",
            maxWidth: "90%",
            boxShadow:
              "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
            position: "relative",
            zIndex: 50,
          },
          closeButton: true,
          closeOnClick: true,
        },
      );
      setTimeout(() => {
        window.location.reload();
      }, 3000);
    } catch (error) {
      toast.error(
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-bounce">
            <FaExclamationCircle className="text-red-500 text-5xl" />
          </div>
          <h4 className="text-xl font-bold text-red-800">Gagal!</h4>
          <div className="text-red-800 text-center">
            Gagal pensiunkan anggota.
          </div>
        </div>,
        {
          icon: null,
          duration: 3000,
          style: {
            background: "rgb(254, 226, 226)",
            borderRadius: "0.5rem",
            padding: "2rem",
            width: "24rem",
            maxWidth: "90%",
            boxShadow:
              "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
            position: "relative",
            zIndex: 50,
          },
          closeButton: true,
          closeOnClick: true,
        },
      );
      setTimeout(() => {
        window.location.reload();
      }, 3000);
    }
  };

  const handleKategoriChange = (e) => {
    setPreviousKategoriDaspen(kategoriDaspen);

    setKategoriDaspen(e.target.value);
    setIsKategoriChanged(true);
  };

  const handleKeluarAnggota = async () => {
  try {
    const anggotaId = sessionStorage.getItem("anggotaId");

    if (!anggotaId) {
      toast.error("ID anggota tidak ditemukan");
      return;
    }

    if (!keteranganKeluar.trim()) {
      toast.error("Keterangan wajib diisi!");
      return;
    }

    const catatanKeluar = keteranganKeluar.trim();
    const member = await getMemberForHistory(anggotaId);
    const result = await GlobalApi.keluarAnggota(
      anggotaId,
      catatanKeluar
    );

    await recordMemberHistory(member, {
      uraian: "Keluar Anggota",
      keluar: member?.cabang || "-",
      keterangan: catatanKeluar,
    });

    toast.success("Anggota berhasil keluar");

    setKeteranganKeluar("");
    setPopupVisibleKeluar(false);

    setTimeout(() => {
      window.location.reload();
    }, 1500);

  } catch (error) {
    console.error("Gagal Menghapus Data:", error);
    toast.error("Gagal mengeluarkan anggota");
  }
};

  const handleDeleteClick = async () => {
    try {
      const anggotaId = sessionStorage.getItem("anggotaId");

      if (!anggotaId) {
        toast.error(
          <div className="flex flex-col items-center space-y-4">
            <div className="animate-bounce">
              <FaExclamationCircle className="text-red-500 text-5xl" />
            </div>
            <h4 className="text-xl font-bold text-red-800">Gagal!</h4>
            <div className="text-red-800 text-center">
              ID anggota tidak ditemukan.
            </div>
          </div>,
          {
            icon: null,
            duration: 3000,
            style: {
              background: "rgb(254, 226, 226)",
              borderRadius: "0.5rem",
              padding: "2rem",
              width: "24rem",
              maxWidth: "90%",
              boxShadow:
                "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
              position: "relative",
              zIndex: 50,
            },
            closeButton: true,
            closeOnClick: true,
          },
        );
        return;
      }

      const member = await getMemberForHistory(anggotaId);
      const result = await GlobalApi.deleteUser(anggotaId);

      await recordMemberHistory(member, {
        uraian: "Hapus Data Anggota",
        keterangan: "Data anggota dihapus dari data anggota",
      });

      toast.success(
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-bounce">
            <FaCheckCircle className="text-green-500 text-5xl" />
          </div>
          <h4 className="text-xl font-bold text-green-800">Berhasil!</h4>
          <div className="text-green-800 text-center">
            Data Anggota Berhasil Dihapus!
          </div>
        </div>,
        {
          icon: null,
          duration: 3000,
          style: {
            background: "rgb(220, 252, 231)",
            borderRadius: "0.5rem",
            padding: "2rem",
            width: "24rem",
            maxWidth: "90%",
            boxShadow:
              "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
            position: "relative",
            zIndex: 50,
          },
          closeButton: true,
          closeOnClick: true,
        },
      );

      setTimeout(() => {
        window.location.reload();
      }, 2000);

      setTimeout(() => {
        setIsPopupVisible(false);
      }, 2000);
    } catch (error) {
      console.error("Gagal Menghapus Data:", error);
      toast.error(
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-bounce">
            <FaExclamationCircle className="text-red-500 text-5xl" />
          </div>
          <h4 className="text-xl font-bold text-red-800">Gagal!</h4>
          <div className="text-red-800 text-center">
            Gagal pensiunkan anggota.
          </div>
        </div>,
        {
          icon: null,
          duration: 3000,
          style: {
            background: "rgb(254, 226, 226)",
            borderRadius: "0.5rem",
            padding: "2rem",
            width: "24rem",
            maxWidth: "90%",
            boxShadow:
              "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
            position: "relative",
            zIndex: 50,
          },
          closeButton: true,
          closeOnClick: true,
        },
      );
    }
  };

  const handleSync = async () => {
    try {
      setLoadingButton(true);

      const userId = sessionStorage.getItem("anggotaId");
      if (!userId) {
        toast.error("User ID tidak ditemukan!");
        return;
      }

      const userData = await GlobalApi.getUserById(userId);
      const nip = userData?.nip?.trim();
      if (!nip) {
        toast.error("NIP tidak ditemukan!");
        return;
      }

      // Sinkronisasi menggunakan NIP dengan data sinkronisasi di server.
      const response = await GlobalApi.updateRegisUser(userId, {});
      const message = typeof response === "string" ? response.trim() : "";
      const isAlreadySynced =
        Boolean(message) && /sudah\s*tersingkronisasi/i.test(message);
      if (isAlreadySynced) {
        toast(message);
      } else {
        toast.success(message || "Data berhasil disinkronkan!");
      }

      // Ambil ulang data terbaru agar popup & tabel langsung terbarui
      const [updatedUser, updatedFile] = await Promise.all([
        GlobalApi.getUserById(userId),
        GlobalApi.getFileByNip(nip),
      ]);

      if (updatedUser) {
        setKategoriDaspen(updatedUser.kategoriDaspen || "Tidak tersedia");
      }
      if (updatedFile) {
        setDaspenData(updatedFile);
      }

      if (!isAlreadySynced) {
        await recordMemberHistory(updatedUser || userData, {
          uraian: "Sinkronisasi Daspen",
          keterangan: "Data anggota disinkronkan dengan data Daspen",
        });
      }

      await fetchDataAnggota(
        currentPage,
        pageSize,
        selectedCabang,
        selectedUnitKerja,
        nama,
        status,
      );
    } catch (error) {
      toast.error(
        error?.response?.data ||
          error?.message ||
          "Terjadi kesalahan saat sinkronisasi. NIP tidak sesuai dengan data sinkronisasi.",
      );
    } finally {
      setLoadingButton(false);
    }
  };

  const handleCancelSync = () => {
    const userId = sessionStorage.getItem("anggotaId");
    if (!userId) {
      toast.error("User ID tidak ditemukan!");
      return;
    }
    setCancelConfirmOpen(true);
  };

  const closeCancelConfirm = () => {
    if (loadingCancel) return;
    setCancelConfirmOpen(false);
  };

  const confirmCancelSync = async () => {
    const userId = sessionStorage.getItem("anggotaId");
    if (!userId) {
      toast.error("User ID tidak ditemukan!");
      setCancelConfirmOpen(false);
      return;
    }

    try {
      setLoadingCancel(true);

      const userData = await GlobalApi.getUserById(userId);
      const nip = userData?.nip?.trim();
      if (!nip) {
        toast.error("NIP tidak ditemukan!");
        return;
      }

      const response = await GlobalApi.cancelRegisUser(userId);
      toast.success(
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <FaCheckCircle className="h-4 w-4" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-sm font-semibold text-slate-900">
              {typeof response === "string" && response.trim()
                ? response
                : "Sinkronisasi Daspen berhasil dibatalkan"}
            </span>
            <span className="mt-0.5 text-xs font-normal text-slate-500">
              Status anggota kini Belum Terdaftar Daspen.
            </span>
          </span>
        </div>,
        { duration: 4000 },
      );

      // Ambil ulang data terbaru agar popup & tabel langsung terbarui
      const [updatedUser, updatedFile] = await Promise.all([
        GlobalApi.getUserById(userId),
        GlobalApi.getFileByNip(nip),
      ]);

      setKategoriDaspen(updatedUser?.kategoriDaspen || "Tidak tersedia");
      if (updatedFile) {
        setDaspenData(updatedFile);
      } else {
        setIsPopupDaspen(false);
      }

      await recordMemberHistory(updatedUser || userData, {
        uraian: "Batalkan Sinkronisasi Daspen",
        keterangan:
          "Sinkronisasi Daspen dibatalkan; status anggota menjadi Belum Terdaftar Daspen",
      });

      await fetchDataAnggota(
        currentPage,
        pageSize,
        selectedCabang,
        selectedUnitKerja,
        nama,
        status,
      );
    } catch (error) {
      const message = error?.response?.data;
      toast.error(
        (typeof message === "string" && message.trim()) ||
          error?.message ||
          "Gagal membatalkan sinkronisasi Daspen.",
      );
    } finally {
      setLoadingCancel(false);
      setCancelConfirmOpen(false);
    }
  };

  useEffect(() => {
    if (!cancelConfirmOpen) return undefined;
    const handleCancelKey = (event) => {
      if (event.key === "Escape" && !loadingCancel) {
        setCancelConfirmOpen(false);
      }
    };
    window.addEventListener("keydown", handleCancelKey);
    return () => window.removeEventListener("keydown", handleCancelKey);
  }, [cancelConfirmOpen, loadingCancel]);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 1024);
    };

    handleResize();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  const toggleExpandRow = (index) => {
    setExpandedRow(expandedRow === index ? null : index);
  };

  const openModal = (item) => {
    setCurrentItem(item);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setCurrentItem(null);
    sessionStorage.removeItem("anggotaId");
  };

  const handlePopupKeluar = () => {
    setPopupVisibleKeluar(true);
  };

  const handlePopup = () => {
    setPopupVisible(true);
  };

  const closePopup = () => {
    setIsPopupDaspen(false);
    setCancelConfirmOpen(false);
  };

  const updateAktivasiUser = async () => {
    try {
      const anggotaId = sessionStorage.getItem("anggotaId");
      // console.log(anggotaId);

      const member = await getMemberForHistory(anggotaId);
      const response = await GlobalApi.activasiUser(anggotaId);
      await recordMemberHistory(member, {
        uraian: "Aktivasi Anggota",
        keterangan: "Status keanggotaan diaktifkan menjadi Aktif",
      });
      toast.success(
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-bounce">
            <FaCheckCircle className="text-green-500 text-5xl" />
          </div>
          <h4 className="text-xl font-bold text-green-800">Berhasil!</h4>
          <div className="text-green-800 text-center">
            Anggota Berhasil Diaktifkan.
          </div>
        </div>,
        {
          icon: null,
          duration: 3000,
          style: {
            background: "rgb(220, 252, 231)",
            borderRadius: "0.5rem",
            padding: "2rem",
            width: "24rem",
            maxWidth: "90%",
            boxShadow:
              "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
            position: "relative",
            zIndex: 50,
          },
          closeButton: true,
          closeOnClick: true,
        },
      );
      setTimeout(() => {
        window.location.reload();
      }, 4000);
    } catch (error) {
      console.error("Error fetching cabang:", error);
      toast.error(
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-bounce">
            <FaExclamationCircle className="text-red-500 text-5xl" />
          </div>
          <h4 className="text-xl font-bold text-red-800">Gagal!</h4>
          <div className="text-red-800 text-center">
            Anggota Gagal Diaktifkan.
          </div>
        </div>,
        {
          icon: null,
          duration: 3000,
          style: {
            background: "rgb(254, 226, 226)",
            borderRadius: "0.5rem",
            padding: "2rem",
            width: "24rem",
            maxWidth: "90%",
            boxShadow:
              "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
            position: "relative",
            zIndex: 50,
          },
          closeButton: true,
          closeOnClick: true,
        },
      );
    }
  };

  const handleCancelKeluar = () => {
    setPopupVisibleKeluar(false);
    setPopupVisible(false);
  };

  const handlePopupAktivasi = () => {
    setPopupVisibleAktifasi(true);
  };

  const handleCancelKeluarAktivasi = () => {
    setPopupVisibleAktifasi(false);
  };

  const handleDetailAnggota = () => {
    router.push("/anggota/detail-anggota");
  };

  const handleDetailHistory = (npa) => {
    if (npa) {
      sessionStorage.setItem("npaDetailHistory", npa);
    } else {
      sessionStorage.removeItem("npaDetailHistory");
    }
    router.push(
      npa
        ? `/history-data/detail?npa=${encodeURIComponent(npa)}`
        : "/history-data/detail",
    );
  };

  const [sortConfig, setSortConfig] = useState({
    key: "nama",
    direction: "asc",
  });

  const getSortValue = (item, key) => {
    switch (key) {
      case "nama":
        return trimText(item.namaLengkap).toLowerCase();
      case "tanggalLahir": {
        if (Array.isArray(item.tanggalLahir) && item.tanggalLahir.length >= 3) {
          const [year, month, day] = item.tanggalLahir.map(Number);
          return year * 10000 + month * 100 + day;
        }
        if (item.tanggalLahir) {
          const time = new Date(item.tanggalLahir).getTime();
          return Number.isNaN(time) ? 0 : time;
        }
        return 0;
      }
      case "unitKerja":
        return `${item.cabang || ""} ${item.unitKerja || ""}`.trim().toLowerCase();
      case "keterangan":
        return `${item.statusKeanggotaan || ""} ${item.pesertaDaspen || ""}`
          .trim()
          .toLowerCase();
      default:
        return "";
    }
  };

  const sortedRows = useMemo(() => {
    const rows = (anggotaData || []).map((item, originalIndex) => ({
      item,
      originalIndex,
    }));
    if (!sortConfig.key || !sortConfig.direction) return rows;
    const factor = sortConfig.direction === "desc" ? -1 : 1;
    return rows.sort((a, b) => {
      const valueA = getSortValue(a.item, sortConfig.key);
      const valueB = getSortValue(b.item, sortConfig.key);
      if (typeof valueA === "number" && typeof valueB === "number") {
        return (valueA - valueB) * factor;
      }
      return (
        String(valueA).localeCompare(String(valueB), "id", {
          numeric: true,
          sensitivity: "base",
        }) * factor
      );
    });
  }, [anggotaData, sortConfig]);

  const handleSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key !== key) return { key, direction: "asc" };
      if (prev.direction === "asc") return { key, direction: "desc" };
      return { key: "nama", direction: "asc" };
    });
  };

  const renderSortIcon = (key) => {
    if (sortConfig.key !== key || !sortConfig.direction) {
      return <FaSort className="text-[10px] text-white/70" />;
    }
    return sortConfig.direction === "asc" ? (
      <FaSortUp className="text-[11px] text-white" />
    ) : (
      <FaSortDown className="text-[11px] text-white" />
    );
  };

  const SortableHeader = ({ label, sortKey }) => (
    <button
      type="button"
      onClick={() => handleSort(sortKey)}
      title={`Urutkan ${label} ${
        sortConfig.key === sortKey && sortConfig.direction === "asc"
          ? "menurun (Z-A / terbaru)"
          : "menaik (A-Z / terlama)"
      }`}
      className="inline-flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/95 transition hover:text-white"
    >
      <span>{label}</span>
      {renderSortIcon(sortKey)}
    </button>
  );

  const handleSortSelect = (value) => {
    if (!value) {
      setSortConfig({ key: "nama", direction: "asc" });
      return;
    }
    const [key, direction] = value.split(":");
    setSortConfig({ key, direction });
  };

  return (
    <div className="w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-3 py-2 lg:hidden">
        <span className="text-[11px] font-semibold text-slate-500">Urutkan</span>
        <select
          value={`${sortConfig.key || "nama"}:${sortConfig.direction || "asc"}`}
          onChange={(e) => handleSortSelect(e.target.value)}
          aria-label="Urutkan data anggota"
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
        >
          <option value="nama:asc">Nama A-Z</option>
          <option value="nama:desc">Nama Z-A</option>
          <option value="tanggalLahir:asc">Tanggal Lahir Terlama</option>
          <option value="tanggalLahir:desc">Tanggal Lahir Terbaru</option>
          <option value="unitKerja:asc">Unit Kerja A-Z</option>
          <option value="unitKerja:desc">Unit Kerja Z-A</option>
          <option value="keterangan:asc">Keterangan A-Z</option>
          <option value="keterangan:desc">Keterangan Z-A</option>
        </select>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-full border-collapse bg-white text-left text-sm text-slate-700">
          <thead className="bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600">
            <tr>
            <th className="whitespace-nowrap px-3 py-4 text-center text-[11px] font-bold uppercase tracking-wider text-white/95 md:px-4">
              <div className="flex justify-between items-center">
                <span>No</span>
              </div>
            </th>
            <th className="whitespace-nowrap px-3 py-4 text-center text-[11px] font-bold uppercase tracking-wider text-white/95 md:px-4">
              <div className="text-center">
                <span>Foto</span>
              </div>
            </th>
            <th className="whitespace-nowrap px-3 py-4 text-center text-[11px] font-bold uppercase tracking-wider text-white/95 md:px-4">
              <div className="text-center">
                <SortableHeader label="Nama" sortKey="nama" />
              </div>
            </th>
            <th className="hidden whitespace-nowrap px-3 py-4 text-center text-[11px] font-bold uppercase tracking-wider text-white/95 lg:table-cell md:px-4">
              <div className="text-center">
                <SortableHeader label="Tanggal Lahir" sortKey="tanggalLahir" />
              </div>
            </th>
            <th className="hidden whitespace-nowrap px-3 py-4 text-center text-[11px] font-bold uppercase tracking-wider text-white/95 lg:table-cell md:px-4">
              <div className="text-center">
                <SortableHeader label="Unit Kerja" sortKey="unitKerja" />
              </div>
            </th>
            <th className="hidden whitespace-nowrap px-3 py-4 text-center text-[11px] font-bold uppercase tracking-wider text-white/95 lg:table-cell md:px-4">
              <div className="text-center">
                <SortableHeader label="Keterangan" sortKey="keterangan" />
              </div>
            </th>
            <th className="hidden whitespace-nowrap px-3 py-4 text-center text-[11px] font-bold uppercase tracking-wider text-white/95 lg:table-cell md:px-4">
              <div className="text-center">
                <span>Aksi</span>
              </div>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <tr>
              <td colSpan={isMobile ? 3 : 7} className="px-4 py-16">
                <div className="flex flex-col items-center justify-center gap-3">
                  <ClipLoader color="#0d9488" size={42} />
                  <span className="text-xs font-medium text-slate-400">
                    Memuat data anggota...
                  </span>
                </div>
              </td>
            </tr>
          ) : anggotaData.length === 0 ? (
            <tr>
              <td
                colSpan={isMobile ? 3 : 7}
                className="px-4 py-16 text-center"
              >
                <div className="flex flex-col items-center gap-3 text-slate-400">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100">
                    <FaUsers className="h-6 w-6 text-slate-400" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-600">
                      Tidak Ada Anggota
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Coba ubah filter atau kata kunci pencarian.
                    </p>
                  </div>
                </div>
              </td>
            </tr>
          ) : (
            (sortedRows || []).map(({ item, originalIndex }, index) => {
              const nomorUrut = currentPageNumber * pageSizeNumber + index + 1;
              const updatedAtText =
                item.updatedAt && item.updatedAt.length >= 3
                  ? `Update: ${String(item.updatedAt[2]).padStart(2, "0")}-${String(
                      item.updatedAt[1],
                    ).padStart(2, "0")}-${item.updatedAt[0]}`
                  : "";
              const locationValid = hasValidCoordinates(
                item.latitude,
                item.longitude,
              );
              const mapsUrl = locationValid
                ? `https://www.google.com/maps?q=${item.latitude},${item.longitude}`
                : null;
              const waNumber = cleanPhoneNumber(item.nomorHp);
              const isActiveMember =
                String(item.statusKeanggotaan || "").trim().toLowerCase() ===
                "aktif";
              const photoSrc = fotoBase64[originalIndex]
                ? `data:image/jpeg;base64,${fotoBase64[originalIndex]}`
                : profileImageUrl;
              const openPhotoPreview = () =>
                setZoomedImage({
                  src: photoSrc,
                  name: trimText(item.namaLengkap) || "-",
                });

              return (
                <React.Fragment key={item.id}>
                  <tr className="text-sm transition-colors hover:bg-teal-50/40">
                    <td className="px-4 py-3.5 text-center align-middle text-xs font-bold text-slate-400">
                      <div className="flex flex-col items-center gap-1.5">
                        <span>{nomorUrut}</span>
                        {isMobile && (
                          <button
                            type="button"
                            onClick={() => toggleExpandRow(originalIndex)}
                            aria-expanded={expandedRow === originalIndex}
                            aria-label={
                              expandedRow === originalIndex
                                ? "Tutup detail anggota"
                                : "Lihat detail anggota"
                            }
                            className="flex h-7 w-7 items-center justify-center rounded-full border border-teal-200 bg-teal-50 text-[10px] text-teal-700 transition hover:bg-teal-100 active:scale-95"
                          >
                            {expandedRow === originalIndex ? (
                              <FaMinus />
                            ) : (
                              <FaPlus />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                    {isMobile ? (
                      <td className="px-3 py-3 align-middle">
                        <div className="flex flex-col items-center gap-1.5">
                          <button
                            type="button"
                            onClick={openPhotoPreview}
                            className="mx-auto flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-sm transition hover:ring-2 hover:ring-teal-300"
                            aria-label="Perbesar foto anggota"
                          >
                            <Image
                              src={photoSrc}
                              width={56}
                              height={56}
                              alt="Anggota Foto"
                              className="h-full w-full object-cover"
                              unoptimized={true}
                            />
                          </button>
                          {updatedAtText && (
                            <span className="whitespace-nowrap text-[9px] font-medium text-slate-400">
                              {updatedAtText}
                            </span>
                          )}
                        </div>
                      </td>
                    ) : (
                      <td className="px-3 py-3 align-middle">
                        <div className="flex flex-col items-center gap-1.5">
                          <button
                            type="button"
                            onClick={openPhotoPreview}
                            className="mx-auto flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-sm transition hover:ring-2 hover:ring-teal-300"
                            aria-label="Perbesar foto anggota"
                          >
                            <Image
                              src={photoSrc}
                              width={56}
                              height={56}
                              alt="Anggota Foto"
                              className="h-full w-full object-cover"
                              unoptimized={true}
                            />
                          </button>
                          {updatedAtText && (
                            <span className="whitespace-nowrap text-[9px] font-medium text-slate-400">
                              {updatedAtText}
                            </span>
                          )}
                        </div>
                      </td>
                    )}
                    <td className="px-4 py-3 align-middle">
                      <div className="space-y-1">
                        <div className="text-sm font-bold leading-snug text-slate-900">
                          {trimText(item.namaLengkap) || "-"}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            NPA {item.npaPgri || "-"}
                          </span>
                          {item.jabatan && (
                            <span className="truncate">{item.jabatan}</span>
                          )}
                        </div>
                        <div
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ${
                            item.nip && item.nip !== "0"
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                              : "bg-rose-50 text-rose-700 ring-rose-200"
                          }`}
                        >
                          {item.nip && item.nip !== "0"
                            ? `NIP ${item.nip}`
                            : "Tidak Terdaftar Daspen"}
                        </div>
                      </div>
                    </td>
                    {!isMobile && (
                      <>
                        <td className="px-4 py-3 align-middle">
                          <div className="space-y-0.5 text-xs leading-relaxed text-slate-600">
                            <div className="text-[13px] font-medium text-slate-700">
                              {trimText(item.tempatLahir) || "-"}
                            </div>
                            <div>{formatDate(item.tanggalLahir)}</div>
                            <div className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                              {calculateAge(item.tanggalLahir)}
                            </div>
                            <div className="pt-0.5 text-[11px] text-slate-400">
                              Pensiun:{" "}
                              <span className="font-medium text-slate-600">
                                {item.prediksiPensiun
                                  ? formatRetirementDate(item.prediksiPensiun)
                                  : "-"}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 align-middle">
                          <div className="space-y-1 text-xs leading-relaxed text-slate-600">
                            <div className="text-[13px] font-semibold text-slate-700">
                              {trimText(item.cabang) || "-"}
                            </div>
                            <div>{trimText(item.unitKerja) || "-"}</div>
                            <div className="text-[11px] text-slate-400">
                              No. Rekening:{" "}
                              <span className="font-semibold text-slate-600">
                                {trimText(item.nomorRekening) || "-"}
                              </span>
                            </div>
                            <div className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                              {item.pangkatGolongan || "-"}
                            </div>
                          </div>
                        </td>
                        <td className="w-48 px-4 py-3 text-center align-middle">
                          <div className="flex flex-col items-center gap-1.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${
                                isActiveMember
                                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                                  : "bg-rose-50 text-rose-700 ring-rose-200"
                              }`}
                            >
                              {item.statusKeanggotaan || "-"}
                            </span>

                            {(() => {
                              const isDaspenVerified =
                                item.pesertaDaspen === "Ya" ||
                                filesByNip.find(
                                  (file) =>
                                    String(file?.nip) === String(item.nip),
                                )?.verifikasi === true;
                              return (
                                <div
                                  className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${
                                    isDaspenVerified
                                      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                                      : "bg-rose-50 text-rose-700 ring-rose-200"
                                  }`}
                                >
                                  {isDaspenVerified
                                    ? "Terdaftar Daspen"
                                    : "Belum Terdaftar Daspen"}
                                </div>
                              );
                            })()}

                            {locationValid ? (
                              <button
                                type="button"
                                title="Buka lokasi di Google Maps"
                                onClick={() =>
                                  window.open(
                                    mapsUrl,
                                    "_blank",
                                    "noopener,noreferrer",
                                  )
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700"
                              >
                                <FaMapMarkerAlt className="text-rose-500" />
                                <span>
                                  {formatCoordinate(item.latitude)},{" "}
                                  {formatCoordinate(item.longitude)}
                                </span>
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-400">
                                <FaMapMarkerAlt className="text-slate-300" />
                                Lokasi belum tersedia
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3 align-middle">
                          <div className="flex flex-wrap items-center justify-center gap-1.5">
                            <button
                              type="button"
                              aria-label="Edit Data Anggota"
                              title="Edit Data Anggota"
                              className={`${ACTION_BTN} bg-blue-600 hover:bg-blue-700`}
                              onClick={() => {
                                sessionStorage.setItem("anggotaId", item.id);
                                handleEditClick();
                              }}
                            >
                              <FaEdit style={ACTION_ICON_STYLE} />
                            </button>

                            {sessionStorage.getItem("role") === "USER" ? (
                              <>
                                <Link
                                  href="#"
                                  aria-disabled="true"
                                  aria-label="Mutasi Anggota"
                                  className={ACTION_BTN_DISABLED}
                                  title="Mutasi Anggota (tidak diizinkan)"
                                  onClick={(e) => e.preventDefault()}
                                >
                                  <FaExchangeAlt style={ACTION_ICON_STYLE} />
                                </Link>

                                <Link
                                  href="#"
                                  aria-disabled="true"
                                  aria-label="Hapus Data Anggota"
                                  className={ACTION_BTN_DISABLED}
                                  title="Hapus Data Anggota (tidak diizinkan)"
                                  onClick={(e) => e.preventDefault()}
                                >
                                  <FaTrashAlt style={ACTION_ICON_STYLE} />
                                </Link>

                                <Link
                                  href="#"
                                  aria-disabled="true"
                                  aria-label="Kirim WhatsApp"
                                  className={ACTION_BTN_DISABLED}
                                  title="Kirim WhatsApp (tidak diizinkan)"
                                  onClick={(e) => e.preventDefault()}
                                >
                                  <FaWhatsapp style={ACTION_ICON_STYLE} />
                                </Link>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  aria-label="Mutasi Anggota"
                                  title="Mutasi Anggota"
                                  className={`${ACTION_BTN} bg-cyan-600 hover:bg-cyan-700`}
                                  onClick={() => {
                                    sessionStorage.setItem(
                                      "anggotaId",
                                      item.id,
                                    );
                                    openModal(item);
                                  }}
                                >
                                  <FaExchangeAlt style={ACTION_ICON_STYLE} />
                                </button>

                                {sessionStorage.getItem("role") ===
                                  "SUPERADMIN" ? (
                                  <button
                                    type="button"
                                    aria-label="Hapus Data Anggota"
                                    title="Hapus Data Anggota"
                                    className={`${ACTION_BTN} bg-rose-600 hover:bg-rose-700`}
                                    onClick={() => {
                                      sessionStorage.setItem(
                                        "anggotaId",
                                        item.id,
                                      );
                                      setIsPopupVisible(true);
                                    }}
                                  >
                                    <FaTrashAlt style={ACTION_ICON_STYLE} />
                                  </button>
                                ) : (
                                  <span
                                    role="button"
                                    aria-disabled="true"
                                    aria-label="Hapus Data Anggota"
                                    title="Hapus Data Anggota (hanya Superadmin)"
                                    className={ACTION_BTN_DISABLED}
                                  >
                                    <FaTrashAlt style={ACTION_ICON_STYLE} />
                                  </span>
                                )}

                                {isPopupVisible && (
                                  <div className="fixed inset-0 z-40 flex h-screen w-screen items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
                                    <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-2xl">
                                      <h2 className="text-xl text-center mb-4">
                                        Apakah Anda Yakin ingin Menghapus Data
                                        Anggota ini?
                                      </h2>
                                      <div className="flex justify-end gap-4">
                                        <button
                                          onClick={() =>
                                            setIsPopupVisible(false)
                                          }
                                          className="px-4 py-2 bg-red-500 hover:bg-red-700 text-white rounded-md"
                                        >
                                          Batal
                                        </button>
                                        <button
                                          onClick={handleDeleteClick}
                                          className="bg-teal-700 text-white px-4 py-2 rounded-md hover:bg-teal-500 transition duration-200"
                                        >
                                          Ya, Saya Yakin
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {waNumber ? (
                                  <Link
                                    href={`https://wa.me/${waNumber}`}
                                    className={`${ACTION_BTN} bg-emerald-500 hover:bg-emerald-600`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Kirim WhatsApp"
                                    aria-label="Kirim WhatsApp"
                                  >
                                    <FaWhatsapp style={ACTION_ICON_STYLE} />
                                  </Link>
                                ) : (
                                  <span
                                    role="button"
                                    aria-disabled="true"
                                    className={ACTION_BTN_DISABLED}
                                    title="Nomor HP tidak tersedia"
                                    aria-label="Nomor HP tidak tersedia"
                                  >
                                    <FaWhatsapp style={ACTION_ICON_STYLE} />
                                  </span>
                                )}
                              </>
                            )}
                            <div>
                              <button
                                type="button"
                                aria-label="Data Daspen"
                                title="Data Daspen"
                                className={`${ACTION_BTN} bg-indigo-600 hover:bg-indigo-700`}
                                onClick={() => {
                                  sessionStorage.setItem("anggotaId", item.id);
                                  handleDataDaspen();
                                }}
                              >
                                <FaFileInvoiceDollar
                                  style={ACTION_ICON_STYLE}
                                />
                              </button>

                              {isPopupDaspen && daspenData && (
                                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm">
                                  <div className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
                                    <button
                                      onClick={closePopup}
                                      className="absolute top-2 right-2 p-2 bg-white rounded-full"
                                    >
                                      <FaTimes className="h-6 w-6 text-red-600" />
                                    </button>

                                    <h2 className="text-xl font-bold flex items-center gap-2">
                                      Data Daspen
                                      <span
                                        className={`text-lg font-semibold px-3 py-2 rounded-full ${daspenData.verifikasi === true
                                          ? "bg-green-100 text-green-800"
                                          : "bg-red-100 text-red-800"
                                          }`}
                                      >
                                        {daspenData.verifikasi === true
                                          ? "Sudah Sinkronisasi"
                                          : "Belum Sinkronisasi"}
                                      </span>
                                    </h2>

                                    <div className="mt-4 grid grid-cols-2 gap-4">
                                      <div>
                                        <p className="font-semibold">
                                          Nama Anggota:
                                        </p>
                                        <p>
                                          {daspenData.namaAnggota ||
                                            "Tidak tersedia"}
                                        </p>
                                      </div>
                                      {/* <div>
                                        <p className="font-semibold">
                                          Kategori Daspen:
                                        </p>
                                        <select
                                          className="w-full p-2 border rounded-md border-teal-500"
                                          value={kategoriDaspen}
                                          onChange={handleKategoriChange}
                                        >
                                          <option value="I">I</option>
                                          <option value="II">II</option>
                                          <option value="III">III</option>
                                        </select>

                                        {isKategoriChanged && (
                                          <div className="popup">
                                            <p>
                                              Apakah Anda yakin ingin mengganti
                                              kategori Daspen?
                                            </p>

                                            <button
                                              onClick={handleConfirmChange}
                                              className="bg-green-500 text-white p-2 rounded-md hover:bg-green-600 transition duration-200 px-6"
                                            >
                                              Ya
                                            </button>

                                            <button
                                              onClick={() => {
                                                setKategoriDaspen(
                                                  previousKategoriDaspen
                                                );
                                                setIsKategoriChanged(false);
                                              }}
                                              className="bg-red-500 text-white p-2 rounded-md hover:bg-red-600 transition duration-200 ml-2 px-4"
                                            >
                                              Tidak
                                            </button>
                                          </div>
                                        )}
                                      </div> */}
                                      <div>
                                        <p className="font-semibold">
                                          Kategori Daspen:
                                        </p>
                                        <p>{kategoriDaspen}</p>
                                      </div>
                                      <div>
                                        <p className="font-semibold">
                                          Tanggal Lahir:
                                        </p>
                                        <p>
                                          {daspenData.tanggalLahir
                                            ? new Intl.DateTimeFormat("id-ID", {
                                              day: "2-digit",
                                              month: "long",
                                              year: "numeric",
                                            }).format(
                                              new Date(
                                                daspenData.tanggalLahir,
                                              ),
                                            )
                                            : "Tidak tersedia"}
                                        </p>
                                      </div>
                                      <div>
                                        <p className="font-semibold">Usia:</p>
                                        <p>
                                          {calculateAge(
                                            daspenData.tanggalLahir,
                                          ) || "Tidak tersedia"}
                                        </p>
                                      </div>
                                      <div>
                                        <p className="font-semibold">NIP:</p>
                                        <p>
                                          {daspenData.nip || "Tidak tersedia"}
                                        </p>
                                      </div>
                                      <div>
                                        <p className="font-semibold">
                                          Mulai Jadi Anggota:
                                        </p>
                                        <p>
                                          {daspenData.mulaiJadiAnggotaDaspen
                                            ? new Intl.DateTimeFormat("id-ID", {
                                              day: "2-digit",
                                              month: "long",
                                              year: "numeric",
                                            }).format(
                                              new Date(
                                                daspenData.mulaiJadiAnggotaDaspen,
                                              ),
                                            )
                                            : "Tidak tersedia"}
                                        </p>
                                      </div>
                                      <div>
                                        <p className="font-semibold">
                                          Kelompok Jabatan:
                                        </p>
                                        <p>
                                          {daspenData.kelompokJabatan || "-"}
                                        </p>
                                      </div>
                                      <div>
                                        <p className="font-semibold">
                                          Prediksi Pensiun:
                                        </p>
                                        <p>
                                          {daspenData.prediksiPensiun
                                            ? (() => {
                                              const prediksiPensiunDate =
                                                new Date(
                                                  daspenData.prediksiPensiun,
                                                );
                                              prediksiPensiunDate.setMonth(
                                                prediksiPensiunDate.getMonth() +
                                                1,
                                              );
                                              return new Intl.DateTimeFormat(
                                                "id-ID",
                                                {
                                                  day: "2-digit",
                                                  month: "long",
                                                  year: "numeric",
                                                },
                                              ).format(prediksiPensiunDate);
                                            })()
                                            : "Tidak tersedia"}
                                        </p>
                                      </div>
                                      <div>
                                        <p className="font-semibold">
                                          Sumbangan:
                                        </p>
                                        <p>
                                          {daspenData.sumbangan
                                            ? new Intl.NumberFormat("id-ID", {
                                              style: "currency",
                                              currency: "IDR",
                                            }).format(daspenData.sumbangan)
                                            : "Tidak tersedia"}
                                        </p>
                                      </div>
                                      <div>
                                        <p className="font-semibold">
                                          Untuk Lihat Data Lengkap:
                                        </p>
                                        <div className="flex items-center">
                                          <p className="text-sm mr-1">
                                            Link Website:
                                          </p>
                                          <a
                                            href="https://www.dansetjateng.org/"
                                            className="bg-teal-500 text-white px-2 py-1 rounded-md text-sm hover:bg-teal-600 transform hover:scale-105 transition-all duration-300"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                          >
                                            www.dansetjateng.org
                                          </a>
                                        </div>
                                        <div>
                                          {/* Menampilkan status error atau success */}
                                          {error && (
                                            <p className="text-red-500 text-sm mt-2">
                                              {error}
                                            </p>
                                          )}
                                          {success && (
                                            <p className="text-green-500 text-sm mt-2">
                                              {success}
                                            </p>
                                          )}

                                          {/* Popup informasi */}
                                          {isPopupVisible && (
                                            <div className="fixed inset-0 flex justify-center items-center z-50">
                                              <div className="bg-white rounded-lg p-6 w-11/12 max-w-md text-center shadow-xl transform transition-all">
                                                <svg
                                                  xmlns="http://www.w3.org/2000/svg"
                                                  className="h-16 w-16 mx-auto text-yellow-500 mb-4"
                                                  fill="none"
                                                  viewBox="0 0 24 24"
                                                  stroke="currentColor"
                                                >
                                                  <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth={2}
                                                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                                                  />
                                                </svg>
                                                <h2 className="text-xl font-semibold text-gray-800 mb-2">
                                                  Informasi Sinkronisasi{" "}
                                                </h2>
                                                <p className="text-black mb-6">
                                                  Data yang Anda akses melalui
                                                  sistem kami tidak langsung
                                                  tersinkronisasi dengan
                                                  database DASPEN Jawa Tengah.
                                                  Data yang ditampilkan
                                                  merupakan hasil identifikasi
                                                  berdasarkan Nomor Induk
                                                  Pegawai (NIP) dan Tanggal
                                                  Lahir yang Anda input.
                                                </p>
                                                <div className="flex justify-center gap-4">
                                                  <button
                                                    onClick={handleClosePopup}
                                                    className="bg-red-500 text-white px-5 py-2 rounded-lg hover:bg-red-700 transition duration-200 font-medium"
                                                  >
                                                    Tutup
                                                  </button>
                                                </div>
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap justify-between items-center mt-4 w-full gap-2">
                                      <div className="flex-1 flex flex-wrap justify-center items-center gap-2">
                                        <FontAwesomeIcon
                                          icon={faInfoCircle}
                                          className="w-6 h-6 text-blue-500 cursor-pointer hover:text-blue-600"
                                          onClick={handleOpenPopup}
                                        />
                                        <button
                                          onClick={handleSync}
                                          className="bg-blue-500 text-white px-4 py-2 rounded-lg text-lg font-semibold hover:bg-blue-600 transform hover:scale-110 transition-all duration-300 disabled:opacity-60"
                                          disabled={loadingButton || loadingCancel}
                                        >
                                          {loadingButton
                                            ? "Sinkronisasi..."
                                            : "Sinkronisasi"}
                                        </button>
                                        {daspenData.verifikasi === true && (
                                          <button
                                            type="button"
                                            onClick={handleCancelSync}
                                            className="bg-red-500 text-white px-4 py-2 rounded-lg text-lg font-semibold hover:bg-red-600 transform hover:scale-110 transition-all duration-300 disabled:opacity-60"
                                            disabled={
                                              loadingCancel || loadingButton
                                            }
                                          >
                                            {loadingCancel
                                              ? "Membatalkan..."
                                              : "Batalkan Sinkronisasi"}
                                          </button>
                                        )}
                                      </div>

                                      {/* Button Tutup di ujung kanan */}
                                      <div className="flex justify-end">
                                        <button
                                          className="bg-red-500 text-white px-4 py-2 rounded-md hover:bg-red-600"
                                          onClick={closePopup}
                                        >
                                          Tutup
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                            {["SUPERADMIN", "ADMIN"].includes(
                              sessionStorage.getItem("role"),
                            ) && (
                                <div className="flex flex-wrap justify-center gap-2">
                                  <button
                                    type="button"
                                    aria-label="Detail Anggota"
                                    title="Detail Anggota"
                                    className={`${ACTION_BTN} bg-emerald-500 hover:bg-emerald-600`}
                                    onClick={() => {
                                      sessionStorage.setItem(
                                        "anggotaId",
                                        item.id,
                                      );
                                      handleDetailAnggota();
                                    }}
                                  >
                                    <FaIdCard style={ACTION_ICON_STYLE} />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label="Detail History"
                                    title="Detail History"
                                    className={`${ACTION_BTN} bg-teal-600 hover:bg-teal-700`}
                                    onClick={() => handleDetailHistory(item.npaPgri)}
                                  >
                                    <FaHistory style={ACTION_ICON_STYLE} />
                                  </button>
                                </div>
                              )}
                          </div>
                        </td>
                      </>
                    )}
                  </tr>

                  {expandedRow === originalIndex && (
                    <tr>
                      <td
                        colSpan={isMobile ? 3 : 7}
                        className="bg-slate-50/80 px-3 py-4 sm:px-4 sm:py-5"
                      >
                        <div className="flex flex-col items-center gap-4">
                          <div className="grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm">
                              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-teal-700">
                                Tanggal Lahir
                              </h3>
                              <div className="space-y-1 text-sm text-slate-600">
                                <div className="font-semibold text-slate-800">
                                  {trimText(item.tempatLahir) || "-"}
                                </div>
                                <div>{formatDate(item.tanggalLahir)}</div>
                                <div className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                                  {calculateAge(item.tanggalLahir)}
                                </div>
                                <div className="pt-1 text-xs text-slate-400">
                                  Pensiun:{" "}
                                  <span className="font-semibold text-slate-600">
                                    {item.prediksiPensiun
                                      ? formatRetirementDate(item.prediksiPensiun)
                                      : "-"}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <div className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm">
                              <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-teal-700">
                                <FaBriefcase className="text-[10px]" />
                                Unit Kerja
                              </h3>
                              <div className="space-y-1 text-sm text-slate-600">
                                <div className="font-semibold text-slate-800">
                                  {trimText(item.cabang) || "-"}
                                </div>
                                <div>{trimText(item.unitKerja) || "-"}</div>
                                <div className="text-xs text-slate-400">
                                  No. Rekening:{" "}
                                  <span className="font-semibold text-slate-600">
                                    {trimText(item.nomorRekening) || "-"}
                                  </span>
                                </div>
                                <div className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                  {item.pangkatGolongan || "-"}
                                </div>
                              </div>
                            </div>
                            <div className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm sm:col-span-2">
                              <h3 className="mb-2 flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-teal-700">
                                <FaMapMarkerAlt className="text-[10px]" />
                                Keterangan
                              </h3>
                              <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
                                <span
                                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${
                                    isActiveMember
                                      ? "bg-teal-50 text-teal-700 ring-teal-100"
                                      : "bg-rose-50 text-rose-700 ring-rose-200"
                                  }`}
                                >
                                  {item.statusKeanggotaan || "-"}
                                </span>
                                {(() => {
                                  const isDaspenVerified =
                                    item.pesertaDaspen === "Ya" ||
                                    filesByNip.find(
                                      (file) =>
                                        String(file?.nip) === String(item.nip),
                                    )?.verifikasi === true;
                                  return (
                                    <span
                                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${
                                        isDaspenVerified
                                          ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                                          : "bg-rose-50 text-rose-700 ring-rose-200"
                                      }`}
                                    >
                                      {isDaspenVerified
                                        ? "Terdaftar Daspen"
                                        : "Belum Terdaftar Daspen"}
                                    </span>
                                  );
                                })()}
                              </div>
                              <div className="mt-3 flex flex-col items-center text-center">
                                {locationValid ? (
                                  <>
                                    <button
                                      type="button"
                                      title="Buka lokasi di Google Maps"
                                      onClick={() =>
                                        window.open(
                                          mapsUrl,
                                          "_blank",
                                          "noopener,noreferrer",
                                        )
                                      }
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700"
                                    >
                                      <FaMapMarkerAlt className="text-rose-500" />
                                      <span>
                                        {formatCoordinate(item.latitude)},{" "}
                                        {formatCoordinate(item.longitude)}
                                      </span>
                                    </button>
                                    <div className="mt-3 h-[300px] w-full overflow-hidden rounded-xl border border-slate-200 sm:h-[400px]">
                                      <MapComponent
                                        latitude={Number(item.latitude)}
                                        longitude={Number(item.longitude)}
                                      />
                                    </div>
                                  </>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-400">
                                    <FaMapMarkerAlt className="text-slate-300" />
                                    Lokasi belum tersedia
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                            <h3 className="mb-3 flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-teal-700">
                              Aksi
                            </h3>
                            <div className="flex flex-wrap justify-center gap-2">
                              <button
                                type="button"
                                aria-label="Edit Data Anggota"
                                title="Edit Data Anggota"
                                className={`${ACTION_BTN} bg-blue-600 hover:bg-blue-700`}
                                onClick={() => {
                                  sessionStorage.setItem("anggotaId", item.id);
                                  handleEditClick();
                                }}
                              >
                                <FaEdit style={ACTION_ICON_STYLE} />
                              </button>

                              {sessionStorage.getItem("role") ===
                                "SUPERADMIN" ||
                              sessionStorage.getItem("role") === "ADMIN" ? (
                                <button
                                  type="button"
                                  aria-label="Mutasi Anggota"
                                  title="Mutasi Anggota"
                                  className={`${ACTION_BTN} bg-cyan-600 hover:bg-cyan-700`}
                                  onClick={() => {
                                    sessionStorage.setItem(
                                      "anggotaId",
                                      item.id,
                                    );
                                    openModal(item);
                                  }}
                                >
                                  <FaExchangeAlt style={ACTION_ICON_STYLE} />
                                </button>
                              ) : (
                                <span
                                  role="button"
                                  aria-disabled="true"
                                  aria-label="Mutasi Anggota"
                                  title="Mutasi Anggota (tidak tersedia)"
                                  className={ACTION_BTN_DISABLED}
                                >
                                  <FaExchangeAlt style={ACTION_ICON_STYLE} />
                                </span>
                              )}

                              {sessionStorage.getItem("role") ===
                                "SUPERADMIN" ? (
                                <button
                                  type="button"
                                  aria-label="Hapus Data Anggota"
                                  title="Hapus Data Anggota"
                                  className={`${ACTION_BTN} bg-rose-600 hover:bg-rose-700`}
                                  onClick={() => {
                                    sessionStorage.setItem(
                                      "anggotaId",
                                      item.id,
                                    );
                                    setIsPopupVisible(true);
                                  }}
                                >
                                  <FaTrashAlt style={ACTION_ICON_STYLE} />
                                </button>
                              ) : (
                                <span
                                  role="button"
                                  aria-disabled="true"
                                  aria-label="Hapus Data Anggota"
                                  title="Hapus Data Anggota (hanya Superadmin)"
                                  className={ACTION_BTN_DISABLED}
                                >
                                  <FaTrashAlt style={ACTION_ICON_STYLE} />
                                </span>
                              )}
                              {isPopupVisible && (
                                <div className="fixed inset-0 z-40 flex h-screen w-screen items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
                                  <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-2xl">
                                    <h2 className="text-xl text-center mb-4">
                                      Apakah Anda Yakin ingin Menghapus Data
                                      Anggota ini?
                                    </h2>
                                    <div className="flex justify-end gap-4">
                                      <button
                                        onClick={() => setIsPopupVisible(false)}
                                        className="px-4 py-2 bg-red-500 hover:bg-red-700 text-white rounded-md"
                                      >
                                        Batal
                                      </button>
                                      <button
                                        onClick={handleDeleteClick}
                                        className="bg-teal-700 text-white px-4 py-2 rounded-md hover:bg-teal-500 transition duration-200"
                                      >
                                        Ya, Saya Yakin
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              )}
                              {waNumber ? (
                                <Link
                                  href={`https://wa.me/${waNumber}`}
                                  className={`${ACTION_BTN} bg-emerald-500 hover:bg-emerald-600`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Kirim WhatsApp"
                                  aria-label="Kirim WhatsApp"
                                >
                                  <FaWhatsapp style={ACTION_ICON_STYLE} />
                                </Link>
                              ) : (
                                <span
                                  role="button"
                                  aria-disabled="true"
                                  className={ACTION_BTN_DISABLED}
                                  title="Nomor HP tidak tersedia"
                                  aria-label="Nomor HP tidak tersedia"
                                >
                                  <FaWhatsapp style={ACTION_ICON_STYLE} />
                                </span>
                              )}
                              <div>
                                <button
                                  type="button"
                                  aria-label="Data Daspen"
                                  title="Data Daspen"
                                  className={`${ACTION_BTN} bg-indigo-600 hover:bg-indigo-700`}
                                  onClick={() => {
                                    sessionStorage.setItem(
                                      "anggotaId",
                                      item.id,
                                    );
                                    handleDataDaspen();
                                  }}
                                >
                                  <FaFileInvoiceDollar
                                    style={ACTION_ICON_STYLE}
                                  />
                                </button>
                                {isPopupDaspen && daspenData && (
                                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm">
                                    <div className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
                                      <button
                                        onClick={closePopup}
                                        className="absolute top-2 right-2 p-2 bg-white rounded-full"
                                      >
                                        <FaTimes className="h-6 w-6 text-red-600" />
                                      </button>

                                      <h2 className="text-xl font-bold flex items-center gap-2 flex-wrap">
                                        Data Daspen
                                        <span
                                          className={`text-base font-semibold px-3 py-1 rounded-full ${
                                            daspenData.verifikasi === true
                                              ? "bg-green-100 text-green-800"
                                              : "bg-red-100 text-red-800"
                                          }`}
                                        >
                                          {daspenData.verifikasi === true
                                            ? "Sudah Sinkronisasi"
                                            : "Belum Sinkronisasi"}
                                        </span>
                                      </h2>

                                      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                          <p className="font-semibold">
                                            Nama Anggota:
                                          </p>
                                          <p>
                                            {daspenData.namaAnggota ||
                                              "Tidak tersedia"}
                                          </p>
                                        </div>
                                        <div>
                                          <p className="font-semibold">
                                            Kategori Daspen:
                                          </p>
                                          <select
                                            className="w-full p-2 border rounded-md border-teal-500"
                                            value={kategoriDaspen}
                                            onChange={handleKategoriChange}
                                          >
                                            <option value="I">I</option>
                                            <option value="II">II</option>
                                            <option value="III">III</option>
                                          </select>

                                          {isKategoriChanged && (
                                            <div className="popup">
                                              <p>
                                                Apakah Anda yakin ingin
                                                mengganti kategori Daspen?
                                              </p>

                                              <button
                                                onClick={handleConfirmChange}
                                                className="bg-green-500 text-white p-2 rounded-md hover:bg-green-600 transition duration-200 px-6"
                                              >
                                                Ya
                                              </button>

                                              <button
                                                onClick={() => {
                                                  setKategoriDaspen(
                                                    previousKategoriDaspen,
                                                  );
                                                  setIsKategoriChanged(false);
                                                }}
                                                className="bg-red-500 text-white p-2 rounded-md hover:bg-red-600 transition duration-200 ml-2 px-4"
                                              >
                                                Tidak
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                        <div>
                                          <p className="font-semibold">
                                            Tanggal Lahir:
                                          </p>
                                          <p>
                                            {daspenData.tanggalLahir
                                              ? new Intl.DateTimeFormat(
                                                "id-ID",
                                                {
                                                  day: "2-digit",
                                                  month: "long",
                                                  year: "numeric",
                                                },
                                              ).format(
                                                new Date(
                                                  daspenData.tanggalLahir,
                                                ),
                                              )
                                              : "Tidak tersedia"}
                                          </p>
                                        </div>
                                        <div>
                                          <p className="font-semibold">Usia:</p>
                                          <p>
                                            {calculateAge(
                                              daspenData.tanggalLahir,
                                            ) || "Tidak tersedia"}
                                          </p>
                                        </div>
                                        <div>
                                          <p className="font-semibold">NIP:</p>
                                          <p>
                                            {daspenData.nip || "Tidak tersedia"}
                                          </p>
                                        </div>
                                        <div>
                                          <p className="font-semibold">
                                            Mulai Jadi Anggota:
                                          </p>
                                          <p>
                                            {daspenData.mulaiJadiAnggotaDaspen
                                              ? new Intl.DateTimeFormat(
                                                "id-ID",
                                                {
                                                  day: "2-digit",
                                                  month: "long",
                                                  year: "numeric",
                                                },
                                              ).format(
                                                new Date(
                                                  daspenData.mulaiJadiAnggotaDaspen,
                                                ),
                                              )
                                              : "Tidak tersedia"}
                                          </p>
                                        </div>
                                        <div>
                                          <p className="font-semibold">
                                            Kelompok Jabatan:
                                          </p>
                                          <p>
                                            {daspenData.kelompokJabatan || "-"}
                                          </p>
                                        </div>
                                        <div>
                                          <p className="font-semibold">
                                            Prediksi Pensiun:
                                          </p>
                                          <p>
                                            {daspenData.prediksiPensiun
                                              ? (() => {
                                                const prediksiPensiunDate =
                                                  new Date(
                                                    daspenData.prediksiPensiun,
                                                  );
                                                prediksiPensiunDate.setMonth(
                                                  prediksiPensiunDate.getMonth() +
                                                  1,
                                                );
                                                return new Intl.DateTimeFormat(
                                                  "id-ID",
                                                  {
                                                    day: "2-digit",
                                                    month: "long",
                                                    year: "numeric",
                                                  },
                                                ).format(prediksiPensiunDate);
                                              })()
                                              : "Tidak tersedia"}
                                          </p>
                                        </div>
                                        <div>
                                          <p className="font-semibold">
                                            Sumbangan:
                                          </p>
                                          <p>
                                            {daspenData.sumbangan
                                              ? new Intl.NumberFormat("id-ID", {
                                                style: "currency",
                                                currency: "IDR",
                                              }).format(daspenData.sumbangan)
                                              : "Tidak tersedia"}
                                          </p>
                                        </div>
                                        <div>
                                          <p className="font-semibold">
                                            Untuk Lihat Data Lengkap:
                                          </p>
                                          <div className="flex items-center">
                                            <p className="text-sm mr-1">
                                              Link Website:
                                            </p>
                                            <a
                                              href="https://www.dansetjateng.org/"
                                              className="bg-teal-500 text-white px-2 py-1 rounded-md text-sm hover:bg-teal-600 transform hover:scale-105 transition-all duration-300"
                                              target="_blank"
                                              rel="noopener noreferrer"
                                            >
                                              www.dansetjateng.org
                                            </a>
                                          </div>
                                          <div>
                                            <div className="flex flex-wrap items-center gap-2">
                                              <button
                                                onClick={handleSync}
                                                className="bg-blue-500 text-white px-3 py-1 rounded-md text-sm hover:bg-blue-600 transform hover:scale-105 transition-all duration-300 disabled:opacity-60"
                                                disabled={
                                                  loadingButton || loadingCancel
                                                }
                                              >
                                                {loadingButton
                                                  ? "Sinkronisasi..."
                                                  : "Sinkronisasi"}
                                              </button>
                                              {daspenData.verifikasi === true && (
                                                <button
                                                  type="button"
                                                  onClick={handleCancelSync}
                                                  className="bg-red-500 text-white px-3 py-1 rounded-md text-sm hover:bg-red-600 transform hover:scale-105 transition-all duration-300 disabled:opacity-60"
                                                  disabled={
                                                    loadingCancel ||
                                                    loadingButton
                                                  }
                                                >
                                                  {loadingCancel
                                                    ? "Membatalkan..."
                                                    : "Batalkan Sinkronisasi"}
                                                </button>
                                              )}
                                              <FontAwesomeIcon
                                                icon={faInfoCircle}
                                                className="w-6 h-6 text-blue-500 cursor-pointer hover:text-blue-600"
                                                onClick={handleOpenPopup}
                                              />
                                            </div>

                                            {/* Menampilkan status error atau success */}
                                            {error && (
                                              <p className="text-red-500 text-sm mt-2">
                                                {error}
                                              </p>
                                            )}
                                            {success && (
                                              <p className="text-green-500 text-sm mt-2">
                                                {success}
                                              </p>
                                            )}

                                            {/* Popup informasi */}
                                            {isPopupVisible && (
                                              <div className="fixed inset-0 flex justify-center items-center z-50">
                                                <div className="bg-white rounded-lg p-6 w-11/12 max-w-md text-center shadow-xl transform transition-all">
                                                  <svg
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    className="h-16 w-16 mx-auto text-yellow-500 mb-4"
                                                    fill="none"
                                                    viewBox="0 0 24 24"
                                                    stroke="currentColor"
                                                  >
                                                    <path
                                                      strokeLinecap="round"
                                                      strokeLinejoin="round"
                                                      strokeWidth={2}
                                                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                                                    />
                                                  </svg>
                                                  <h2 className="text-xl font-semibold text-gray-800 mb-2">
                                                    Informasi Sinkronisasi{" "}
                                                  </h2>
                                                  <p className="text-black mb-6">
                                                    Data yang Anda akses melalui
                                                    sistem kami tidak langsung
                                                    tersinkronisasi dengan
                                                    database DASPEN Jawa Tengah.
                                                    Data yang ditampilkan
                                                    merupakan hasil identifikasi
                                                    berdasarkan Nomor Induk
                                                    Pegawai (NIP) dan Tanggal
                                                    Lahir yang Anda input.
                                                  </p>
                                                  <div className="flex justify-center gap-4">
                                                    <button
                                                      onClick={handleClosePopup}
                                                      className="bg-red-500 text-white px-5 py-2 rounded-lg hover:bg-red-700 transition duration-200 font-medium"
                                                    >
                                                      Tutup
                                                    </button>
                                                  </div>
                                                </div>
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      </div>

                                      <div className="flex justify-end mt-4">
                                        <button
                                          className="bg-red-500 text-white p-2 rounded-md hover:bg-red-600"
                                          onClick={closePopup}
                                        >
                                          Tutup
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                              {["SUPERADMIN", "ADMIN"].includes(
                                sessionStorage.getItem("role"),
                              ) && (
                                  <div className="flex flex-wrap justify-center gap-2">
                                    <button
                                      type="button"
                                      aria-label="Detail Anggota"
                                      title="Detail Anggota"
                                      className={`${ACTION_BTN} bg-emerald-500 hover:bg-emerald-600`}
                                      onClick={() => {
                                        sessionStorage.setItem(
                                          "anggotaId",
                                          item.id,
                                        );
                                        handleDetailAnggota();
                                      }}
                                    >
                                      <FaIdCard style={ACTION_ICON_STYLE} />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label="Detail History"
                                      title="Detail History"
                                      className={`${ACTION_BTN} bg-teal-600 hover:bg-teal-700`}
                                      onClick={() => handleDetailHistory(item.npaPgri)}
                                    >
                                      <FaHistory style={ACTION_ICON_STYLE} />
                                    </button>
                                  </div>
                                )}
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                  
                  {zoomedImage && (
                    <div
                      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/35 p-4"
                      onClick={() => setZoomedImage(null)}
                    >
                      <div
                        className="relative flex flex-col items-center gap-3 animate-in zoom-in duration-200"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          aria-label="Tutup foto"
                          className="absolute -top-3 -right-3 z-50 flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-white text-xl font-bold text-gray-600 shadow-md transition-colors hover:bg-gray-100 hover:text-red-500"
                          onClick={() => setZoomedImage(null)}
                        >
                          &times;
                        </button>

                        <img
                          src={zoomedImage.src}
                          alt={`Foto ${zoomedImage.name}`}
                          className="max-w-[80vw] max-h-[70vh] rounded-xl border-4 border-white bg-white object-contain shadow-[0_20px_50px_rgba(0,0,0,0.25)] sm:max-w-[400px]"
                        />
                        <p className="max-w-[90vw] rounded-lg bg-slate-900/75 px-4 py-1.5 text-center text-sm font-bold text-white shadow-lg sm:text-base">
                          {zoomedImage.name}
                        </p>
                      </div>
                    </div>
                  )}
                </React.Fragment>
              );
            })
          )}
        </tbody>
        </table>
      </div>
      <Modal
        isOpen={isModalOpen}
        onRequestClose={closeModal}
        contentLabel="Mutation Actions"
        className="fixed inset-0 flex items-center justify-center p-4"
        overlayClassName="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
      >
        <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                <FaExchangeAlt className="h-3.5 w-3.5" />
              </span>
              Mutasi Anggota
            </h2>
            <button
              type="button"
              aria-label="Tutup"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-rose-600"
              onClick={closeModal}
            >
              <FaTimes />
            </button>
          </div>
          <div className="flex flex-col items-center gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-4">
            <div className="w-full flex justify-center mb-4">
              <Image
                src={
                  fotoBase64
                    ? "/profile.png"
                    : `data:image/jpeg;base64,${fotoBase64}`
                }
                width={100}
                height={100}
                alt="Anggota Foto"
                className="rounded-full border-2 border-gray-300"
              />
            </div>
            <div className="grid grid-cols-2 gap-6 w-full">
              <div className="flex flex-col">
                <p className="font-semibold text-gray-700 text-sm">
                  Nama Lengkap:
                </p>
                <p className="text-base text-gray-900">
                  {trimText(currentItem?.namaLengkap) || "-"}
                </p>
                <p className="font-semibold text-gray-700 text-sm mt-4">
                  Cabang:
                </p>
                <p className="text-base text-gray-900">
                  {currentItem?.cabang || "-"}
                </p>
              </div>

              <div className="flex flex-col">
                <p className="font-semibold text-gray-700 text-sm">NPA:</p>
                <p className="text-base text-gray-900">
                  {currentItem?.npaPgri || "-"}
                </p>
                <p className="font-semibold text-gray-700 text-sm mt-4">
                  Unit Kerja:
                </p>
                <p className="text-base text-gray-900">
                  {currentItem?.unitKerja || "-"}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2 mt-4">
            <div>
              <Button
                className="w-full rounded-xl bg-teal-600 font-semibold text-white shadow-sm hover:bg-teal-700"
                onClick={handlePindahCabangUnit}
              >
                Pindah Cabang dan Unit Kerja
              </Button>
            </div>
            <div>
              <Button
                className="w-full rounded-xl bg-teal-600 font-semibold text-white shadow-sm hover:bg-teal-700"
                onClick={handlePopupKeluar}
              >
                Keluar Anggota
              </Button>

              {popupVisibleKeluar && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
    <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-2xl">
      <h2 className="text-lg font-semibold text-gray-800">
        Konfirmasi Keluar Anggota
      </h2>

      <p className="text-gray-600 mt-2 mb-4">
        Silakan isi keterangan alasan anggota keluar.
      </p>

      {/* 🔥 INPUT KETERANGAN */}
      <textarea
        value={keteranganKeluar}
        onChange={(e) => setKeteranganKeluar(e.target.value)}
        placeholder="Contoh: Pindah domisili / Mengundurkan diri"
        className="w-full border border-gray-300 rounded-md p-2 text-sm mb-4 focus:ring-2 focus:ring-teal-500 outline-none"
        rows={3}
      />

      <div className="flex justify-center gap-4">
        <button
          onClick={handleCancelKeluar}
          className="bg-red-500 text-white px-4 py-2 rounded-md hover:bg-red-700 transition duration-200"
        >
          Batal
        </button>

        <button
          onClick={handleKeluarAnggota}
          className="bg-teal-700 text-white px-4 py-2 rounded-md hover:bg-teal-500 transition duration-200"
        >
          Ya, Saya Yakin
        </button>
      </div>
    </div>
  </div>
)}
            </div>
            <div>
              <Button
                className="w-full rounded-xl bg-teal-600 font-semibold text-white shadow-sm hover:bg-teal-700"
                onClick={handlePopup}
              >
                Pensiun
              </Button>
              {popupVisible && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
                  <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-2xl">
                    <h2 className="text-lg font-semibold text-gray-800">
                      Apakah Anda yakin ?
                    </h2>
                    <p className="text-gray-600 mt-2 mb-4">
                      Apakah Anda yakin untuk mengubah anggota menjadi pensiun?
                    </p>
                    <div className="flex justify-center gap-4">
                      <button
                        onClick={handleCancelKeluar}
                        className="bg-red-500 text-white px-4 py-2 rounded-md hover:bg-red-700 transition duration-200"
                      >
                        Batal
                      </button>
                      <button
                        onClick={handlePensiunAnggota}
                        className="bg-teal-700 text-white px-4 py-2 rounded-md hover:bg-teal-500 transition duration-200"
                      >
                        Ya, Saya Yakin
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div>
              <Button
                className="w-full rounded-xl bg-teal-600 font-semibold text-white shadow-sm hover:bg-teal-700"
                onClick={handlePopupAktivasi}
              >
                Aktivasi Anggota
              </Button>
              {popupVisibleAktifasi && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
                  <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-2xl">
                    <h2 className="text-lg font-semibold text-gray-800">
                      Apakah Anda yakin ?
                    </h2>
                    <p className="text-gray-600 mt-2 mb-4">
                      Apakah Anda yakin untuk mengaktifkan anggota menjadi
                      Aktif?
                    </p>
                    <div className="flex justify-center gap-4">
                      <button
                        onClick={handleCancelKeluarAktivasi}
                        className="bg-red-500 text-white px-4 py-2 rounded-md hover:bg-red-700 transition duration-200"
                      >
                        Batal
                      </button>
                      <button
                        onClick={updateAktivasiUser}
                        className="bg-teal-700 text-white px-4 py-2 rounded-md hover:bg-teal-500 transition duration-200"
                      >
                        Ya, Saya Yakin
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </Modal>

      {cancelConfirmOpen && (
        <div
          className="fixed inset-0 z-[9998] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={closeCancelConfirm}
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-sync-title"
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-[0_24px_70px_-12px_rgba(15,23,42,0.45)] ring-1 ring-slate-900/5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-4 p-5 sm:p-6">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600 ring-8 ring-red-50/60">
                <FaExclamationTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3
                  id="cancel-sync-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Batalkan Sinkronisasi Daspen?
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Status anggota akan diubah menjadi{" "}
                  <span className="font-semibold text-slate-800">
                    Belum Terdaftar Daspen
                  </span>{" "}
                  dan nominal Daspen pada By Nominal dinonaktifkan menjadi 0.
                </p>
                {(daspenData?.namaAnggota || daspenData?.nip) && (
                  <div className="mt-3 rounded-xl bg-slate-50 px-3.5 py-3 ring-1 ring-slate-200/80">
                    {daspenData?.namaAnggota && (
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {daspenData.namaAnggota}
                      </p>
                    )}
                    {daspenData?.nip && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        NIP {daspenData.nip}
                      </p>
                    )}
                  </div>
                )}
                <p className="mt-3 flex items-start gap-1.5 text-xs text-slate-500">
                  <FontAwesomeIcon
                    icon={faInfoCircle}
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-500"
                  />
                  Anda dapat menyinkronkan ulang data ini kapan saja dari menu
                  Data Daspen.
                </p>
              </div>
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={closeCancelConfirm}
                disabled={loadingCancel}
                className="inline-flex w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmCancelSync}
                disabled={loadingCancel}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-500/20 transition hover:from-red-700 hover:to-rose-700 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
              >
                {loadingCancel ? (
                  <>
                    <ClipLoader color="#ffffff" size={14} />
                    <span>Membatalkan...</span>
                  </>
                ) : (
                  <>
                    <FaTrashAlt className="h-3.5 w-3.5" />
                    <span>Ya, Batalkan</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const PopupDetail = ({
  selectedRow,
  handleClosePopup,
  fotoBase64,
  handleVerifyUserClick,
  handleRejectUserClick,
  selectedRowIndex,
}) => {
  const [showConfirmReject, setShowConfirmReject] = useState(false);
  const profileImageUrl = "/profile.png";

  const handleRejectConfirmation = () => {
    setShowConfirmReject(false);
    handleRejectUserClick(selectedRow.id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm">
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/10 bg-gradient-to-r from-teal-700 to-emerald-600 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <FaIdCard />
            </span>
            <h2 className="text-base font-bold tracking-tight sm:text-lg">
              Detail Anggota
            </h2>
          </div>
          <button
            onClick={handleClosePopup}
            aria-label="Tutup"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white transition hover:bg-white/25 active:scale-95"
          >
            <FaTimes />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* Profile Image */}
          <div className="flex flex-col items-center gap-2.5">
            <Image
              src={
                fotoBase64[selectedRowIndex]
                  ? `data:image/jpeg;base64,${fotoBase64[selectedRowIndex]}`
                  : profileImageUrl
              }
              width={80}
              height={80}
              alt="Anggota Foto"
              className="h-20 w-20 rounded-full object-cover ring-4 ring-teal-50"
            />
            {!selectedRow.isVerified && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                <FaExclamationCircle className="text-[11px]" />
                Belum Terverifikasi
              </span>
            )}
          </div>

          {/* User Details */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Nama Lengkap
              </p>
              <p className="mt-0.5 break-words text-sm font-semibold text-slate-800">
                {trimText(selectedRow.namaLengkap) || "-"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Email
              </p>
              <p className="mt-0.5 break-words text-sm font-semibold text-slate-800">
                {selectedRow.email || "-"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                NPA PGRI
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-800">
                {selectedRow.npaPgri || "-"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                NIK
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-800">
                {selectedRow.nik || "-"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Cabang
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-800">
                {selectedRow.cabang || "-"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Unit Kerja
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-800">
                {selectedRow.unitKerja || "-"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Nomor HP
              </p>
              <a
                href={`https://wa.me/${cleanPhoneNumber(selectedRow.nomorHp)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 hover:text-emerald-700 hover:underline"
              >
                <FaWhatsapp className="text-base" />
                <span>{selectedRow.nomorHp || "-"}</span>
              </a>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Status Verifikasi
              </p>
              <div className="mt-1.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleVerifyUserClick(selectedRow.id)}
                  aria-label="Verifikasi anggota"
                  title="Verifikasi"
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-600 active:scale-95"
                >
                  <FaCheckCircle /> Verifikasi
                </button>
                <button
                  type="button"
                  onClick={() => setShowConfirmReject(true)}
                  aria-label="Tolak verifikasi anggota"
                  title="Tolak"
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-rose-500 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-600 active:scale-95"
                >
                  <FaTimesCircle /> Tolak
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Popup */}
      {showConfirmReject && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <FaExclamationTriangle className="h-5 w-5" />
            </div>
            <p className="mt-3 text-center text-sm font-semibold text-slate-800">
              Apa Anda yakin tidak memverifikasi Anggota ini?
            </p>
            <div className="mt-5 flex justify-center gap-2.5">
              <button
                type="button"
                className="h-10 flex-1 rounded-xl bg-rose-500 text-sm font-semibold text-white transition hover:bg-rose-600 active:scale-95"
                onClick={handleRejectConfirmation}
              >
                Ya
              </button>
              <button
                type="button"
                className="h-10 flex-1 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 transition hover:bg-slate-50 active:scale-95"
                onClick={() => setShowConfirmReject(false)}
              >
                Tidak
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const Pagination = ({ currentPage, totalPages, onPageChange }) => {
  const getVisiblePages = () => {
    const pages = [];
    const maxVisiblePages = 4;
    let startPage = Math.max(1, currentPage);
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }

    return pages;
  };

  if (totalPages <= 1) return null;

  return (
    <div className="mt-4 flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm sm:flex-row">
      <p className="text-xs text-slate-500 sm:text-sm">
        Halaman{" "}
        <span className="font-bold text-slate-800">{currentPage + 1}</span>{" "}
        dari <span className="font-bold text-slate-800">{totalPages}</span>
      </p>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(0)}
          disabled={currentPage === 0}
          aria-label="Halaman pertama"
          title="Halaman pertama"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-600 shadow-sm transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200 disabled:hover:bg-white disabled:hover:text-slate-600"
        >
          <FaAngleDoubleLeft />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(Math.max(currentPage - 1, 0))}
          disabled={currentPage === 0}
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
            onClick={() => onPageChange(page - 1)}
            className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-sm font-semibold transition ${
              page - 1 === currentPage
                ? "bg-teal-600 text-white shadow-sm shadow-teal-600/25"
                : "border border-slate-200 bg-white text-slate-600 hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700"
            }`}
          >
            {page}
          </button>
        ))}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(currentPage + 1, totalPages - 1))}
          disabled={currentPage === totalPages - 1}
          aria-label="Halaman berikutnya"
          title="Berikutnya"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-600 shadow-sm transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200 disabled:hover:bg-white disabled:hover:text-slate-600"
        >
          <FaChevronRight />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(totalPages - 1)}
          disabled={currentPage === totalPages - 1}
          aria-label="Halaman terakhir"
          title="Halaman terakhir"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-600 shadow-sm transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200 disabled:hover:bg-white disabled:hover:text-slate-600"
        >
          <FaAngleDoubleRight />
        </button>
      </div>
    </div>
  );
};

export default DataAnggota;
