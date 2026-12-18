"use client";
import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import { useRouter } from "next/navigation";
import HeaderMenu from "@/app/_components/HeaderMenu";
import HeaderMobile from "@/app/_components/HeaderMobile";
import Sidebar from "@/app/_components/Sidebar";
import { useAuth } from "@/app/AuthContext";
import GlobalApi, { BASE_URL } from "@/app/_utils/GlobalApi";

import {
  FaPrint,
  FaFileExcel,
  FaRegClock,
  FaCheckCircle,
  FaExclamationTriangle,
} from "react-icons/fa";

// Components
import NotificationPopup from "./components/NotificationPopup";
import MemberRow from "./components/MemberRow";
import EditFinanceModal from "./components/EditFinanceModal";
import MemberDetailModal from "./components/MemberDetailModal";
import FilterSection from "./components/FilterSection";
import SummaryBanner from "./components/SummaryBanner";
import BackupConfirmModal from "./components/BackupConfirmModal";
import SummaryStats from "./components/SummaryStats";

// Utils
import {
  formatTanggal,
  processApiResponse,
  processData,
  getTotalSumbangan,
} from "./utils/rekapUtils";
import {
  handlePrintSingle,
  handlePrintLogic,
  exportToExcelLogic,
  exportPotonganBankLogic,
  exportMandiriLogic,
} from "./utils/exportUtils";

const getMemberSelectionKey = (member) =>
  [
    member.nip || "",
    member.npaPgri || "",
    member.unitKerja || "",
    member.namaAnggota || "",
  ].join("|");

const matchesMemberSearch = (member, query) => {
  const normalizedQuery = String(query || "")
    .trim()
    .toLowerCase();
  if (!normalizedQuery) return true;

  return [member.namaAnggota, member.npaPgri, member.nomorRekening].some(
    (value) =>
      String(value || "")
        .toLowerCase()
        .includes(normalizedQuery),
  );
};

const normalizeLainLainLabel = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^iuran\s+/, "");

const matchesLainLainDetail = (detailName, posName) => {
  const normalizedDetail = normalizeLainLainLabel(detailName);
  const normalizedPos = normalizeLainLainLabel(posName);
  if (!normalizedDetail || !normalizedPos) return false;
  if (normalizedDetail === normalizedPos) return true;
  if (normalizedDetail.includes("hut") && normalizedPos.includes("hut")) {
    const detailDigits = (normalizedDetail.match(/\d/g) || []).join("");
    const posDigits = (normalizedPos.match(/\d/g) || []).join("");
    if (detailDigits && posDigits) return detailDigits === posDigits;
    return !posDigits;
  }
  return false;
};

const toResetAmount = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
};

const getLainLainDetailAmount = (member, posName) => {
  const details = Array.isArray(member?.detailSumbangan)
    ? member.detailSumbangan
    : [];
  return details
    .filter((item) =>
      matchesLainLainDetail(
        String(
          item?.namaSumbangan ||
            item?.jenis ||
            item?.namaIuran ||
            item?.nama ||
            "",
        ),
        posName,
      ),
    )
    .reduce(
      (total, item) =>
        total +
        toResetAmount(item?.jumlah ?? item?.defaultJumlah ?? 0),
      0,
    );
};

const getMemberResetAmount = (member, optionOrValue) => {
  const option =
    optionOrValue && typeof optionOrValue === "object" ? optionOrValue : null;
  const value = option ? option.value : optionOrValue;
  const valueText = String(value || "");

  if (option?.kind === "lainLain" || valueText.startsWith("lainLain:")) {
    const posName = option?.name || valueText.slice("lainLain:".length);
    return getLainLainDetailAmount(member, posName);
  }

  if (valueText === "lain_lain") {
    return toResetAmount(member?.sumbangan);
  }

  return toResetAmount(member?.[valueText]);
};

const RESET_FIELD_KEYS = [
  "pgri",
  "sanduka",
  "daspen",
  "derap",
  "kalender",
  "lain_lain",
];

const RESET_OPTIONS = [
  { label: "PGRI", value: "pgri" },
  { label: "SANDUKA", value: "sanduka" },
  { label: "DASPEN", value: "daspen" },
  { label: "DERAP", value: "derap" },
  { label: "KALENDER", value: "kalender" },
  { label: "LAIN-LAIN (SEMUA POS)", value: "lain_lain" },
];

