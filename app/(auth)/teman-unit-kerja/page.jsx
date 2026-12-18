"use client";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  faCalendarAlt,
  faUserTie,
  faHome,
} from "@fortawesome/free-solid-svg-icons";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import HeaderMenu from "@/app/_components/HeaderMenu";
import HeaderMobile from "@/app/_components/HeaderMobile";
import Sidebar from "@/app/_components/Sidebar";
import GlobalApi from "@/app/_utils/GlobalApi";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/app/AuthContext";
import { useRouter } from "next/navigation";
import { ClipLoader } from "react-spinners";
import {
  CreditCard,
  Calendar,
  Briefcase,
  MapPin,
  ShieldCheck,
  Smartphone,
  HeartHandshake,
  Hash,
  Clock,
  CheckCircle2,
  XCircle,
} from "lucide-react";

const safeSession = (key) =>
  typeof window !== "undefined" && typeof sessionStorage !== "undefined"
    ? sessionStorage.getItem(key)
    : null;

const WIB_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

const formatDateTimeWib = (input) => {
  if (!input) return "-";
  const p = (n) => String(n).padStart(2, "0");

  // Data dari register_user (MySQL) sudah dalam waktu lokal WIB.
  if (Array.isArray(input)) {
    const [y, m, d, hh = 0, mi = 0, ss = 0] = input;
    return `${p(d)}-${p(m)}-${y} ${p(hh)}:${p(mi)}:${p(ss)} WIB`;
  }
  if (input instanceof Date) {
    return `${p(input.getDate())}-${p(input.getMonth() + 1)}-${input.getFullYear()} ${p(
      input.getHours(),
    )}:${p(input.getMinutes())}:${p(input.getSeconds())} WIB`;
  }
  const s = String(input).trim();
  if (!s || s === "-") return "-";
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (m) {
    return `${m[3]}-${m[2]}-${m[1]} ${m[4]}:${m[5]}:${m[6] || "00"} WIB`;
  }
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()} ${p(d.getHours())}:${p(
    d.getMinutes(),
  )}:${p(d.getSeconds())} WIB`;
};

const TemanUnitKerja = () => {
  const { token } = useAuth();
  const router = useRouter();
  const [cardsData, setCardsData] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const itemsPerPage = 12;
  const [isMobile, setIsMobile] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showDropdownUnit, setShowDropdownUnit] = useState(false);
  const [showDropdownCabang, setShowDropdownCabang] = useState(false);
  const [unitKerjaOptions, setUnitKerjaOptions] = useState([]);
  const [cabangOptions, setCabangOptions] = useState([]);
  const [queryUnit, setQueryUnit] = useState(
    () => safeSession("unitKerja") || "",
  );
  const [queryCabang, setQueryCabang] = useState(
    () => (safeSession("cabang") === "KABUPATEN" ? "" : safeSession("cabang") || ""),
  );
  const [selectedCabang, setSelectedCabang] = useState(() => {
    const c = safeSession("cabang");
    return c && c !== "KABUPATEN" ? c : "";
  });
  const [selectedUnitKerja, setSelectedUnitKerja] = useState(
    () => safeSession("unitKerja") || "",
  );
  const [fotoBase64, setFotoBase64] = useState("");
  const [queryNama, setQueryNama] = useState("");
  const [debouncedNama, setDebouncedNama] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedNama(queryNama.trim()), 350);
    return () => clearTimeout(timer);
  }, [queryNama]);

  // STATE BARU UNTUK ZOOM FOTO
  const [zoomedImage, setZoomedImage] = useState(null);
  const [selectedMember, setSelectedMember] = useState(null);

  const [role, setRole] = useState(() => safeSession("role"));

  const normalizedRole = String(role || "")
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  const isSuperAdmin =
    normalizedRole === "SUPERADMIN" || normalizedRole === "SUPER_ADMIN";
  const isAdmin = normalizedRole === "ADMIN";
  const isAnggota = !isSuperAdmin && !isAdmin;
  const sessionCabang = safeSession("cabang");
  const sessionUnitKerja = safeSession("unitKerja");

  const fetchTemanUnitKerja = useCallback(
    async (unitKerja, cabang, page, keyword) => {
      try {
        setLoading(true);
        // Batasi query sesuai kewenangan akun (register_admin / register_user).
        const effCabang = isSuperAdmin
          ? cabang && cabang !== "KABUPATEN" ? cabang : null
          : sessionCabang && sessionCabang !== "KABUPATEN" ? sessionCabang : null;
        const effUnit =
          isSuperAdmin || isAdmin ? unitKerja || null : sessionUnitKerja || null;
        const result = await GlobalApi.getAllAnggota(
          page - 1,
          itemsPerPage,
          effCabang,
          effUnit,
          keyword || null,
          "Aktif",
        );
        const activeMembers = result.content || [];
        setCardsData(activeMembers);
        setTotalPages(result.totalPages || 0);
        setFotoBase64(
          activeMembers.map((item) => {
            if (!item.foto) return null;
            try {
              return atob(item.foto);
            } catch (error) {
              console.error("Error decoding Base64 for item:", item, error);
              return null;
            }
          }),
        );
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    },
    [isSuperAdmin, isAdmin, sessionCabang, sessionUnitKerja],
  );

  useEffect(() => {
    if (!token) return;
    fetchTemanUnitKerja(
      selectedUnitKerja,
      selectedCabang,
      currentPage,
      debouncedNama,
    );
  }, [
    token,
    currentPage,
    selectedUnitKerja,
    selectedCabang,
    debouncedNama,
    fetchTemanUnitKerja,
  ]);

  const handlePageChange = (newPage) => {
    if (newPage > 0 && newPage <= totalPages) {
      setCurrentPage(newPage);
    }
  };

  useEffect(() => {
    const userRole = safeSession("role");
    setRole(userRole);
  }, []);

  // Ambil role/cabang/unit kerja dari database (register_admin / register_user).
  useEffect(() => {
    const id = safeSession("userId");
    if (!token || !id) return;
    const peran = String(safeSession("role") || "").toUpperCase().replace(/\s+/g, " ");
    const peranAdmin = ["SUPERADMIN", "SUPER ADMIN", "ADMIN", "PANITIA", "EDITOR"].includes(peran);

    const terapkan = (data, dariAdmin) => {
      if (!data) return;
      if (data.role) {
        setRole(data.role);
        sessionStorage.setItem("role", data.role);
      }
      const cabangDb = data.cabang || "";
      if (cabangDb) {
        sessionStorage.setItem("cabang", cabangDb);
        const nilai = cabangDb === "KABUPATEN" ? "" : cabangDb;
        setSelectedCabang(nilai);
        setQueryCabang(cabangDb === "KABUPATEN" ? "" : cabangDb);
      }
      if (!dariAdmin && data.unitKerja) {
        sessionStorage.setItem("unitKerja", data.unitKerja);
        setSelectedUnitKerja(data.unitKerja);
        setQueryUnit(data.unitKerja);
      }
    };

    const muat = async () => {
      try {
        if (peranAdmin) {
          const a = await GlobalApi.getAdminById(id);
          terapkan(a, true);
        } else {
          const u = await GlobalApi.getUserById(id);
          terapkan(u, false);
        }
      } catch (e) {
        console.error("Gagal memuat kewenangan akun:", e);
      }
    };
    muat();
  }, [token]);

  useEffect(() => {
    if (!token) {
      router.push("/sign-in");
      return;
    }
    const fetchData = async () => {
      try {
        const [unitRes, cabangRes] = await Promise.all([
          GlobalApi.getUnitKerja(),
          GlobalApi.getCabang(),
        ]);
        setUnitKerjaOptions(unitRes.data || []);
        const daftar = (cabangRes.data || [])
          .map((c) => c.kecamatan)
          .filter(Boolean)
          .sort((a, b) => a.localeCompare(b, "id"));
        setCabangOptions(["KABUPATEN", ...daftar]);
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    };
    fetchData();

    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [token, router]);

  const filteredUnitKerja = useMemo(() => {
    const list = unitKerjaOptions || [];
    const scoped =
      selectedCabang && selectedCabang !== "KABUPATEN"
        ? list.filter((u) => u.cabang === selectedCabang)
        : list;
    return scoped
      .slice()
      .sort((a, b) => a.unitKerja.localeCompare(b.unitKerja, "id"));
  }, [unitKerjaOptions, selectedCabang]);

  const handleUnitKerjaChange = (unit) => {
    setSelectedUnitKerja(unit);
    setQueryUnit(unit);
    setShowDropdownUnit(false);
    setCurrentPage(1);
  };

  const handleCabangChange = (cabang) => {
    setSelectedCabang(cabang === "KABUPATEN" ? "" : cabang);
    setQueryCabang(cabang);
    setSelectedUnitKerja("");
    setQueryUnit("");
    setShowDropdownCabang(false);
    setShowDropdownUnit(false);
    setCurrentPage(1);
  };

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = Array.isArray(cardsData)
    ? cardsData.slice(indexOfFirstItem, indexOfLastItem)
    : [];

  useEffect(() => {
    const sidebarState = localStorage.getItem("isSidebarOpen") === "true";
    setIsSidebarOpen(sidebarState);
  }, []);

  const toggleSidebar = () => {
    const newSidebarState = !isSidebarOpen;
    setIsSidebarOpen(newSidebarState);
    localStorage.setItem("isSidebarOpen", newSidebarState);
  };

  const profileImageUrl = "/profile.png";

  const formatDate = (value) => {
    if (!value) return "-";
    if (Array.isArray(value) && value.length >= 3) {
      const p = (n) => String(n).padStart(2, "0");
      return `${p(value[2])}-${p(value[1])}-${value[0]}`;
    }
    const date = new Date(value);
    if (isNaN(date.getTime())) return String(value);
    const p = (n) => String(n).padStart(2, "0");
    return `${p(date.getDate())}-${p(date.getMonth() + 1)}-${date.getFullYear()}`;
  };

  // Tampilkan 8 karakter pertama NIP, sisanya diganti x sejumlah sisa karakter.
  const maskNip = (nip) => {
    if (!nip) return "-";
    const s = String(nip);
    if (s.length <= 8) return s;
    return s.slice(0, 8) + "x".repeat(s.length - 8);
  };

  const isYa = (value) =>
    value === true || String(value || "").trim().toLowerCase() === "ya";

  return (
    <div className="min-h-screen flex flex-col bg-gray-100">
      {isMobile ? <HeaderMobile /> : <HeaderMenu />}
      <div>
        <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} />

        <div
          className={`flex-1 transition-all duration-300 ease-in-out ${
            isSidebarOpen ? "ml-64" : "ml-0"
          }`}
        >
          <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-100 via-gray-100 to-slate-200">
            {/* Container utama */}
            <div className="flex-1 w-full max-w-9xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 md:pt-20 pb-12">
              {/* ====== SEARCH / FILTER ====== */}
              {isAnggota && (
                <div className="mb-6 rounded-xl border border-teal-100 bg-white/80 px-4 py-3 text-sm text-slate-600">
                  Menampilkan anggota sesuai unit kerja akun Anda:{" "}
                  <span className="font-semibold text-teal-700">
                    {sessionUnitKerja || "-"}
                  </span>
                </div>
              )}
              {!isAnggota && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 mb-6 items-end">
                  {/* ====== PENCARIAN NAMA ====== */}
                  <div className="relative w-full">
                    <Label className="block text-sm font-semibold text-gray-700 mb-1.5">
                      Cari Nama / NPA / NIP
                    </Label>
                    <div className="relative">
                      <Input
                        id="searchNama"
                        type="text"
                        className="w-full border border-gray-300 rounded-xl pl-10 pr-9 py-2.5 bg-white shadow-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition-all duration-200"
                        placeholder="Ketik nama anggota..."
                        value={queryNama}
                        onChange={(e) => {
                          setQueryNama(e.target.value);
                          setCurrentPage(1);
                        }}
                      />
                      <svg
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"
                        />
                      </svg>
                      {queryNama && (
                        <button
                          type="button"
                          onClick={() => {
                            setQueryNama("");
                            setCurrentPage(1);
                          }}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-rose-500 text-lg leading-none"
                          aria-label="Hapus pencarian"
                        >
                          &times;
                        </button>
                      )}
                    </div>
                  </div>

                  {/* ====== FILTER CABANG ====== */}
                  {isSuperAdmin ? (
                  <div className="relative w-full">
                    <Label className="block text-sm font-semibold text-gray-700 mb-1.5">
                      Cabang
                    </Label>
                    <div className="relative">
                      <Input
                        type="text"
                        className="w-full border border-gray-300 rounded-xl pl-10 pr-4 py-2.5 bg-white shadow-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition-all duration-200 cursor-pointer"
                        placeholder="Pilih Cabang"
                        value={queryCabang}
                        readOnly
                        onClick={() => {
                          setQueryCabang("");
                          setShowDropdownCabang(true);
                        }}
                      />
                      <svg
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"
                        />
                      </svg>
                    </div>

                    {showDropdownCabang && cabangOptions.length > 0 && (
                      <div className="absolute z-20 mt-2 w-full bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden">
                        <div className="p-2 border-b border-gray-100">
                          <Input
                            type="text"
                            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                            placeholder="Cari Cabang..."
                            value={queryCabang}
                            onChange={(e) => setQueryCabang(e.target.value)}
                            autoFocus
                          />
                        </div>
                        <ul className="max-h-60 overflow-y-auto">
                          <li
                            className="px-4 py-2 text-sm text-gray-500 italic cursor-pointer hover:bg-gray-50"
                            onClick={() => setShowDropdownCabang(false)}
                          >
                            Pilih Cabang
                          </li>
                          {cabangOptions
                            .filter((c) =>
                              c.toLowerCase().includes(queryCabang.toLowerCase()),
                            )
                            .map((c) => (
                              <li
                                key={c}
                                className="px-4 py-2.5 text-sm text-gray-700 cursor-pointer hover:bg-teal-50 hover:text-teal-700 transition-colors"
                                onClick={() => handleCabangChange(c)}
                              >
                                {c}
                              </li>
                            ))}
                        </ul>
                      </div>
                    )}
                  </div>
                  ) : (
                  <div className="relative w-full">
                    <Label className="block text-sm font-semibold text-gray-700 mb-1.5">
                      Cabang
                    </Label>
                    <Input
                      type="text"
                      value={sessionCabang || "KABUPATEN"}
                      readOnly
                      disabled
                      className="w-full border border-gray-200 rounded-xl px-3 py-2.5 bg-gray-100 text-gray-500 shadow-sm cursor-not-allowed"
                    />
                  </div>
                  )}

                  {/* ====== FILTER UNIT KERJA ====== */}
                  <div className="relative w-full">
                  <Label className="block text-sm font-semibold text-gray-700 mb-1.5">
                    Unit Kerja
                  </Label>
                  <div className="relative">
                    <Input
                      type="text"
                      className="w-full border border-gray-300 rounded-xl pl-10 pr-4 py-2.5 bg-white shadow-sm 
                       focus:ring-2 focus:ring-teal-500 focus:border-teal-500 
                       transition-all duration-200 cursor-pointer"
                      placeholder="Pilih Unit Kerja"
                      value={queryUnit}
                      readOnly
                      onChange={(e) => setQueryUnit(e.target.value)}
                      onClick={() => {
                        setQueryUnit("");
                        setShowDropdownUnit(true);
                      }}
                    />
                    {/* Ikon search */}
                    <svg
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"
                      />
                    </svg>
                  </div>

                  {showDropdownUnit && filteredUnitKerja.length > 0 && (
                    <div className="absolute z-20 mt-2 w-full bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden">
                      <div className="p-2 border-b border-gray-100">
                        <Input
                          id="searchInput"
                          type="text"
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm 
                           focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                          placeholder="Cari Unit Kerja..."
                          value={queryUnit}
                          onChange={(e) => setQueryUnit(e.target.value)}
                          autoFocus
                        />
                      </div>
                      <ul className="max-h-60 overflow-y-auto">
                        <li
                          className="px-4 py-2 text-sm text-gray-500 italic cursor-pointer hover:bg-gray-50"
                          onClick={() => setShowDropdownUnit(false)}
                        >
                          Pilih Unit Kerja
                        </li>
                        {filteredUnitKerja
                          .filter((unit) =>
                            unit.unitKerja
                              .toLowerCase()
                              .includes(queryUnit.toLowerCase()),
                          )
                          .sort((a, b) =>
                            a.unitKerja.localeCompare(b.unitKerja, "id"),
                          )
                          .map((unit) => (
                            <li
                              key={unit.id}
                              className="px-4 py-2.5 text-sm text-gray-700 cursor-pointer 
                               hover:bg-teal-50 hover:text-teal-700 transition-colors"
                              onClick={() => handleUnitKerjaChange(unit.unitKerja)}
                            >
                              {unit.unitKerja}
                            </li>
                          ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            )}

              {/* ====== GRID CARD ====== */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch">
                {loading
                  ? Array.from({ length: 8 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-36 animate-pulse rounded-2xl bg-white/70 border border-slate-200"
                      />
                    ))
                  : cardsData.map((data, index) => {
                      const fotoFromState = fotoBase64[index];
                      const base64Image = fotoFromState
                        ? `data:image/jpeg;base64,${fotoFromState}`
                        : profileImageUrl;
                      const nipTampil = maskNip(data.nip);
                      const waktuUpdate = formatDateTimeWib(data.updatedAt || data.createdAt);
                      const nomorUrut = (currentPage - 1) * itemsPerPage + index + 1;
                      const member = { data, base64Image, nipTampil, waktuUpdate, nomorUrut };

                      return (
                        <div
                          key={index}
                          onClick={() => setSelectedMember(member)}
                          className="group relative flex flex-row gap-3 bg-gradient-to-br from-white via-teal-50/40 to-cyan-50/70 rounded-2xl border border-slate-200/90 p-3 cursor-pointer transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_18px_35px_-14px_rgba(15,118,110,0.3)] hover:border-teal-400/70"
                        >
                          {/* Foto kiri */}
                          <div className="shrink-0">
                            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl p-0.5 bg-white shadow ring-1 ring-slate-200/80 overflow-hidden">
                              <img
                                src={base64Image}
                                alt={data.namaLengkap || "Anggota"}
                                className="w-full h-full object-cover rounded-lg group-hover:scale-105 transition-transform duration-500"
                              />
                            </div>
                          </div>

                          {/* Info kanan */}
                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                            <div>
                              <div className="flex items-center gap-1 text-[10px] font-semibold text-teal-700">
                                <Hash className="w-3 h-3 shrink-0 text-cyan-600" />
                                <span className="truncate">No. {nomorUrut}</span>
                              </div>
                              <h2 className="text-[13px] font-bold text-slate-800 leading-tight line-clamp-1 group-hover:text-teal-800 transition-colors">
                                {data.namaLengkap}
                              </h2>
                              <p className="text-[11px] text-slate-500 truncate">{data.jabatan || "-"}</p>
                              <p className="text-[10px] font-mono font-semibold text-slate-600 truncate mt-0.5">
                                NPA: {data.npaPgri || "-"}
                              </p>
                            </div>
                            <div className="mt-1.5 flex items-center gap-1 flex-wrap">
                              {[
                                { label: "Daspen", active: isYa(data.pesertaDaspen) },
                                { label: "KTA", active: isYa(data.pesertaKtaDigital) },
                                { label: "Sanduka", active: isYa(data.pesertaSanduka) },
                              ].map((st) => (
                                <span
                                  key={st.label}
                                  className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                                    st.active
                                      ? "bg-emerald-500 text-white"
                                      : "bg-slate-200 text-slate-500"
                                  }`}
                                >
                                  {st.label}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
              </div>
              {/* ====== PAGINATION ====== */}
              <ul className="flex flex-wrap items-center justify-center gap-2 mt-8 pb-4">
                <li>
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className={`px-4 py-2 rounded-xl text-sm font-medium shadow-sm 
            transition-all duration-200
            ${
              currentPage === 1
                ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                : "bg-white text-teal-600 hover:bg-teal-600 hover:text-white hover:shadow-md"
            }`}
                  >
                    ← Prev
                  </button>
                </li>

                {(() => {
                  const maxVisible = 3;
                  const startPage = Math.max(
                    1,
                    currentPage - Math.floor(maxVisible / 2),
                  );
                  const endPage = Math.min(
                    totalPages,
                    startPage + maxVisible - 1,
                  );

                  const pages = [];
                  for (let i = startPage; i <= endPage; i++) pages.push(i);

                  return pages.map((page) => (
                    <li key={page}>
                      <button
                        onClick={() => handlePageChange(page)}
                        className={`w-9 h-9 rounded-xl text-sm font-semibold shadow-sm 
                transition-all duration-200
                ${
                  currentPage === page
                    ? "bg-teal-600 text-white shadow-md scale-105"
                    : "bg-white text-teal-600 hover:bg-teal-50"
                }`}
                      >
                        {page}
                      </button>
                    </li>
                  ));
                })()}

                <li>
                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className={`px-4 py-2 rounded-xl text-sm font-medium shadow-sm 
            transition-all duration-200
            ${
              currentPage === totalPages
                ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                : "bg-white text-teal-600 hover:bg-teal-600 hover:text-white hover:shadow-md"
            }`}
                  >
                    Next →
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* POPUP DETAIL ANGGOTA */}
      {selectedMember && (
        <div
          className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={() => setSelectedMember(null)}
        >
          <div
            className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-gradient-to-r from-teal-700 via-teal-800 to-cyan-900 p-4 rounded-t-2xl">
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="absolute top-3 right-3 bg-white/20 hover:bg-white/35 text-white rounded-full w-8 h-8 flex items-center justify-center text-xl leading-none transition-colors"
                aria-label="Tutup"
              >
                &times;
              </button>
              <div className="flex items-center gap-3 pr-8">
                <div
                  className="w-20 h-20 rounded-xl p-0.5 bg-white shadow overflow-hidden shrink-0 cursor-pointer"
                  onClick={() => setZoomedImage(selectedMember.base64Image)}
                >
                  <img
                    src={selectedMember.base64Image}
                    alt={selectedMember.data.namaLengkap || "Anggota"}
                    className="w-full h-full object-cover rounded-lg"
                  />
                </div>
                <div className="min-w-0 text-white">
                  <p className="text-[11px] text-teal-100 font-semibold">
                    No. {selectedMember.nomorUrut}
                  </p>
                  <h2 className="text-base font-bold truncate">
                    {selectedMember.data.namaLengkap}
                  </h2>
                  <p className="text-xs text-teal-100 truncate">
                    {selectedMember.data.jabatan || "-"}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 font-semibold">NPA</span>
                <span className="font-mono font-semibold text-slate-800">
                  {selectedMember.data.npaPgri || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 font-semibold">NIP</span>
                <span className="font-mono font-semibold text-slate-800">
                  {selectedMember.nipTampil}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 font-semibold">Tanggal Lahir</span>
                <span className="text-slate-800">
                  {formatDate(selectedMember.data.tanggalLahir)}
                </span>
              </div>
              <div>
                <p className="text-slate-500 font-semibold mb-0.5">Alamat</p>
                <p className="text-slate-800 leading-snug">
                  {selectedMember.data.alamat || "-"}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-200">
                <p className="text-[10px] uppercase tracking-wider text-slate-500 font-bold mb-1.5">
                  Status Layanan &amp; Program
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  <StatusBadge label="Daspen" active={isYa(selectedMember.data.pesertaDaspen)} icon={ShieldCheck} />
                  <StatusBadge label="KTA Digital" active={isYa(selectedMember.data.pesertaKtaDigital)} icon={Smartphone} />
                  <StatusBadge label="Sanduka" active={isYa(selectedMember.data.pesertaSanduka)} icon={HeartHandshake} />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 flex justify-between items-center text-xs text-slate-500">
                <span className="flex items-center gap-1 font-medium">
                  <Clock className="w-3 h-3 text-teal-500" /> Update
                </span>
                <span className="font-mono font-semibold text-slate-600">
                  {selectedMember.waktuUpdate}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* POPUP ZOOM GAMBAR */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black bg-opacity-40 backdrop-blur-sm"
          onClick={() => setZoomedImage(null)}
        >
          <div className="relative flex flex-col items-center animate-in zoom-in duration-200">
            <button
              className="absolute -top-3 -right-3 bg-white text-gray-600 hover:text-red-500 hover:bg-gray-100 shadow-md rounded-full w-8 h-8 flex items-center justify-center text-xl font-bold z-50 border border-gray-200 transition-colors"
              onClick={() => setZoomedImage(null)}
            >
              &times;
            </button>
            <img
              src={zoomedImage}
              alt="Zoomed Profil"
              className="max-w-[250px] md:max-w-[400px] max-h-[85vh] object-contain rounded-lg shadow-[0_20px_50px_rgba(0,0,0,0.3)] border-4 border-white bg-white"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  );
};

function StatusBadge({ label, active, icon: Icon }) {
  return (
    <div
      className={`flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-xl border text-center transition-all min-w-0 ${
        active
          ? "bg-emerald-50/90 border-emerald-200/90"
          : "bg-rose-50/90 border-rose-200/90"
      }`}
    >
      <div
        className={`p-1 sm:p-1.5 rounded-lg mb-1 ${
          active
            ? "bg-gradient-to-br from-emerald-500 to-teal-600 text-white"
            : "bg-gradient-to-br from-rose-500 to-red-600 text-white"
        }`}
      >
        {Icon ? <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> : null}
      </div>
      <span className="text-[10px] sm:text-[11px] font-bold tracking-tight leading-tight mb-1 truncate w-full">
        {label}
      </span>
      {active ? (
        <span className="inline-flex items-center gap-0.5 px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-emerald-500 text-white">
          <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
          Aktif
        </span>
      ) : (
        <span className="inline-flex items-center gap-0.5 px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-rose-500 text-white">
          <XCircle className="w-2.5 h-2.5 shrink-0" />
          Belum
        </span>
      )}
    </div>
  );
}

export default TemanUnitKerja;