function RekapAnggota() {
  // --- States ---
  const [data, setData] = useState([]);
  const [originalRekapData, setOriginalRekapData] = useState([]);
  const { token, loading: authLoading } = useAuth();
  const router = useRouter();

  const [originalCabangList, setOriginalCabangList] = useState([]);
  const [filteredCabangList, setFilteredCabangList] = useState([]);
  const [selectedCabang, setSelectedCabang] = useState("");
  const [showCabangDropdown, setShowCabangDropdown] = useState(false);
  const [searchCabang, setSearchCabang] = useState("");

  const [unitKerjaList, setUnitKerjaList] = useState([]);
  const [filteredUnitKerja, setFilteredUnitKerja] = useState([]);
  const [selectedUnitKerja, setSelectedUnitKerja] = useState("");
  const [unitKerjaInput, setUnitKerjaInput] = useState("");
  const [showUnitKerjaDropdown, setShowUnitKerjaDropdown] = useState(false);
  const [searchUnitKerja, setSearchUnitKerja] = useState("");

  const [namaAnggotaInput, setNamaAnggotaInput] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadButton, setLoadButton] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [notification, setNotification] = useState(null);
  const [selectedMemberKeys, setSelectedMemberKeys] = useState([]);
  const [isResetModalVisible, setIsResetModalVisible] = useState(false);
  const [selectedResetTypes, setSelectedResetTypes] = useState([]);
  const [resetPosLainLain, setResetPosLainLain] = useState([]);
  const [isLoadingResetPosLainLain, setIsLoadingResetPosLainLain] =
    useState(true);
  const [isResetting, setIsResetting] = useState(false);
  const [resetReport, setResetReport] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Progressive Rendering States
  const [displayLimit, setDisplayLimit] = useState(100);
  const loadMoreRef = useRef(null);

  // Modal States
  const [isPopupVisible, setIsPopupVisible] = useState(false);
  const [selectedMember, setSelectedMember] = useState(null);
  const [dataNpa, setDataNpa] = useState(null);
  const [fotoBase64, setFotoBase64] = useState(null);
  const [nomorRekening, setNomorRekening] = useState("");
  const nextMonthDate = new Date();
  nextMonthDate.setMonth(nextMonthDate.getMonth() + 1);

  const [selectedMonth, setSelectedMonth] = useState(
    nextMonthDate.getMonth() + 1,
  );
  const [selectedYear, setSelectedYear] = useState(nextMonthDate.getFullYear());
  const monthNames = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ];
  const currentYear = new Date().getFullYear();
  const yearOptions = useMemo(() => {
    const start = currentYear - 5;
    return Array.from({ length: 11 }, (_, i) => start + i);
  }, [currentYear]);
  const [nominalBaruList, setNominalBaruList] = useState({});
  const [resetKeys, setResetKeys] = useState([]);
  const [sumbanganList, setSumbanganList] = useState([]);
  const [addedCategories, setAddedCategories] = useState([]);
  const [manualInputs, setManualInputs] = useState({});
  const [newValues, setNewValues] = useState({});
  const [grandTotal, setGrandTotal] = useState(0);
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedKategori, setSelectedKategori] = useState("");
  const [selectedKeterangan, setSelectedKeterangan] = useState("");
  const [keteranganLainLain, setKeteranganLainLain] = useState([]);
  const [standardIuranList, setStandardIuranList] = useState([]);
  const [notifDaspen, setNotifDaspen] = useState(null);

  const resetOptions = useMemo(
    () => [
      ...RESET_OPTIONS,
      ...resetPosLainLain
        .filter((item) => item?.nama)
        .map((item) => ({
          label: item.nama,
          value: `lainLain:${item.nama}`,
          kind: "lainLain",
          name: item.nama,
          nominal:
            (parseInt(item.peruntukanProvinsi, 10) || 0) +
            (parseInt(item.peruntukanKabupaten, 10) || 0) +
            (parseInt(item.peruntukanCabang, 10) || 0),
        })),
    ],
    [resetPosLainLain],
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [dataIuran, setDataIuran] = useState(null);
  const [isBackupModalVisible, setIsBackupModalVisible] = useState(false);
  const [daspenValue, setDaspenValue] = useState(0);
  const [provDaspenValue, setProvDaspenValue] = useState(0); // Simpan nilai prov untuk sinkronisasi otomatis
  const [nipValue, setNipValue] = useState("");
  const [idIuran, setIdIuran] = useState(null);
  const [statusPegawai, setStatusPegawai] = useState(null);
  const [idByNominal, setIdByNominal] = useState(null);
  const cekRole = sessionStorage.getItem("role");

  // Computed values for Modal
  const groupedIuran = useMemo(() => {
    if (!selectedMember) return [];

    // 1. Definisikan kategori utama (Base)
    const baseKeys = ["pgri", "sanduka", "daspen", "derap", "kalender"];
    const base = [
      { key: "pgri", iuran: selectedMember.pgri },
      { key: "sanduka", iuran: selectedMember.sanduka },
      { key: "daspen", iuran: daspenValue },
      { key: "derap", iuran: selectedMember.derap },
      { key: "kalender", iuran: selectedMember.kalender },
    ];

    // 2. Ambil detail sumbangan (Lain-Lain) yang sudah ada di database
    // Gunakan Map untuk memastikan tidak ada duplikat berdasarkan nama (case-insensitive)
    const existingMap = new Map();
    (selectedMember.detailSumbangan || []).forEach((s) => {
      let rawName = s.namaSumbangan || "";
      if (/hut/i.test(rawName)) {
        const year = selectedYear || new Date().getFullYear();
        rawName = `Iuran Hut ${year - 1945} PGRI`;
      }
      const lowKey = rawName.toLowerCase().trim();
      // Jangan masukkan jika ini sebenarnya adalah kategori base
      if (baseKeys.includes(lowKey)) return;

      if (!existingMap.has(lowKey)) {
        existingMap.set(lowKey, {
          key: lowKey,
          label: rawName,
          iuran: s.jumlah,
          defaultJumlah: s.defaultJumlah || s.jumlah,
          manualJumlah: s.manualJumlah || 0,
          isExistingSumbangan: true,
        });
      }
    });
    const existingSumbangan = Array.from(existingMap.values());

    // 3. Gabungkan dengan kategori yang ditambahkan manual di sesi ini
    const extra = addedCategories.map((cat) => {
      const lowKey = cat.key.toLowerCase().trim();
      return {
        key: lowKey,
        label: cat.label,
        iuran: newValues[lowKey] || 0,
      };
    });

    // 4. Filter extra:
    // - Jangan masukkan jika sudah ada di base
    // - Jangan masukkan jika sudah ada di existingSumbangan
    const filteredExtra = extra.filter(
      (e) => !baseKeys.includes(e.key) && !existingMap.has(e.key),
    );

    return [...base, ...existingSumbangan, ...filteredExtra];
  }, [selectedMember, daspenValue, addedCategories, newValues]);

  useEffect(() => {
    let total = groupedIuran.reduce((sum, item) => {
      const isReset = resetKeys.includes(item.key);
      const awalnya = parseInt(item.defaultJumlah ?? item.iuran ?? 0);
      const val = isReset ? 0 : awalnya + (nominalBaruList[item.key] || 0);
      return sum + val;
    }, 0);

    setGrandTotal(total);
  }, [groupedIuran, resetKeys, nominalBaruList]);

  // --- Fetch Keterangan Lain-Lain dari API ---
  useEffect(() => {
    const fetchData = async () => {
      try {
        // 1. Fetch Nama Pos Lain-Lain
        let responseLain = await GlobalApi.getPosLainLainNames();
        const actualLain = Array.isArray(responseLain)
          ? responseLain
          : responseLain?.data || [];
        setKeteranganLainLain(actualLain);

        // 2. Fetch Iuran Standar (PGRI, Kalender, Derap, dll)
        let responseStd = await GlobalApi.getIuranByFilter("");
        const actualStd = Array.isArray(responseStd)
          ? responseStd
          : responseStd?.data || [];
        setStandardIuranList(actualStd);
      } catch (error) {
        console.error("❌ Gagal mengambil data inisialisasi:", error);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    const fetchResetPosLainLain = async () => {
      try {
        const response = await GlobalApi.getPosLainLain();
        const posList = Array.isArray(response)
          ? response
          : response?.data || [];
        setResetPosLainLain(posList);
      } catch (error) {
        console.error("Gagal mengambil pilihan reset lain-lain:", error);
      } finally {
        setIsLoadingResetPosLainLain(false);
      }
    };

    fetchResetPosLainLain();
  }, []);

  const [filesDataMap, setFilesDataMap] = useState({});
  const [filesKategoriMap, setFilesKategoriMap] = useState({});
  const [open, setOpen] = useState(false);

  const cabangRef = useRef(null);
  const unitKerjaRef = useRef(null);
  const namaInputRef = useRef(null);
  const dropdownRef = useRef(null);
  const lastUpdatedMemberRef = useRef(null);
  const [lastUpdatedMemberNip, setLastUpdatedMemberNip] = useState(null);
  const [showRekapDropdown, setShowRekapDropdown] = useState(false);
  const rekapDropdownRef = useRef(null);

  const profileImageUrl = "/profile.png";

  // --- Derived Data ---
  const groupedData = useMemo(() => processData(data), [data]);
  const allMembersForReset = useMemo(
    () =>
      processData(originalRekapData).flatMap((group) =>
        group.members.map((member) => ({
          ...member,
          cabang: group.cabang,
          unitKerja: group.unitKerja,
        })),
      ),
    [originalRekapData],
  );
  const selectedMembersForReset = useMemo(
    () =>
      allMembersForReset.filter((member) =>
        selectedMemberKeys.includes(getMemberSelectionKey(member)),
      ),
    [allMembersForReset, selectedMemberKeys],
  );
  const selectedResetableDataCount = useMemo(
    () =>
      selectedMembersForReset.reduce(
        (total, member) =>
          total +
          RESET_FIELD_KEYS.filter(
            (field) => getMemberResetAmount(member, field) > 0,
          ).length,
        0,
      ),
    [selectedMembersForReset],
  );
  const selectedResetDataCount = useMemo(() => {
    if (selectedResetTypes.length === 0) return 0;
    const resetsAllLainLain = selectedResetTypes.includes("lain_lain");

    return selectedMembersForReset.reduce((total, member) => {
      const memberCount = selectedResetTypes.reduce((subtotal, type) => {
        if (
          resetsAllLainLain &&
          typeof type === "string" &&
          type.startsWith("lainLain:")
        ) {
          return subtotal;
        }
        const option = resetOptions.find((item) => item.value === type);
        return (
          subtotal +
          (getMemberResetAmount(member, option || type) > 0 ? 1 : 0)
        );
      }, 0);
      return total + memberCount;
    }, 0);
  }, [resetOptions, selectedMembersForReset, selectedResetTypes]);

  const stats = useMemo(() => {
    const initial = {
      pgri: 0,
      sanduka: 0,
      daspen: 0,
      derap: 0,
      kalender: 0,
      sumbangan: 0,
      total: 0,
      unitKerjaCount: new Set(),
      memberCount: data.length,
    };

    data.forEach((item) => {
      initial.pgri += parseInt(item.pgri || 0);
      initial.sanduka += parseInt(item.sanduka || 0);
      initial.daspen += parseInt(item.daspen || 0);
      initial.derap += parseInt(item.derap || 0);
      initial.kalender += parseInt(item.kalender || 0);
      initial.sumbangan += getTotalSumbangan(item);
      initial.total += parseInt(item.totalIuran || 0);
      if (item.unitKerja) initial.unitKerjaCount.add(item.unitKerja);
    });

    return {
      ...initial,
      unitKerjaCount: initial.unitKerjaCount.size,
    };
  }, [data]);

  // --- Effects ---
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        rekapDropdownRef.current &&
        !rekapDropdownRef.current.contains(event.target)
      ) {
        setShowRekapDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const fetchBaseData = async () => {
      try {
        const [cabangRes, unitKerjaRes] = await Promise.all([
          GlobalApi.getCabang(),
          GlobalApi.getUnitKerja(),
        ]);
        const sortedCabang = cabangRes.data.sort((a, b) =>
          (a.kecamatan || "").localeCompare(b.kecamatan || ""),
        );
        const sortedUnitKerja = unitKerjaRes.data.sort((a, b) =>
          (a.unitKerja || "").localeCompare(b.unitKerja || ""),
        );
        setOriginalCabangList(sortedCabang);
        setFilteredCabangList(sortedCabang);
        setUnitKerjaList(sortedUnitKerja);
      } catch (err) {
        console.error("Error fetching base data:", err);
      }
    };
    fetchBaseData();
  }, []);

  const selectedCabangRef = useRef(selectedCabang);
  const selectedUnitKerjaRef = useRef(selectedUnitKerja);
  const namaAnggotaInputRef = useRef(namaAnggotaInput);

  useEffect(() => {
    selectedCabangRef.current = selectedCabang;
  }, [selectedCabang]);

  useEffect(() => {
    selectedUnitKerjaRef.current = selectedUnitKerja;
  }, [selectedUnitKerja]);

  useEffect(() => {
    namaAnggotaInputRef.current = namaAnggotaInput;
  }, [namaAnggotaInput]);

  const fetchInitialData = useCallback(
    async (preserveFilters = false) => {
      // Beri jeda singkat untuk memastikan session/token di browser benar-benar siap
      await new Promise((resolve) => setTimeout(resolve, 100));

      const currentToken = token || sessionStorage.getItem("authToken");
      if (!currentToken && !sessionStorage.getItem("role")) return;

      setLoading(true);
      try {
        const storedRole = sessionStorage.getItem("role");
        const storedCabang = sessionStorage.getItem("cabang");

        let response;
        // Kembalikan: Hanya ADMIN yang dibatasi cabangnya secara otomatis
        // SUPERADMIN tetap melihat semua data secara default ("")
        if (storedRole === "ADMIN" && storedCabang) {
          setIsAdmin(true);
          if (!preserveFilters) {
            setSelectedCabang(storedCabang);
          }
          response = await GlobalApi.getNominalAggregatedData(storedCabang);
        } else {
          setIsAdmin(storedRole === "ADMIN");
          if (!preserveFilters) {
            setSelectedCabang("");
          }
          response = await GlobalApi.getNominalAggregatedData("");
        }

        const apiData = Array.isArray(response)
          ? response
          : response?.data || [];

        // 1. Ambil data file (Daspen prov) lebih awal agar bisa disinkronkan
        let fileMap = {};
        let kategoriMap = {};
        try {
          const filesResponse = await GlobalApi.getAllFiles();
          if (Array.isArray(filesResponse)) {
            filesResponse.forEach((f) => {
              if (f.nip) fileMap[f.nip] = f.sumbangan;
              if (f.nip && f.kategoriDaspen) kategoriMap[f.nip] = f.kategoriDaspen;
            });
            setFilesDataMap(fileMap);
            setFilesKategoriMap(kategoriMap);
          }
        } catch (fileErr) {
          console.warn("Could not fetch secondary files data:", fileErr);
        }

        const processedData = processApiResponse(apiData, null, false);

        // 2. Sinkronkan data daspen dengan data prov (fileMap) secara otomatis
        const syncedData = processedData.map((item) => {
          if (item.nip && fileMap[item.nip]) {
            const provValue = parseInt(fileMap[item.nip]);
            const currentValue = parseInt(item.daspen || 0);
            // Hanya sinkronkan jika nilainya bukan 0 (berarti belum dihapus sengaja)
            // dan nilainya berbeda dengan data provinsi
            if (currentValue !== 0 && currentValue !== provValue) {
              const diff = provValue - currentValue;
              return {
                ...item,
                daspen: provValue,
                totalIuran: parseInt(item.totalIuran || 0) + diff,
              };
            }
          }
          return item;
        });

        const regularData = syncedData.filter(
          (item) => !(item.cabang === "Total" && !item.unitKerja),
        );

        setOriginalRekapData(regularData);

        if (preserveFilters) {
          const activeCabang = selectedCabangRef.current;
          const activeUnitKerja = selectedUnitKerjaRef.current;
          const activeNama = namaAnggotaInputRef.current;

          const filtered = regularData.filter((item) => {
            const matchCabang =
              !activeCabang ||
              item.cabang?.toLowerCase() === activeCabang.toLowerCase();
            const matchUnit =
              !activeUnitKerja ||
              item.unitKerja?.toLowerCase() === activeUnitKerja.toLowerCase();
            const matchName = matchesMemberSearch(item, activeNama);
            return matchCabang && matchUnit && matchName;
          });
          setData(filtered);
        } else {
          setSelectedUnitKerja("");
          setUnitKerjaInput("");
          setNamaAnggotaInput("");
          setData(regularData);
        }
        setLoading(false);
      } catch (err) {
        console.error("Error fetching initial data:", err);
        setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    // Hanya ambil data jika AuthContext sudah selesai loading
    if (!authLoading) {
      fetchInitialData(false);
    }
  }, [fetchInitialData, authLoading, token]);

  // Progressive Rendering Logic
  const memoizedFlattenedMembers = useMemo(() => {
    return [...groupedData]
      .sort((a, b) => a.unitKerja.localeCompare(b.unitKerja))
      .flatMap((group) =>
        group.members.map((member) => ({
          ...member,
          cabang: group.cabang,
          unitKerja: group.unitKerja,
        })),
      );
  }, [groupedData]);

  const handleToggleMemberSelection = useCallback((member) => {
    const memberKey = getMemberSelectionKey(member);
    setSelectedMemberKeys((currentKeys) =>
      currentKeys.includes(memberKey)
        ? currentKeys.filter((key) => key !== memberKey)
        : [...currentKeys, memberKey],
    );
  }, []);

  const openResetModal = () => {
    setSelectedResetTypes([]);
    setResetReport(null);
    setIsResetting(false);
    setIsResetModalVisible(true);
  };

  const closeResetModal = () => {
    if (isResetting) return;
    setIsResetModalVisible(false);
    setSelectedResetTypes([]);
  };

  const closeResetReport = () => {
    setResetReport(null);
    setIsResetModalVisible(false);
    setSelectedResetTypes([]);
  };

  const handleResetKeuangan = async () => {
    if (
      isResetting ||
      selectedMembersForReset.length === 0 ||
      selectedResetTypes.length === 0 ||
      selectedResetDataCount === 0
    ) {
      return;
    }

    const members = selectedMembersForReset.map((member) => ({
      id: member.idByNominal,
      npa: member.npaPgri,
      nip: member.nip,
      nama: member.namaAnggota,
    }));

    if (members.some((member) => !member.id)) {
      setNotification({
        type: "error",
        message: "ID anggota tidak valid. Muat ulang data lalu coba lagi.",
      });
      return;
    }

    setIsResetting(true);
    try {
      const response = await GlobalApi.resetKeuanganAnggota({
        members,
        categories: selectedResetTypes,
      });

      setResetReport(response);
      setIsResetModalVisible(false);
      setSelectedResetTypes([]);

      const succeededIds = new Set(
        (response?.results || [])
          .filter((result) => result?.success)
          .map((result) => String(result.id)),
      );
      if (succeededIds.size > 0) {
        setSelectedMemberKeys((currentKeys) =>
          currentKeys.filter((key) => {
            const member = selectedMembersForReset.find(
              (item) => getMemberSelectionKey(item) === key,
            );
            if (!member) return true;
            return !succeededIds.has(String(member.idByNominal));
          }),
        );
      }

      if (response?.allVerified) {
        setNotification({
          type: "success",
          message: `Reset keuangan ${response.successCount} anggota berhasil diverifikasi.`,
        });
      } else if (response?.successCount > 0) {
        setNotification({
          type: "error",
          message: `Reset selesai, namun verifikasi belum sepenuhnya sesuai (${response.failedCount ?? 0} gagal).`,
        });
      } else {
        setNotification({
          type: "error",
          message:
            response?.results?.[0]?.message ||
            "Reset keuangan gagal diproses.",
        });
      }

      await fetchInitialData(true);
    } catch (error) {
      console.error("Gagal reset keuangan:", error);
      setNotification({
        type: "error",
        message:
          error?.response?.data?.message ||
          error?.message ||
          "Gagal mereset keuangan anggota.",
      });
    } finally {
      setIsResetting(false);
    }
  };

  useEffect(() => {
    if (displayLimit >= memoizedFlattenedMembers.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setDisplayLimit((prev) => prev + 500);
        }
      },
      { threshold: 0, rootMargin: "100px" },
    );
    if (loadMoreRef.current) observer.observe(loadMoreRef.current);
    return () => {
      if (loadMoreRef.current) observer.unobserve(loadMoreRef.current);
    };
  }, [memoizedFlattenedMembers.length, displayLimit]);

  // Search Debounce
  useEffect(() => {
    const handler = setTimeout(() => {
      performSearch(debouncedSearchQuery);
    }, 500);
    return () => clearTimeout(handler);
  }, [debouncedSearchQuery]);

  // --- Handlers ---
  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

  const handleCabangClick = () => {
    setFilteredCabangList(originalCabangList);
    setShowCabangDropdown(true);
  };

  const handleCabangSearch = (query) => {
    setSearchCabang(query);
    const filtered = originalCabangList.filter((c) =>
      c.kecamatan.toLowerCase().includes(query.toLowerCase()),
    );
    setFilteredCabangList(filtered);
  };

  const handleSelectCabang = async (cabang) => {
    const cabName = cabang?.kecamatan || "";
    setSelectedCabang(cabName);
    setShowCabangDropdown(false);
    setSelectedUnitKerja("");
    setUnitKerjaInput("");
    setNamaAnggotaInput("");

    const filteredUnit = unitKerjaList.filter(
      (u) => u.cabang?.toLowerCase() === cabName.toLowerCase(),
    );
    setFilteredUnitKerja(filteredUnit);

    if (!cabName) {
      setData(originalRekapData);
      return;
    }

    const filteredData = originalRekapData.filter(
      (item) => item.cabang?.toLowerCase() === cabName.toLowerCase(),
    );
    setData(filteredData);
  };

  const handleUnitKerjaChange = (e) => {
    const input = e.target.value;
    setUnitKerjaInput(input);
    setSelectedUnitKerja(input);
    if (!selectedCabang) return;

    const filtered = unitKerjaList.filter(
      (u) =>
        u.cabang?.toLowerCase() === selectedCabang.toLowerCase() &&
        u.unitKerja.toLowerCase().includes(input.toLowerCase()),
    );
    setFilteredUnitKerja(filtered);
    setShowUnitKerjaDropdown(true);

    const filteredData = originalRekapData.filter(
      (item) =>
        item.cabang?.toLowerCase() === selectedCabang.toLowerCase() &&
        (input === "" ||
          item.unitKerja?.toLowerCase().includes(input.toLowerCase())) &&
        matchesMemberSearch(item, namaAnggotaInput),
    );
    setData(filteredData);
  };

  const handleUnitKerjaFocus = () => {
    if (selectedCabang) setShowUnitKerjaDropdown(true);
  };

  const handleUnitKerjaClick = () => {
    if (!selectedCabang) return;
    const filtered = unitKerjaList.filter(
      (u) => u.cabang?.toLowerCase() === selectedCabang.toLowerCase(),
    );
    setFilteredUnitKerja(filtered);
    setShowUnitKerjaDropdown(true);
  };

  const handleUnitKerjaSelect = (unitKerja) => {
    const val = unitKerja?.unitKerja || "";
    setSelectedUnitKerja(val);
    setUnitKerjaInput(val);
    setShowUnitKerjaDropdown(false);

    const filteredData = originalRekapData.filter(
      (item) =>
        (!selectedCabang ||
          item.cabang?.toLowerCase() === selectedCabang.toLowerCase()) &&
        (!val || item.unitKerja?.toLowerCase() === val.toLowerCase()) &&
        matchesMemberSearch(item, namaAnggotaInput),
    );
    setData(filteredData);
  };

  const handleUnitKerjaSearch = (query) => {
    setSearchUnitKerja(query);
    const filtered = unitKerjaList.filter(
      (u) =>
        u.cabang?.toLowerCase() === selectedCabang.toLowerCase() &&
        u.unitKerja.toLowerCase().includes(query.toLowerCase()),
    );
    setFilteredUnitKerja(filtered);
  };

  const handleNamaAnggotaInputChange = (e) => {
    setNamaAnggotaInput(e.target.value);
    setDebouncedSearchQuery(e.target.value);
  };

  const performSearch = (query) => {
    const filtered = originalRekapData.filter((item) => {
      const matchCabang =
        !selectedCabang ||
        item.cabang?.toLowerCase() === selectedCabang.toLowerCase();
      const matchUnit =
        !selectedUnitKerja ||
        item.unitKerja?.toLowerCase() === selectedUnitKerja.toLowerCase();
      const matchName = matchesMemberSearch(item, query);
      return matchCabang && matchUnit && matchName;
    });
    setData(filtered);
  };

  const handleSearchClick = useCallback(
    () => performSearch(namaAnggotaInput),
    [performSearch, namaAnggotaInput],
  );

  // Modal Handlers
  const handleMemberClick = useCallback(async (member) => {
    const daspenFromMember = member.daspen ? parseInt(member.daspen) : 0;
    setDaspenValue(daspenFromMember);

    setNipValue(member.nip);
    setSelectedMember(null);
    setDataNpa(null);
    setFotoBase64(null);
    setDataIuran(null);
    setIsPopupVisible(false);
    setIdIuran(null);
    setNotifDaspen(null);
    setProvDaspenValue(0);
    setNomorRekening("");
    setNominalBaruList({});
    setResetKeys([]);
    setAddedCategories([]);
    setManualInputs({});
    setStatusPegawai(member.statusPegawai || null);

    try {
      const fileResponse = await GlobalApi.getFileByNip(member.nip);
      if (fileResponse?.verifikasi === true && fileResponse?.sumbangan) {
        const nominalProv = parseInt(fileResponse.sumbangan);
        setProvDaspenValue(nominalProv);
        // Jangan set daspenValue dulu di sini agar tetap tersembunyi jika database 0
      }
      setNotifDaspen(
        fileResponse?.verifikasi === true &&
          fileResponse?.dataDaspen === true,
      );
    } catch (error) {
      console.error("❌ Gagal mengambil file by NIP:", error);
    }

    try {
      const response = await GlobalApi.cekNpaList([member.npaPgri]);
      setDataNpa(response[0] || null);

      if (response[0]?.foto) {
        try {
          const decodedString = atob(response[0].foto);
          setFotoBase64(decodedString);
        } catch (error) {
          console.error("❌ Error decoding Base64:", error);
          setFotoBase64(null);
        }
      }

      const dataIuran = await GlobalApi.getByIdByNominal(member.idByNominal);
      setDataIuran(dataIuran);
      setIdByNominal(member.idByNominal);
      setIdIuran(dataIuran.id || null);
      setNomorRekening(dataIuran.nomorRekening || "");

      const manualValues = {};
      const manualKeys = ["Pgri", "Sanduka", "Daspen", "Derap", "Kalender"];
      manualKeys.forEach((key) => {
        const manualKey = `manual${key}`;
        if (dataIuran[manualKey] && dataIuran[manualKey] > 0) {
          manualValues[key.toLowerCase()] = dataIuran[manualKey];
        }
      });
      // Isi Penyesuaian tiap sumbangan item dari manualJumlah
      (member.detailSumbangan || []).forEach((s) => {
        const lowKey = s.namaSumbangan.toLowerCase().trim();
        if (["pgri", "sanduka", "daspen", "derap", "kalender"].includes(lowKey))
          return;
        if (s.manualJumlah && parseInt(s.manualJumlah) > 0) {
          manualValues[lowKey] = parseInt(s.manualJumlah);
        }
      });
      setNominalBaruList(manualValues);

      // --- TRIPLE FALLBACK: Pastikan nominal tidak 0 ---
      const profile = response[0] || {};
      const freshMember = {
        ...member,
        pgri:
          dataIuran.defaultPgri && parseInt(dataIuran.defaultPgri) > 0
            ? parseInt(dataIuran.defaultPgri)
            : dataIuran.pgri && parseInt(dataIuran.pgri) > 0
              ? parseInt(dataIuran.pgri) - (parseInt(dataIuran.manualPgri) || 0)
              : member.pgri > 0
                ? parseInt(member.pgri)
                : parseInt(profile.pgri) || 8000,
        sanduka:
          dataIuran.defaultSanduka && parseInt(dataIuran.defaultSanduka) > 0
            ? parseInt(dataIuran.defaultSanduka)
            : dataIuran.sanduka && parseInt(dataIuran.sanduka) > 0
              ? parseInt(dataIuran.sanduka) -
                (parseInt(dataIuran.manualSanduka) || 0)
              : member.sanduka > 0
                ? parseInt(member.sanduka)
                : parseInt(profile.sanduka) || 3000,
        daspen:
          dataIuran.defaultDaspen && parseInt(dataIuran.defaultDaspen) > 0
            ? parseInt(dataIuran.defaultDaspen)
            : dataIuran.daspen && parseInt(dataIuran.daspen) > 0
              ? parseInt(dataIuran.daspen) -
                (parseInt(dataIuran.manualDaspen) || 0)
              : member.daspen > 0
                ? parseInt(member.daspen)
                : parseInt(profile.daspen) || 0,
        derap:
          dataIuran.defaultDerap && parseInt(dataIuran.defaultDerap) > 0
            ? parseInt(dataIuran.defaultDerap)
            : dataIuran.derap && parseInt(dataIuran.derap) > 0
              ? parseInt(dataIuran.derap) -
                (parseInt(dataIuran.manualDerap) || 0)
              : member.derap > 0
                ? parseInt(member.derap)
                : parseInt(profile.derap) || 0,
        kalender:
          dataIuran.defaultKalender && parseInt(dataIuran.defaultKalender) > 0
            ? parseInt(dataIuran.defaultKalender)
            : dataIuran.kalender && parseInt(dataIuran.kalender) > 0
              ? parseInt(dataIuran.kalender) -
                (parseInt(dataIuran.manualKalender) || 0)
              : member.kalender > 0
                ? parseInt(member.kalender)
                : parseInt(profile.kalender) || 0,
      };

      // Set data final sekaligus untuk memicu re-render modal yang akurat
      setSelectedMember(freshMember);

      // --- PERBAIKAN: Daspen hanya muncul jika sudah ada di database ---
      // Jika di database 0 (Belum Input), daspenValue diset 0 agar tidak muncul di modal
      // sesuai permintaan: "jika belom input mka pas di edit daspen gk muncul"
      const finalDaspen =
        dataIuran.daspen && parseInt(dataIuran.daspen) > 0
          ? parseInt(dataIuran.daspen)
          : 0;
      setDaspenValue(finalDaspen);

      if (
        dataIuran?.iuranSumbanganList &&
        Array.isArray(dataIuran.iuranSumbanganList)
      ) {
        setSumbanganList(dataIuran.iuranSumbanganList);
      } else {
        setSumbanganList([]);
      }

      setIsPopupVisible(true);
    } catch (error) {
      console.error("❌ Gagal mengambil data iuran anggota:", error);
    }
  }, []);

  const closePopup = useCallback(() => {
    setIsPopupVisible(false);
    setDataNpa(null);
    setFotoBase64(null);
    setNomorRekening("");
    setResetKeys([]);
    setNominalBaruList({});
    setSumbanganList([]);
    setAddedCategories([]);
    setManualInputs({});
    setDaspenValue(0);
    setProvDaspenValue(0);
    setNipValue("");
    setIdIuran(null);
    setStatusPegawai(null);
    setIdByNominal(null);
  }, []);

  const handleUpdateIuran = async (id, payload) => {
    try {
      // Pastikan ID adalah number untuk endpoint /api/by-nominal/
      const numericId = parseInt(id);
      await GlobalApi.updateByNominal(numericId, payload);
      setNotification({
        type: "success",
        message: "Data berhasil diperbarui!",
      });
      await fetchInitialData(true);
      return true;
    } catch (err) {
      console.error("Error updating iuran:", err);
      setNotification({ type: "error", message: "Gagal memperbarui data." });
      return false;
    }
  };

  const handleDeleteSumbangan = (jenis) => {
    setSumbanganList((prev) =>
      prev.map((s) => (s.jenis === jenis ? { ...s, jumlah: 0 } : s)),
    );
  };

  const handleSave = async () => {
    if (!selectedKategori) return;

    let uniqueKey = selectedKategori.toLowerCase().trim();
    let initialValue = 0;

    // 🔧 helper untuk bersihin string
    const cleanText = (text) =>
      text?.toString().replace(/"/g, "").trim().toLowerCase();

    // 1. Handle uniqueKey khusus lainlain
    if (selectedKategori === "lainlain") {
      uniqueKey =
        selectedKeterangan?.toString().replace(/"/g, "").trim().toLowerCase() ||
        `lain-lain-${Date.now()}`;
    }

    // 2. Ambil standard iuran (fallback jika kosong)
    let currentStdList = standardIuranList;

    if (currentStdList.length === 0) {
      try {
        const responseStd = await GlobalApi.getIuranByFilter("");
        currentStdList = Array.isArray(responseStd)
          ? responseStd
          : responseStd?.data || [];
        setStandardIuranList(currentStdList);
      } catch (e) {
        console.error("On-demand fetch failed:", e);
      }
    }

    // =========================
    // 📅 KALENDER / DERAP
    // =========================
    if (selectedKategori === "kalender" || selectedKategori === "derap") {
      const matchName = selectedKategori.trim().toUpperCase();

      let stdItem = currentStdList.find(
        (item) => item.iuran?.trim().toUpperCase() === matchName,
      );

      if (!stdItem) {
        try {
          const res = await GlobalApi.getIuranByFilter(matchName);
          stdItem = Array.isArray(res) ? res[0] : res?.data?.[0] || res;

          if (stdItem) {
            setStandardIuranList((prev) => [...prev, stdItem]);
          }
        } catch (e) {
          console.error("Specific fetch failed:", e);
        }
      }

      if (stdItem) {
        initialValue =
          parseInt(stdItem.propinsi || 0) +
          parseInt(stdItem.kabupaten || 0) +
          parseInt(stdItem.cabang || 0);
      }

      // fallback API cabang
      const cabangId = selectedMember?.cabang || selectedMember?.user?.cabang;

      if (initialValue === 0 && cabangId) {
        try {
          const apiFunc =
            selectedKategori === "kalender"
              ? GlobalApi.getTableKalender
              : GlobalApi.getTableDerap;

          const res = await apiFunc(selectedMonth, selectedYear, cabangId);

          const data = res?.data?.[0] || res?.[0] || res?.data || res;

          if (data) {
            initialValue = Object.entries(data).reduce((acc, [k, v]) => {
              if (
                [
                  "propinsi",
                  "kabupaten",
                  "cabang",
                  "nominal",
                  "jumlah",
                  "tarif",
                ].some((key) => k.toLowerCase().includes(key)) &&
                !["id", "bulan", "tahun"].includes(k.toLowerCase())
              ) {
                return acc + (parseInt(v) || 0);
              }
              return acc;
            }, 0);
          }
        } catch (e) {
          console.error("API Fallback failed:", e);
        }
      }
    }

    // =========================
    // 📦 LAIN-LAIN (FIXED)
    // =========================
    else if (selectedKategori === "lainlain" && selectedKeterangan) {
      try {
        // console.log("🔍 Nama dipilih:", selectedKeterangan);

        const searchNama = selectedKeterangan
          .toString()
          .replace(/"/g, "")
          .trim();

        const response = await GlobalApi.getPosLainLain();

        const dataList = Array.isArray(response)
          ? response
          : response?.data || [];

        // console.log("📋 Data list:", dataList);

        const matchingItem = dataList.find(
          (item) => cleanText(item.nama) === cleanText(searchNama),
        );

        // console.log("🎯 Matching item:", matchingItem);

        if (matchingItem) {
          initialValue =
            (parseInt(matchingItem.peruntukanProvinsi, 10) || 0) +
            (parseInt(matchingItem.peruntukanKabupaten, 10) || 0) +
            (parseInt(matchingItem.peruntukanCabang, 10) || 0);
          // console.log("💰 Initial value:", initialValue);
        } else {
          console.warn(
            "⚠️ Tidak ditemukan data dengan nama:",
            selectedKeterangan,
          );
          initialValue = 0;
        }
      } catch (error) {
        console.error("❌ Gagal mengambil data lain-lain:", error);
      }
    }

    // =========================
    // 🧮 DASPEN
    // =========================
    else if (selectedKategori === "daspen") {
      initialValue = parseInt(provDaspenValue || daspenValue || 0);
    }

    // =========================
    // 👥 PGRI & SANDUKA
    // =========================
    else if (selectedKategori === "pgri" || selectedKategori === "sanduka") {
      let pgriItem = currentStdList.find(
        (item) => item.iuran?.trim().toUpperCase() === "IURAN PGRI",
      );

      if (!pgriItem) {
        try {
          const res = await GlobalApi.getIuranByFilter("IURAN PGRI");
          pgriItem = Array.isArray(res) ? res[0] : res?.data?.[0] || res;

          if (pgriItem) {
            setStandardIuranList((prev) => [...prev, pgriItem]);
          }
        } catch (e) {
          console.error("PGRI fetch failed:", e);
        }
      }

      if (selectedKategori === "pgri") {
        initialValue = pgriItem
          ? parseInt(pgriItem.pb || 0) +
            parseInt(pgriItem.propinsi || 0) +
            parseInt(pgriItem.kabupaten || 0) +
            parseInt(pgriItem.cabang || 0)
          : 8000;
      } else {
        initialValue = pgriItem?.sanduka
          ? parseInt(pgriItem.sanduka || 0)
          : 3000;
      }
    }

    // =========================
    // 💾 UPDATE STATE
    // =========================
    setNewValues((prev) => ({
      ...prev,
      [uniqueKey]: initialValue,
    }));

    setResetKeys((prev) => prev.filter((k) => k !== uniqueKey));

    if (!addedCategories.some((c) => c.key === uniqueKey)) {
      const labelMap = {
        iuran: "Iuran",
        derap: "Derap",
        kalender: "Kalender",
        lainlain: "Lain-Lain",
        daspen: "Daspen",
        pgri: "PGRI",
        sanduka: "Sanduka",
      };

      setAddedCategories((prev) => [
        ...prev,
        {
          key: uniqueKey,
          label:
            selectedKategori === "lainlain"
              ? uniqueKey
              : labelMap[selectedKategori] || uniqueKey,
          ...(selectedKategori === "lainlain" && selectedKeterangan
            ? { keterangan: uniqueKey }
            : {}),
        },
      ]);
    }

    // =========================
    // 🔄 RESET
    // =========================
    setShowDropdown(false);
    setSelectedKategori("");
    setSelectedKeterangan("");
  };

  const handleUpdateClick = async () => {
    if (!selectedMember) return;
    setLoadButton(true);
    try {
      const tagihanUntukBulan = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-01`;
      const cabangName =
        selectedMember.cabang || selectedMember.user?.cabang || "";

      // Siapkan payload sesuai format yang diminta
      const payload = {
        nomorRekening,
        tagihanUntukBulan,

        // PGRI: Gunakan nominalBaruList untuk tambahan cabang
        defaultPgri: newValues.pgri ?? selectedMember.pgri ?? 0,
        manualPgri: nominalBaruList.pgri || 0,
        pgri:
          (newValues.pgri ?? selectedMember.pgri ?? 0) +
          (nominalBaruList.pgri || 0),

        // SANDUKA
        defaultSanduka: newValues.sanduka ?? selectedMember.sanduka ?? 0,
        manualSanduka: nominalBaruList.sanduka || 0,
        sanduka:
          (newValues.sanduka ?? selectedMember.sanduka ?? 0) +
          (nominalBaruList.sanduka || 0),

        // DASPEN
        defaultDaspen: newValues.daspen ?? provDaspenValue ?? daspenValue ?? 0,
        manualDaspen: nominalBaruList.daspen || 0,
        daspen:
          (newValues.daspen ?? provDaspenValue ?? daspenValue ?? 0) +
          (nominalBaruList.daspen || 0),

        // DERAP
        defaultDerap: newValues.derap ?? selectedMember.derap ?? 0,
        manualDerap: nominalBaruList.derap || 0,
        derap:
          (newValues.derap ?? selectedMember.derap ?? 0) +
          (nominalBaruList.derap || 0),

        // KALENDER
        defaultKalender: newValues.kalender ?? selectedMember.kalender ?? 0,
        manualKalender: nominalBaruList.kalender || 0,
        kalender:
          (newValues.kalender ?? selectedMember.kalender ?? 0) +
          (nominalBaruList.kalender || 0),

        // Gabungkan Added Categories & Sumbangan List tanpa duplikat
        iuranSumbanganList: (() => {
          const baseKeys = ["pgri", "sanduka", "daspen", "derap", "kalender"];
          const itemsMap = new Map();

          // Masukkan existing sumbangan dulu
          (selectedMember.detailSumbangan || []).forEach((s) => {
            const lowKey = s.namaSumbangan.toLowerCase().trim();
            if (baseKeys.includes(lowKey)) return;
            const isReset = resetKeys.includes(lowKey);
            const defaultJml = s.defaultJumlah || s.jumlah || 0;
            const manualJml = nominalBaruList[lowKey] || 0;
            const totalJml = defaultJml + manualJml;
            itemsMap.set(lowKey, {
              jenis: s.namaSumbangan,
              keterangan: s.keterangan || s.namaSumbangan,
              namaSumbangan: s.namaSumbangan,
              namaIuran: s.namaSumbangan,
              jumlah: isReset ? 0 : totalJml,
              defaultJumlah: isReset ? 0 : defaultJml,
              manualJumlah: isReset ? 0 : manualJml,
              cabang: cabangName,
              tagihanUntukBulan,
            });
          });

          // Masukkan added categories (bisa override atau tambah baru)
          addedCategories.forEach((c) => {
            const lowKey = c.key.toLowerCase().trim();
            if (baseKeys.includes(lowKey)) return;
            const catReset = resetKeys.includes(lowKey);
            const catDefault = newValues[lowKey] || 0;
            const catManual = nominalBaruList[lowKey] || 0;
            itemsMap.set(lowKey, {
              jenis: c.label || c.key,
              keterangan: c.keterangan || c.label || c.key,
              namaSumbangan: c.label || c.key,
              namaIuran: c.label || c.key,
              jumlah: catReset ? 0 : catDefault + catManual,
              defaultJumlah: catReset ? 0 : catDefault,
              manualJumlah: catReset ? 0 : catManual,
              cabang: cabangName,
              tagihanUntukBulan,
            });
          });

          return Array.from(itemsMap.values());
        })(),
      };

      // Jika ada yang di-reset (Trash icon), paksa jadi 0 untuk field utama
      resetKeys.forEach((key) => {
        const lowKey = key.toLowerCase().trim();
        if (payload.hasOwnProperty(lowKey)) payload[lowKey] = 0;
        const capitalizedKey = lowKey.charAt(0).toUpperCase() + lowKey.slice(1);
        if (payload.hasOwnProperty(`default${capitalizedKey}`)) {
          payload[`default${capitalizedKey}`] = 0;
          payload[`manual${capitalizedKey}`] = 0;
        }
      });

      const success = await handleUpdateIuran(
        selectedMember.idByNominal,
        payload,
      );
      if (success) closePopup();
    } catch (err) {
      console.error("Update failed:", err);
    } finally {
      setLoadButton(false);
    }
  };

  const handlePrint = useCallback(
    (member) => handlePrintSingle(member, selectedMonth, selectedYear),
    [selectedMonth, selectedYear],
  );

  const exportToExcel = useCallback(
    () =>
      exportToExcelLogic(
        data,
        selectedCabang,
        selectedUnitKerja,
        namaAnggotaInput,
        setIsExporting,
      ),
    [data, selectedCabang, selectedUnitKerja, namaAnggotaInput],
  );

  const handleBackupTarget = () => {
    setIsBackupModalVisible(true);
  };

  const confirmBackupTarget = async () => {
    const tagihanUntukBulan = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-01`;

    try {
      setIsExporting(true);
      const res = await GlobalApi.postToBackupNew(tagihanUntukBulan);
      setNotification({
        type: "success",
        message:
          typeof res === "string" ? res : "Backup Target berhasil diproses!",
      });
      setIsBackupModalVisible(false);
    } catch (err) {
      console.error("Backup Target error:", err);
      const errorMsg =
        err.response?.data || err.message || "Gagal memproses Backup Target.";
      setNotification({
        type: "error",
        message:
          typeof errorMsg === "string"
            ? errorMsg
            : "Gagal memproses Backup Target.",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleRekap = () => {
    setShowRekapDropdown(!showRekapDropdown);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setDataIuran(null);
    setFotoBase64(null);
  };

  // --- Template Rendering ---
  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50 to-white p-0">
      {isMobile ? <HeaderMobile /> : <HeaderMenu />}

      <div className="flex">
        <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} />

        <div
          className={`flex-1 transition-all duration-300 mt-12 px-4 md:px-8 ${isSidebarOpen && !isMobile ? "ml-64" : "ml-0"}`}
        >
          <main className="w-full py-4 md:py-8">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-6">
              <h1 className="text-2xl md:text-3xl font-extrabold flex items-center gap-3 text-gray-800">
                By Nominal
              </h1>

              <div className="flex flex-wrap gap-2 w-full lg:w-auto">
                <div className="flex items-center gap-2 mr-2">
                  <label className="sr-only">Bulan</label>
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                    className="px-3 py-2 border border-gray-200 rounded-lg bg-white text-sm"
                  >
                    {monthNames.map((m, idx) => (
                      <option key={m} value={idx + 1}>
                        {m}
                      </option>
                    ))}
                  </select>

                  <label className="sr-only">Tahun</label>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(Number(e.target.value))}
                    className="px-3 py-2 border border-gray-200 rounded-lg bg-white text-sm"
                  >
                    {yearOptions.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={handlePrint}
                  className="flex-1 lg:flex-none px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors flex items-center justify-center gap-2 text-sm shadow-sm"
                >
                  <FaPrint /> Cetak
                </button>
                <button
                  type="button"
                  onClick={openResetModal}
                  disabled={selectedResetableDataCount === 0}
                  title={
                    selectedResetableDataCount > 0
                      ? `${selectedResetableDataCount} data keuangan dari ${selectedMembersForReset.length} anggota terpilih akan direset`
                      : "Pilih anggota yang memiliki data keuangan untuk direset"
                  }
                  className="flex-1 lg:flex-none px-4 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors text-sm shadow-sm"
                >
                  Reset
                  {selectedResetableDataCount > 0 &&
                    ` (${selectedResetableDataCount})`}
                </button>
                <button
                  onClick={exportToExcel}
                  disabled={isExporting}
                  className="flex-1 lg:flex-none px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors flex items-center justify-center gap-2 text-sm shadow-sm"
                >
                  <FaFileExcel /> {isExporting ? "Exporting..." : "Excel"}
                </button>

                <div
                  className="relative flex-1 lg:flex-none"
                  ref={rekapDropdownRef}
                >
                  <button
                    onClick={handleRekap}
                    className="w-full px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors flex items-center justify-center gap-2 text-sm shadow-sm"
                  >
                    <FaRegClock /> Rekap
                  </button>
                  {showRekapDropdown && (
                    <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-200 rounded-lg shadow-xl z-50 py-1 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-200">
                      <button
                        onClick={() => {
                          exportPotonganBankLogic(
                            groupedData,
                            selectedMonth,
                            selectedYear,
                          );
                          setShowRekapDropdown(false);
                        }}
                        className="w-full text-left px-4 py-3 text-gray-800 hover:bg-gray-100 transition-colors text-sm font-medium border-b border-gray-50"
                      >
                        Potongan Bank
                      </button>
                      <button
                        onClick={() => {
                          exportMandiriLogic(
                            groupedData,
                            selectedMonth,
                            selectedYear,
                          );
                          setShowRekapDropdown(false);
                        }}
                        className="w-full text-left px-4 py-3 text-gray-800 hover:bg-gray-100 transition-colors text-sm font-medium"
                      >
                        Potongan Mandiri
                      </button>
                    </div>
                  )}
                </div>
                {cekRole === "SUPERADMIN" && (
                  <button
                    onClick={handleBackupTarget}
                    disabled={isExporting}
                    className="flex-1 lg:flex-none px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors text-sm shadow-sm"
                  >
                    Backup Target
                  </button>
                )}
              </div>
            </div>

            <FilterSection
              isAdmin={isAdmin}
              selectedCabang={selectedCabang}
              handleCabangClick={handleCabangClick}
              cabangRef={cabangRef}
              showCabangDropdown={showCabangDropdown}
              searchCabang={searchCabang}
              handleCabangSearch={handleCabangSearch}
              handleSelectCabang={handleSelectCabang}
              filteredCabangList={filteredCabangList}
              unitKerjaRef={unitKerjaRef}
              unitKerjaInput={unitKerjaInput}
              handleUnitKerjaChange={handleUnitKerjaChange}
              handleUnitKerjaFocus={handleUnitKerjaFocus}
              handleUnitKerjaClick={handleUnitKerjaClick}
              showUnitKerjaDropdown={showUnitKerjaDropdown}
              searchUnitKerja={searchUnitKerja}
              handleUnitKerjaSearch={handleUnitKerjaSearch}
              handleUnitKerjaSelect={handleUnitKerjaSelect}
              filteredUnitKerja={filteredUnitKerja}
              namaAnggotaInput={namaAnggotaInput}
              handleNamaAnggotaInputChange={handleNamaAnggotaInputChange}
              handleSearchClick={handleSearchClick}
            />

            <SummaryStats stats={stats} isLoading={loading} />

            {/* <SummaryBanner
              totalAnggota={groupedData.reduce((sum, g) => sum + parseInt(g.jumlah), 0)}
              unitKerjaCount={groupedData.length}
            /> */}

            <div className="mb-4 px-4 py-3 bg-white border border-teal-100 rounded-xl shadow-sm flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-2 h-8 bg-teal-500 rounded-full"></div>
                <div>
                  <h3 className="text-sm md:text-base font-bold text-slate-700">
                    Inputan Keuangan untuk bulan{" "}
                    <span className="text-teal-600">
                      {
                        [
                          "Januari",
                          "Februari",
                          "Maret",
                          "April",
                          "Mei",
                          "Juni",
                          "Juli",
                          "Agustus",
                          "September",
                          "Oktober",
                          "November",
                          "Desember",
                        ][selectedMonth - 1]
                      }{" "}
                      {selectedYear}
                    </span>
                  </h3>
                  <p className="text-[10px] text-slate-400 font-medium">
                    Periode penagihan yang sedang diproses
                  </p>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto bg-white rounded-b-lg shadow-xl border border-teal-100">
              <table className="w-full text-left border-collapse md:min-w-[1200px]">
                <thead className="hidden md:table-header-group bg-teal-600 text-white text-sm uppercase sticky top-0 z-10">
                  <tr>
                    <th className="p-3 border-b border-teal-500 text-center w-12">
                      No
                    </th>
                    <th className="p-3 border-b border-teal-500">Cabang</th>
                    <th className="p-3 border-b border-teal-500">Unit Kerja</th>
                    <th className="p-3 border-b border-teal-500">
                      Nama Anggota
                    </th>
                    <th className="p-3 border-b border-teal-500 text-right">
                      PGRI
                    </th>
                    <th className="p-3 border-b border-teal-500 text-right">
                      Sanduka
                    </th>
                    <th className="p-3 border-b border-teal-500 text-right">
                      Daspen
                    </th>
                    <th className="p-3 border-b border-teal-500 text-right">
                      Derap
                    </th>
                    <th className="p-3 border-b border-teal-500 text-right">
                      Kalender
                    </th>
                    <th className="p-3 border-b border-teal-500 text-right">
                      Lain - Lain
                    </th>
                    <th className="p-3 border-b border-teal-500 text-right">
                      Total
                    </th>
                    <th className="p-3 border-b border-teal-500 text-center">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td
                        colSpan={12}
                        className="p-10 text-center text-teal-600 font-medium"
                      >
                        Loading data...
                      </td>
                    </tr>
                  ) : (
                    <>
                      {memoizedFlattenedMembers
                        .slice(0, displayLimit)
                        .map((member, rowIndex) => (
                          <MemberRow
                            key={`${member.unitKerja}-${member.npaPgri}`}
                            member={member}
                            rowIndex={rowIndex}
                            isSelected={selectedMemberKeys.includes(
                              getMemberSelectionKey(member),
                            )}
                            onToggleSelection={handleToggleMemberSelection}
                            filesDataMap={filesDataMap}
                            filesKategoriMap={filesKategoriMap}
                            formatTanggal={formatTanggal}
                            handleMemberClick={handleMemberClick}
                            handlePrintClick={handlePrint}
                          />
                        ))}
                      {displayLimit < memoizedFlattenedMembers.length && (
                        <tr ref={loadMoreRef}>
                          <td
                            colSpan={12}
                            className="p-4 text-center text-gray-400 italic"
                          >
                            Memuat lebih banyak (
                            {memoizedFlattenedMembers.length - displayLimit}{" "}
                            data lagi)...
                          </td>
                        </tr>
                      )}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </main>
        </div>
      </div>

      {/* Modals */}
      {notification && (
        <NotificationPopup
          type={notification.type}
          message={notification.message}
          onClose={() => setNotification(null)}
        />
      )}

      <EditFinanceModal
        isPopupVisible={isPopupVisible}
        closePopup={closePopup}
        dataNpa={dataNpa}
        fotoBase64={fotoBase64}
        profileImageUrl={profileImageUrl}
        nomorRekening={nomorRekening}
        setNomorRekening={setNomorRekening}
        selectedMonth={selectedMonth}
        setSelectedMonth={setSelectedMonth}
        selectedYear={selectedYear}
        setSelectedYear={setSelectedYear}
        groupedIuran={groupedIuran}
        resetKeys={resetKeys}
        setResetKeys={setResetKeys}
        nominalBaruList={nominalBaruList}
        setNominalBaruList={setNominalBaruList}
        sumbanganList={sumbanganList}
        handleDeleteSumbangan={handleDeleteSumbangan}
        addedCategories={addedCategories}
        setAddedCategories={setAddedCategories}
        manualInputs={manualInputs}
        setManualInputs={setManualInputs}
        newValues={newValues}
        setNewValues={setNewValues}
        grandTotal={grandTotal}
        showDropdown={showDropdown}
        setShowDropdown={setShowDropdown}
        selectedKategori={selectedKategori}
        setSelectedKategori={setSelectedKategori}
        selectedKeterangan={selectedKeterangan}
        setSelectedKeterangan={setSelectedKeterangan}
        keteranganLainLain={keteranganLainLain}
        notifDaspen={notifDaspen}
        handleSave={handleSave}
        handleUpdateClick={handleUpdateClick}
        loadButton={loadButton}
      />

      <MemberDetailModal
        isModalOpen={isModalOpen}
        closeModal={closeModal}
        selectedMember={selectedMember}
        dataIuran={dataIuran}
        fotoBase64={fotoBase64}
        profileImageUrl={profileImageUrl}
      />

      <BackupConfirmModal
        isVisible={isBackupModalVisible}
        onClose={() => setIsBackupModalVisible(false)}
        onConfirm={confirmBackupTarget}
        isProcessing={isExporting}
        selectedMonth={selectedMonth}
        selectedYear={selectedYear}
        monthNames={monthNames}
        yearOptions={yearOptions}
        onMonthChange={setSelectedMonth}
        onYearChange={setSelectedYear}
      />

      {isResetModalVisible && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
          onClick={closeResetModal}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-data-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2
                  id="reset-data-title"
                  className="text-xl font-semibold text-gray-900"
                >
                  Reset Data Anggota
                </h2>
                <p className="mt-1 text-sm text-gray-600">
                  Pilih data yang akan di-reset untuk{" "}
                  <strong>{selectedMembersForReset.length} anggota</strong>{" "}
                  terpilih.
                </p>
                <p
                  className={`mt-2 text-sm font-medium ${
                    selectedResetDataCount > 0
                      ? "text-teal-700"
                      : "text-gray-500"
                  }`}
                  role="status"
                >
                  {selectedResetDataCount > 0
                    ? `${selectedResetDataCount} data akan direset`
                    : selectedResetTypes.length > 0
                      ? "Tidak ada data yang perlu direset pada pilihan ini."
                      : "Belum ada data yang dipilih untuk direset."}
                </p>
              </div>
              <button
                type="button"
                onClick={closeResetModal}
                disabled={isResetting}
                aria-label="Tutup popup reset"
                className="rounded-md px-2 text-2xl leading-none text-gray-500 hover:bg-gray-100 hover:text-gray-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                &times;
              </button>
            </div>

            <div className="space-y-2">
              {resetOptions.map((option) => (
                <label
                  key={option.value}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition ${
                    selectedResetTypes.includes(option.value)
                      ? "border-teal-600 bg-teal-50"
                      : "border-gray-200 hover:border-teal-300"
                  }`}
                >
                  <input
                    type="checkbox"
                    value={option.value}
                    checked={selectedResetTypes.includes(option.value)}
                    disabled={isResetting}
                    onChange={() => {
                      setSelectedResetTypes((currentTypes) =>
                        currentTypes.includes(option.value)
                          ? currentTypes.filter((type) => type !== option.value)
                          : [...currentTypes, option.value],
                      );
                    }}
                    className="h-4 w-4 accent-teal-600 disabled:cursor-not-allowed"
                  />
                  <span className="font-medium text-gray-800">
                    {option.label}
                  </span>
                </label>
              ))}
              {isLoadingResetPosLainLain && (
                <p className="px-1 text-sm text-gray-500">
                  Memuat pilihan lain-lain...
                </p>
              )}
              {!isLoadingResetPosLainLain && resetPosLainLain.length === 0 && (
                <p className="px-1 text-sm text-gray-500">
                  Tidak ada pilihan lain-lain yang tersedia.
                </p>
              )}
            </div>

            {selectedResetTypes.length > 0 && (
              <div className="mt-4 rounded-lg border border-gray-200 p-3">
                <p className="mb-2 text-sm font-medium text-gray-700">
                  Data yang dipilih
                </p>
                <ul className="space-y-3 text-sm text-gray-600">
                  {selectedMembersForReset.slice(0, 5).map((member) => (
                    <li
                      key={getMemberSelectionKey(member)}
                      className="flex flex-col gap-1 border-b border-gray-100 pb-2 last:border-0 last:pb-0"
                    >
                      <span className="font-medium text-gray-800">
                        {member.namaAnggota || "Tanpa nama"}
                      </span>
                      {selectedResetTypes.map((type) => {
                        const option = resetOptions.find(
                          (option) => option.value === type,
                        );
                        const label = option?.label || type;
                        const value = getMemberResetAmount(
                          member,
                          option || type,
                        );

                        return (
                          <span key={type}>
                            {label}: Rp.{" "}
                            {Number(value).toLocaleString("id-ID")}
                          </span>
                        );
                      })}
                    </li>
                  ))}
                  {selectedMembersForReset.length > 5 && (
                    <li className="text-gray-500">
                      dan {selectedMembersForReset.length - 5} anggota lainnya
                    </li>
                  )}
                </ul>
              </div>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeResetModal}
                disabled={isResetting}
                className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={
                  selectedResetDataCount === 0 ||
                  selectedMembersForReset.length === 0 ||
                  isResetting
                }
                onClick={handleResetKeuangan}
                className="rounded-lg bg-teal-600 px-4 py-2 font-medium text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-gray-300"
              >
                {isResetting
                  ? "Memproses Reset..."
                  : selectedResetDataCount > 0
                    ? `Reset Sekarang (${selectedResetDataCount})`
                    : "Reset Sekarang"}
              </button>
            </div>
          </section>
        </div>
      )}

      {resetReport && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
          onClick={closeResetReport}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-verification-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                {resetReport.allVerified ? (
                  <FaCheckCircle className="mt-1 text-2xl text-green-600" />
                ) : (
                  <FaExclamationTriangle className="mt-1 text-2xl text-amber-500" />
                )}
                <div>
                  <h2
                    id="reset-verification-title"
                    className="text-xl font-semibold text-gray-900"
                  >
                    Verifikasi Reset Keuangan
                  </h2>
                  <p className="mt-1 text-sm text-gray-600">
                    {resetReport.allVerified
                      ? "Semua perubahan tersimpan dan terverifikasi di database."
                      : "Periksa kembali hasil reset berikut sebelum melanjutkan."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeResetReport}
                aria-label="Tutup hasil verifikasi reset"
                className="rounded-md px-2 text-2xl leading-none text-gray-500 hover:bg-gray-100 hover:text-gray-800"
              >
                &times;
              </button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-lg bg-gray-50 p-3 text-center">
                <div className="text-xs text-gray-500">Total Anggota</div>
                <div className="text-lg font-semibold text-gray-800">
                  {resetReport.totalMembers ?? resetReport.results?.length ?? 0}
                </div>
              </div>
              <div className="rounded-lg bg-gray-50 p-3 text-center">
                <div className="text-xs text-gray-500">Berhasil</div>
                <div className="text-lg font-semibold text-green-700">
                  {resetReport.successCount ?? 0}
                </div>
              </div>
              <div className="rounded-lg bg-gray-50 p-3 text-center">
                <div className="text-xs text-gray-500">Terverifikasi</div>
                <div className="text-lg font-semibold text-teal-700">
                  {resetReport.verifiedCount ?? 0}
                </div>
              </div>
              <div className="rounded-lg bg-gray-50 p-3 text-center">
                <div className="text-xs text-gray-500">Gagal</div>
                <div className="text-lg font-semibold text-red-700">
                  {resetReport.failedCount ?? 0}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {(resetReport.results || []).map((result, index) => (
                <div
                  key={`${result.id ?? result.npa ?? "member"}-${index}`}
                  className={`rounded-lg border p-4 ${
                    result.verified
                      ? "border-green-200 bg-green-50"
                      : "border-red-200 bg-red-50"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-gray-900">
                        {result.nama || "Tanpa nama"}
                      </p>
                      <p className="text-xs text-gray-600">
                        NPA: {result.npa || "-"} &bull; NIP:{" "}
                        {result.nip || "-"}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        result.verified
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {result.verified
                        ? "Terverifikasi"
                        : "Belum Terverifikasi"}
                    </span>
                  </div>

                  <p
                    className={`mt-2 text-sm ${
                      result.verified ? "text-green-800" : "text-red-800"
                    }`}
                  >
                    {result.message || "-"}
                  </p>

                  {result.before && result.after && (
                    <p className="mt-2 text-xs text-gray-600">
                      Total: Rp.{" "}
                      {Number(result.before.total || 0).toLocaleString("id-ID")}{" "}
                      &rarr; Rp.{" "}
                      {Number(result.after.total || 0).toLocaleString("id-ID")}
                    </p>
                  )}

                  {Array.isArray(result.changes) &&
                    result.changes.length > 0 && (
                      <ul className="mt-2 space-y-1 text-sm text-gray-700">
                        {result.changes.map((change, changeIndex) => (
                          <li
                            key={`${change.category || "change"}-${changeIndex}`}
                            className="flex flex-wrap justify-between gap-2 rounded bg-white/70 px-2 py-1"
                          >
                            <span>{change.label || change.category}</span>
                            <span className="font-medium">
                              Rp.{" "}
                              {Number(change.before || 0).toLocaleString(
                                "id-ID",
                              )}{" "}
                              &rarr; Rp.{" "}
                              {Number(change.after || 0).toLocaleString(
                                "id-ID",
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                </div>
              ))}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={closeResetReport}
                className="rounded-lg bg-teal-600 px-4 py-2 font-medium text-white hover:bg-teal-700"
              >
                Tutup
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default RekapAnggota;
