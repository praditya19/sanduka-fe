"use client";
import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faMagnifyingGlass,
  faMinusCircle,
  faPlusCircle,
  faTrash,
  faEdit,
  faEye,
  faEyeSlash,
  faClock,
} from "@fortawesome/free-solid-svg-icons";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import { faTimes } from "@fortawesome/free-solid-svg-icons";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";
import HeaderMenu from "@/app/_components/HeaderMenu";
import HeaderMobile from "@/app/_components/HeaderMobile";
import Sidebar from "@/app/_components/Sidebar";
import { useAuth } from "@/app/AuthContext";
import GlobalApi from "@/app/_utils/GlobalApi";
import toast, { Toaster } from "react-hot-toast";
import {
  FaTimesCircle,
  FaCheckCircle,
  FaExclamationCircle,
} from "react-icons/fa";

const phoneNumberForLink = (phoneNumber) => {
  const formatted = phoneNumber.startsWith("08")
    ? `+62${phoneNumber.substring(1)}`
    : phoneNumber;
  return encodeURIComponent(formatted);
};

// Format timestamp login lengkap dalam WIB (UTC+7): DD-MM-YYYY HH:mm:ss WIB
// Nilai dari backend berupa waktu UTC (LocalDateTime server), baik array maupun string.
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

const parseLogTimestampAsUtc = (value) => {
  if (!value) return null;
  if (Array.isArray(value)) {
    const [y, m, d, h = 0, mi = 0, s = 0] = value;
    return new Date(Date.UTC(y, (m || 1) - 1, d || 1, h, mi, s));
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
      const zoned = new Date(trimmed);
      return isNaN(zoned.getTime()) ? null : zoned;
    }
    const plain = trimmed.match(
      /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/,
    );
    if (plain) {
      return new Date(
        Date.UTC(
          Number(plain[1]),
          Number(plain[2]) - 1,
          Number(plain[3]),
          Number(plain[4]),
          Number(plain[5]),
          Number(plain[6] || 0),
        ),
      );
    }
  }
  const parsed = new Date(value);
  return isNaN(parsed.getTime()) ? null : parsed;
};

const formatLogTimestamp = (value) => {
  const utcDate = parseLogTimestampAsUtc(value);
  if (!utcDate || isNaN(utcDate.getTime())) return "-";
  const wib = new Date(utcDate.getTime() + WIB_OFFSET_MS);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(wib.getUTCDate())}-${pad(wib.getUTCMonth() + 1)}-${wib.getUTCFullYear()} ${pad(wib.getUTCHours())}:${pad(wib.getUTCMinutes())}:${pad(wib.getUTCSeconds())} WIB`;
};

// Tampilan log login terakhir yang modern dengan penanda WIB
const LogTime = ({ value, className = "" }) => {
  const formatted = formatLogTimestamp(value);
  const hasLog = formatted !== "-";
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${
        hasLog
          ? "bg-sky-50 text-sky-700 ring-sky-100"
          : "bg-slate-100 text-slate-400 ring-slate-200"
      } ${className}`}
      title={hasLog ? `Login terakhir: ${formatted}` : "Belum ada log login"}
    >
      <FontAwesomeIcon icon={faClock} className="h-3 w-3 shrink-0" />
      {hasLog ? formatted : "Belum ada log"}
    </span>
  );
};

// Tanda ON hijau bila akun sedang aktif, OFF abu-abu bila tidak
const OnlineBadge = ({ online }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
      online
        ? "bg-green-100 text-green-700 border-green-300"
        : "bg-slate-100 text-slate-500 border-slate-200"
    }`}
    title={online ? "Akun sedang aktif" : "Akun sedang tidak aktif"}
  >
    <span
      className={`h-2 w-2 rounded-full ${
        online ? "bg-green-500" : "bg-slate-400"
      }`}
    />
    {online ? "On" : "Off"}
  </span>
);

const NotificationPopup = ({ type, message, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 3000);

    return () => clearTimeout(timer);
  }, [onClose]);

  const getBgColor = () => {
    switch (type) {
      case "success":
        return "bg-green-100";
      case "error":
        return "bg-red-100";
      default:
        return "bg-blue-100";
    }
  };

  const getIcon = () => {
    switch (type) {
      case "success":
        return <FaCheckCircle className="text-green-500 text-3xl" />;
      case "error":
        return <FaExclamationCircle className="text-red-500 text-3xl" />;
      default:
        return null;
    }
  };

  const getTextColor = () => {
    switch (type) {
      case "success":
        return "text-green-800";
      case "error":
        return "text-red-800";
      default:
        return "text-blue-800";
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50">
      <div
        className="absolute inset-0 bg-black opacity-50"
        onClick={onClose}
      ></div>
      <div
        className={`relative ${getBgColor()} rounded-lg p-8 shadow-xl z-10 w-96 text-center transform transition-all duration-300 ease-in-out`}
      >
        <button
          onClick={onClose}
          className="absolute top-2 right-2 text-gray-500 hover:text-red-700 transition-colors"
          aria-label="Close"
        >
          <FaTimesCircle size={24} />
        </button>

        <div className="flex flex-col items-center space-y-4">
          <div className="animate-bounce">{getIcon()}</div>

          <h3 className={`text-xl font-bold ${getTextColor()}`}>
            {type === "success" ? "Berhasil!" : "Gagal!"}
          </h3>

          <div className={`${getTextColor()} text-center`}>{message}</div>
        </div>
      </div>
    </div>
  );
};

const Page = () => {
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [isPopupVisible, setIsPopupVisible] = useState(false);
  const [npa, setNpa] = useState("");
  const [adminData, setAdminData] = useState(null);
  const [adminDataAll, setAdminDataAll] = useState([]);
  const [role, setRole] = useState(adminData?.status || "ADMIN");
  const [showPassword, setShowPassword] = useState(false);
  const [expandedRow, setExpandedRow] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [totalEntries, setTotalEntries] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [activeRoleTab, setActiveRoleTab] = useState("SUPERADMIN"); // "SUPERADMIN" | "ADMIN" | "EDITOR"
  const { token } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [cabang, setCabang] = useState([]);
  const [editableCabang, setEditableCabang] = useState("");
  const [editablePassword, setEditablePassword] = useState("");
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [adminEmailInput, setAdminEmailInput] = useState("");
  const [selectedCabang, setSelectedCabang] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [query, setQuery] = useState("");
  const dropdownRef = useRef(null);
  const [notification, setNotification] = useState(null);

  // Edit Admin Modal States
  const [isEditPopupVisible, setIsEditPopupVisible] = useState(false);
  const [showEditModalPassword, setShowEditModalPassword] = useState(false);
  const [editAdminData, setEditAdminData] = useState({
    id: "",
    nama: "",
    npaPgri: "",
    cabang: "",
    jabatan: "",
    nohp: "",
    email: "",
    password: "",
    role: "ADMIN",
    daerah: "",
  });
  const [editPasswordError, setEditPasswordError] = useState("");
  const [selectedEditCabang, setSelectedEditCabang] = useState("");
  const [showEditDropdown, setShowEditDropdown] = useState(false);
  const [editQuery, setEditQuery] = useState("");
  const editDropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
      if (editDropdownRef.current && !editDropdownRef.current.contains(event.target)) {
        setShowEditDropdown(false);
      }
    };

    if (showDropdown || showEditDropdown) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showDropdown, showEditDropdown]);

  // Tab User (anggota)
  const [userList, setUserList] = useState([]);
  const [userTotalEntries, setUserTotalEntries] = useState(0);
  const [userTotalPages, setUserTotalPages] = useState(0);
  const [userPage, setUserPage] = useState(0);
  const [userEntries, setUserEntries] = useState(10);
  const [userSearch, setUserSearch] = useState("");
  const [userCabang, setUserCabang] = useState("");
  const [userUnitKerja, setUserUnitKerja] = useState("");
  const [unitKerjaList, setUnitKerjaList] = useState([]);
  const [userLoading, setUserLoading] = useState(false);

  // Restore filter from sessionStorage on mount
  useEffect(() => {
    const stored = sessionStorage.getItem("user_filter");
    if (stored) {
      const filter = JSON.parse(stored);
      setUserCabang(filter.cabang || "");
      setUserUnitKerja(filter.unitKerja || "");
      setUserSearch(filter.keyword || "");
    }
  }, []);

  // Save filter to sessionStorage on change
  useEffect(() => {
    const timeout = setTimeout(() => {
      sessionStorage.setItem(
        "user_filter",
        JSON.stringify({
          cabang: userCabang,
          unitKerja: userUnitKerja,
          keyword: userSearch,
        })
      );
    }, 500);
    return () => clearTimeout(timeout);
  }, [userCabang, userUnitKerja, userSearch]);
  const [isEditUserPopupVisible, setIsEditUserPopupVisible] = useState(false);
  const [editUserData, setEditUserData] = useState({
    id: "",
    nama: "",
    passwordLama: "",
    passwordBaru: "",
  });
  const [editUserError, setEditUserError] = useState("");
  const [savingEditUser, setSavingEditUser] = useState(false);

  const fetchUserList = async (
    page = 0,
    size = 10,
    cabangFilter = "",
    unitKerjaFilter = "",
    keyword = "",
  ) => {
    setUserLoading(true);
    try {
      const res = await GlobalApi.getAllAnggota(
        page,
        size,
        cabangFilter || null,
        unitKerjaFilter || null,
        keyword || null,
      );
      setUserList(res.content || []);
      setUserTotalEntries(res.totalElements || 0);
      setUserTotalPages(res.totalPages || 0);
    } catch (error) {
      console.error("Error fetching user list:", error);
    } finally {
      setUserLoading(false);
    }
  };

  useEffect(() => {
    if (activeRoleTab === "USER") {
      fetchUserList(userPage, userEntries, userCabang, userUnitKerja, userSearch);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoleTab, userPage, userEntries, userCabang, userUnitKerja]);

  useEffect(() => {
    if (activeRoleTab !== "USER") return;
    const loadUnitKerja = async () => {
      try {
        const res = userCabang
          ? await GlobalApi.getUnitKerjaByCabang(userCabang)
          : await GlobalApi.getUnitKerja();
        const list = res?.data?.data || res?.data || res;
        setUnitKerjaList(Array.isArray(list) ? list : []);
      } catch (error) {
        console.error("Error fetching unit kerja:", error);
        setUnitKerjaList([]);
      }
    };
    loadUnitKerja();
  }, [activeRoleTab, userCabang]);

  const handleUserSearch = (e) => {
    const value = e.target.value;
    setUserSearch(value);
    setUserPage(0);
    fetchUserList(0, userEntries, userCabang, userUnitKerja, value);
  };

  const handleUserCabangChange = (e) => {
    const value = e.target.value;
    setUserCabang(value);
    setUserUnitKerja("");
    setUserPage(0);
    fetchUserList(0, userEntries, value, "", userSearch);
  };

  const handleUserUnitKerjaChange = (e) => {
    const value = e.target.value;
    setUserUnitKerja(value);
    setUserPage(0);
    fetchUserList(0, userEntries, userCabang, value, userSearch);
  };

  const handleUserPageChange = (newPage) => {
    if (newPage >= 0 && newPage < userTotalPages) {
      setUserPage(newPage);
      fetchUserList(newPage, userEntries, userCabang, userUnitKerja, userSearch);
    }
  };

  const handleUserEntriesChange = (e) => {
    const value = parseInt(e.target.value);
    setUserEntries(value);
    setUserPage(0);
    fetchUserList(0, value, userCabang, userUnitKerja, userSearch);
  };

  const handleCopyPassword = async (text) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Password disalin");
    } catch (error) {
      toast.error("Gagal menyalin password");
    }
  };

  const handleEditUserClick = (item) => {
    setEditUserData({
      id: item.id,
      nama: item.namaLengkap || "",
      email: item.email || "",
      npaPgri: item.npaPgri || "",
      mustResetPassword: !!item.mustResetPassword,
      mustChangePassword: !!item.mustChangePassword,
      passwordLama: "",
      passwordBaru: "",
    });
    setEditUserError("");
    setIsEditUserPopupVisible(true);
  };

  // Reset password oleh admin/superadmin: sistem membuat token password sementara
  // (huruf+angka+simbol) dan mengirimnya ke email akun; pengguna wajib menggantinya
  // saat login berikutnya. Khususnya untuk akun terkunci 5x gagal (mustResetPassword).
  const [resettingAdminPassword, setResettingAdminPassword] = useState(false);
  const handleAdminResetPassword = async () => {
    const identifier = editUserData.email || editUserData.npaPgri;
    if (!identifier) {
      setEditUserError("Email/NPA user tidak tersedia untuk reset password.");
      return;
    }
    if (!window.confirm("Reset password akun ini? Token password sementara akan dikirim ke email pengguna dan akun yang terkunci akan terbuka dengan token tersebut.")) {
      return;
    }
    setResettingAdminPassword(true);
    setEditUserError("");
    try {
      await GlobalApi.adminResetPassword(identifier);
      setNotification({
        type: "success",
        message: "Token password sementara telah dikirim ke email pengguna.",
      });
      setIsEditUserPopupVisible(false);
      fetchUserList(userPage, userEntries, userCabang, userUnitKerja, userSearch);
    } catch (error) {
      const msg =
        error?.response?.data?.message || error?.message || "Gagal me-reset password!";
      setEditUserError(msg);
    } finally {
      setResettingAdminPassword(false);
    }
  };

  const handleSaveEditUser = async (e) => {
    e.preventDefault();
    setEditUserError("");
    if (!editUserData.nama.trim()) {
      setEditUserError("Nama harus diisi");
      return;
    }
    if (editUserData.passwordBaru && editUserData.passwordBaru.length < 6) {
      setEditUserError("Password baru minimal 6 karakter");
      return;
    }
    if (editUserData.passwordBaru && !editUserData.passwordLama) {
      setEditUserError("Password lama harus diisi");
      return;
    }
    setSavingEditUser(true);
    try {
      await GlobalApi.updateAkunUser(editUserData.id, {
        nama: editUserData.nama,
        passwordLama: editUserData.passwordLama,
        passwordBaru: editUserData.passwordBaru,
      });
      setNotification({
        type: "success",
        message: "Data user berhasil diperbarui!",
      });
      setIsEditUserPopupVisible(false);
      fetchUserList(userPage, userEntries, userCabang, userUnitKerja, userSearch);
    } catch (error) {
      const msg =
        error?.response?.data?.message ||
        error?.message ||
        "Gagal memperbarui data user!";
      setEditUserError(msg);
    } finally {
      setSavingEditUser(false);
    }
  };

  const fetchAdminData = async (
    page = currentPage,
    size = entries,
    nama = "",
    email = "",
    roleTab = activeRoleTab,
  ) => {
    try {
      if (roleTab === "EDITOR") {
        const response = await GlobalApi.getAllEditor(page, size);
        const list = (response?.content || response?.data?.content || []).map((u) => ({
          ...u,
          role: "EDITOR",
        }));
        setAdminDataAll(list);
        setTotalEntries(response?.totalElements || response?.data?.totalElements || list.length);
        setTotalPages(response?.totalPages || response?.data?.totalPages || 1);
      } else if (roleTab === "SUPERADMIN") {
        const response = await GlobalApi.getAllAdmin(0, 100, nama, email);
        const list = (response?.data?.content || []).filter(
          (u) => (u.role || "").toUpperCase() === "SUPERADMIN"
        );
        setAdminDataAll(list);
        setTotalEntries(list.length);
        setTotalPages(1);
      } else {
        // ADMIN (Admin Cabang)
        const response = await GlobalApi.getAllAdmin(page, size, nama, email);
        const list = (response?.data?.content || []).filter(
          (u) => (u.role || "").toUpperCase() !== "SUPERADMIN"
        );
        setAdminDataAll(list);
        setTotalEntries(response?.data?.totalElements || list.length);
        setTotalPages(response?.data?.totalPages || 1);
      }
    } catch (error) {
      console.error("Error fetching admin data:", error);
    }
  };

  useEffect(() => {
    const fetchCabang = async () => {
      try {
        const response = await GlobalApi.getCabang();

        if (Array.isArray(response.data)) {
          setCabang(response.data);
        } else {
          console.error("Data fetched is not an array:", response.data);
        }
      } catch (error) {
        console.error("Error fetching cabang:", error);
      }
    };
    fetchCabang();
  }, []);

  const filteredOptions = query
    ? cabang.filter((item) =>
        item.kecamatan.toLowerCase().includes(query.toLowerCase()),
      )
    : cabang;

  const handleCabangChange = (item) => {
    setSelectedCabang(item.kecamatan);
    setEditableCabang(item.kecamatan);
  };

  useEffect(() => {
    if (!token) {
      router.push("/sign-in");
    } else {
      setLoading(false);
      const storedRole = sessionStorage.getItem("role");
      if (storedRole === "ADMIN") {
        setActiveRoleTab("USER");
        setUserCabang(sessionStorage.getItem("cabang") || "");
      } else {
        fetchAdminData(currentPage, entries);
      }

      const sidebarState = localStorage.getItem("isSidebarOpen") === "true";
      setIsSidebarOpen(sidebarState);

      const handleResize = () => {
        setIsMobile(window.innerWidth <= 768);
      };

      handleResize();
      window.addEventListener("resize", handleResize);

      return () => {
        window.removeEventListener("resize", handleResize);
      };
    }
  }, [token, router, currentPage, entries]);

  if (loading) {
    return <div>Loading...</div>;
  }

  const cekNpa = async (npa) => {
    try {
      const data = await GlobalApi.cekNpa(npa);
      setAdminData(data);
    } catch (error) {
      console.error("Error fetching npa:", error);
      setAdminData(null);
    }
  };

  const getAnggotaByNPA = async (npa) => {
    try {
      const data = await GlobalApi.cekNpa(npa);
      setAdminData(data);
      return data;
    } catch (error) {
      console.error("Error fetching npa:", error);
      setAdminData();
      return null;
    }
  };

  const deleteAdmin = async (idAdmin) => {
    try {
      if (activeRoleTab === "EDITOR") {
        await GlobalApi.deleteEditor(idAdmin);
      } else {
        await GlobalApi.deleteAdmin(idAdmin);
      }
      setNotification({
        type: "success",
        message: `${activeRoleTab === "EDITOR" ? "Editor" : "Admin"} berhasil dihapus!`,
      });
      fetchAdminData(currentPage, entries, searchQuery, "", activeRoleTab);
    } catch (error) {
      console.error("Error deleting user:", error);
    }
  };

  const handleEntriesChange = (e) => {
    setEntries(parseInt(e.target.value));
    setCurrentPage(0);
  };

  const handlePageChange = (newPage) => {
    if (newPage >= 0 && newPage < totalPages) {
      setCurrentPage(newPage);
      fetchAdminData(newPage, entries, searchQuery, "", activeRoleTab);
    }
  };

  const handleSearchChange = (e) => {
    const query = e.target.value.toLowerCase();
    setSearchQuery(query);
    fetchAdminData(0, entries, query, "", activeRoleTab);
  };

  const handleAddUserClick = () => {
    setIsPopupVisible(true);
    setAdminEmailInput("");
  };

  const handleClosePopup = () => {
    setIsPopupVisible(false);
    setNpa("");
    setAdminEmailInput("");
    setAdminData(null);
  };

  const handleNpaChange = (e) => {
    setNpa(e.target.value);
  };

  const handleCekNpa = async () => {
    try {
      const data = await getAnggotaByNPA(npa);
      console.log(data);
      if (data) {
        setAdminData(data);
        setEditableCabang(data.cabang);
        setSelectedCabang(data.cabang);
        setAdminEmailInput(""); // Kosongkan agar diinput manual oleh superadmin
        setEditablePassword("");
        setPasswordError("");
      } else {
        setAdminData(null);
        setEditableCabang("");
        setSelectedCabang("");
        setAdminEmailInput("");
        setEditablePassword("");
        setPasswordError("");
      }
    } catch (error) {
      console.error("Error fetching npa:", error);
      setAdminData(null);
      setEditableCabang("");
      setSelectedCabang("");
      setAdminEmailInput("");
      setEditablePassword("");
      setPasswordError("");
    }
  };

  const filteredData = adminDataAll?.filter((item) => {
    return (
      item.cabang.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.email.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const startIndex = currentPage * entries;
  const selectedData = filteredData?.slice(startIndex, startIndex + entries);

  const handleRoleChange = (e) => {
    setRole(e.target.value);
  };

  const handleAddUser = async (e) => {
    e.preventDefault();

    if (!adminEmailInput.trim()) {
      toast.error("Email login pengurus harus diisi");
      return;
    }

    if (!editablePassword.trim()) {
      setPasswordError("Password harus diisi");
      return;
    }

    const updatedAdminData = {
      daerah: adminData.unitKerja,
      cabang: editableCabang,
      nama: adminData.namaLengkap,
      npapgri: adminData.npaPgri,
      jabatan: adminData.jabatan,
      nohp: adminData.noHp,
      email: adminEmailInput.trim(),
      password: editablePassword,
      passwordNew: editablePassword,
      role: role,
    };

    try {
      let result;

      if (role === "EDITOR") {
        console.log("Memanggil API: createEditor");
        result = await GlobalApi.createEditor(updatedAdminData);
      } else {
        console.log("Memanggil API: createAdmin");
        result = await GlobalApi.createAdmin(updatedAdminData);
      }

      console.log("Response dari server:", result);

      setNotification({
        type: "success",
        message: `${role} berhasil ditambahkan!`,
      });

      setTimeout(() => {
        window.location.reload();
      }, 3000);
    } catch (error) {
      console.error("ERROR SAAT CREATE:", error);
      console.error("Response error:", error?.response?.data);

      setNotification({
        type: "error",
        message: `Gagal menambahkan ${role}!`,
      });
    }
  };

  const handleEditAdminClick = (item) => {
    setEditAdminData({
      id: item.id,
      nama: item.nama || "",
      npaPgri: item.npaPgri || item.npapgri || "",
      cabang: item.cabang || "",
      jabatan: item.jabatan || "",
      nohp: item.noHp || "",
      email: item.email || "",
      password: item.passwordNew || item.password || "",
      role: (item.role || "ADMIN").toUpperCase(),
      daerah: item.daerah || "",
    });
    setSelectedEditCabang(item.cabang || "");
    setEditPasswordError("");
    setIsEditPopupVisible(true);
  };

  const handleCloseEditPopup = () => {
    setIsEditPopupVisible(false);
    setEditPasswordError("");
  };

  const handleSaveEditAdmin = async (e) => {
    e.preventDefault();

    if (!editAdminData.email.trim()) {
      toast.error("Email login pengurus harus diisi");
      return;
    }
    // Password boleh kosong = tidak diubah.

    const formData = new FormData();
    formData.append("daerah", editAdminData.daerah || "");
    formData.append("cabang", selectedEditCabang || editAdminData.cabang);
    formData.append("nama", editAdminData.nama);
    formData.append("npapgri", editAdminData.npaPgri);
    formData.append("jabatan", editAdminData.jabatan || "");
    formData.append("nohp", editAdminData.nohp || "");
    formData.append("email", editAdminData.email.trim());
    if (editAdminData.password && editAdminData.password.trim()) {
      formData.append("password", editAdminData.password.trim());
      formData.append("passwordNew", editAdminData.password.trim());
    }
    formData.append("role", editAdminData.role || "ADMIN");

    try {
      await GlobalApi.updateAdminById(editAdminData.id, formData);
      setNotification({
        type: "success",
        message: "Data Admin berhasil diperbarui!",
      });
      setIsEditPopupVisible(false);
      fetchAdminData(currentPage, entries, searchQuery);
    } catch (error) {
      console.error("Error updating admin:", error);
      setNotification({
        type: "error",
        message: "Gagal memperbarui data Admin!",
      });
    }
  };

  const toggleSidebar = () => {
    const newSidebarState = !isSidebarOpen;
    setIsSidebarOpen(newSidebarState);
    localStorage.setItem("isSidebarOpen", newSidebarState);
  };

  const handleDeleteAdminClick = (idAdmin) => {
    deleteAdmin(idAdmin);
  };

  const toggleDetails = (id) => {
    setExpandedRow((prevExpandedRow) => (prevExpandedRow === id ? null : id));
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-100">
      <Toaster position="top-right" />
      {notification && (
        <NotificationPopup
          type={notification.type}
          message={notification.message}
          onClose={() => setNotification(null)}
        />
      )}
      {isMobile ? <HeaderMobile /> : <HeaderMenu />}
      <div>
        <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} />

        <div
          className={`flex-1 transition-all duration-300 ease-in-out ${
            isSidebarOpen ? "ml-64" : "ml-0"
          }`}
        >
          <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 p-3 sm:p-4 md:p-6">
            <nav className="px-1 sm:px-2 mt-12">
              <ul className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/90 p-2 shadow-sm backdrop-blur">
                {["SUPERADMIN", "ADMIN"].includes(sessionStorage.getItem("role")) && (
                  <li>
                    <Link
                      href="/pengaturan/user"
                      className="inline-flex items-center rounded-xl bg-teal-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700"
                    >
                      User
                    </Link>
                  </li>
                )}

                {sessionStorage.getItem("role") === "SUPERADMIN" && (
                  <li>
                    <Link
                      href="/pengaturan/tambah"
                      className="inline-flex items-center rounded-xl px-3.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                      Tambah Cabang
                    </Link>
                  </li>
                )}
                <li>
                  <Link
                    href="/pengaturan/unit-kerja"
                    className="inline-flex items-center rounded-xl px-3.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                  >
                    Unit Kerja
                  </Link>
                </li>
                {sessionStorage.getItem("role") === "SUPERADMIN" && (
                  <li>
                    <Link
                      href="/pengaturan/backup-data"
                      className="inline-flex items-center rounded-xl px-3.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                      Backup Data
                    </Link>
                  </li>
                )}
                {sessionStorage.getItem("role") === "SUPERADMIN" && (
                  <li>
                    <Link
                      href="/pengaturan/create-editor"
                      className="inline-flex items-center rounded-xl px-3.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                      Tambah Editor
                    </Link>
                  </li>
                )}
              </ul>
            </nav>
            <main className="w-full p-4 md:p-6 bg-white shadow-xl shadow-slate-200/60 rounded-3xl border border-slate-200/80 mt-4">
{sessionStorage.getItem("role") !== "USER" && (
<>
              <div className="mb-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-teal-600">Pengaturan</p>
                <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 md:text-2xl">Manajemen Pengguna</h1>
                <p className="mt-1 text-sm text-slate-500">Kelola akun pengguna, admin cabang, editor, dan super admin.</p>
              </div>
              <div className="mb-6 rounded-2xl bg-slate-100/90 p-1.5">
                <div className="flex flex-wrap gap-1.5">
                  {sessionStorage.getItem("role") !== "ADMIN" && (
                    <>
                  <button
                    className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                      activeRoleTab === "SUPERADMIN"
                        ? "bg-white text-teal-700 shadow-sm ring-1 ring-slate-200"
                        : "text-slate-500 hover:bg-white/70 hover:text-slate-800"
                    }`}
                    onClick={() => {
                      setActiveRoleTab("SUPERADMIN");
                      setCurrentPage(0);
                      fetchAdminData(0, entries, searchQuery, "", "SUPERADMIN");
                    }}
                  >
                    Super Admin
                  </button>
                  <button
                    className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                      activeRoleTab === "ADMIN"
                        ? "bg-white text-teal-700 shadow-sm ring-1 ring-slate-200"
                        : "text-slate-500 hover:bg-white/70 hover:text-slate-800"
                    }`}
                    onClick={() => {
                      setActiveRoleTab("ADMIN");
                      setCurrentPage(0);
                      fetchAdminData(0, entries, searchQuery, "", "ADMIN");
                    }}
                  >
                    Admin Cabang
                  </button>
                  <button
                    className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                      activeRoleTab === "EDITOR"
                        ? "bg-white text-teal-700 shadow-sm ring-1 ring-slate-200"
                        : "text-slate-500 hover:bg-white/70 hover:text-slate-800"
                    }`}
                    onClick={() => {
                      setActiveRoleTab("EDITOR");
                      setCurrentPage(0);
                      fetchAdminData(0, entries, searchQuery, "", "EDITOR");
                    }}
                  >
                    Editor
                  </button>
                    </>
                  )}
                  {(sessionStorage.getItem("role") === "SUPERADMIN" ||
                    sessionStorage.getItem("role") === "ADMIN") && (
                  <button
                    className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                      activeRoleTab === "USER"
                        ? "bg-white text-teal-700 shadow-sm ring-1 ring-slate-200"
                        : "text-slate-500 hover:bg-white/70 hover:text-slate-800"
                    }`}
                    onClick={() => {
                      setActiveRoleTab("USER");
                      setUserPage(0);
                      fetchUserList(0, userEntries, userCabang, userUnitKerja, userSearch);
                    }}
                  >
                    User
                  </button>
                  )}
                </div>
              </div>

              {activeRoleTab === "USER" ? (
                <div>
                  <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">
                        Data User
                      </h3>
                      <p className="text-xs text-slate-500">
                        Daftar akun pengguna beserta log login terakhir (WIB).
                      </p>
                    </div>
                    {!userLoading && (
                      <span className="inline-flex w-fit items-center rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold text-teal-700 ring-1 ring-inset ring-teal-100">
                        {userTotalEntries} akun
                      </span>
                    )}
                  </div>
                  <div className="mb-4 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div>
                      <Label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Filter Cabang
                      </Label>
                      {sessionStorage.getItem("role") === "ADMIN" ? (
                        <input
                          type="text"
                          value={userCabang}
                          readOnly
                          className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2.5 text-sm text-slate-600 shadow-sm outline-none"
                        />
                      ) : (
                      <select
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 shadow-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                        value={userCabang}
                        onChange={handleUserCabangChange}
                      >
                        <option value="">Semua Cabang</option>
                        {[...cabang]
                          .sort((a, b) =>
                            (a.kecamatan || "").localeCompare(b.kecamatan || "", "id"),
                          )
                          .map((item) => (
                            <option key={item.idKecamatan || item.id} value={item.kecamatan}>
                              {item.kecamatan}
                            </option>
                          ))}
                      </select>
                      )}
                    </div>
                    <div>
                      <Label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Filter Unit Kerja
                      </Label>
                      <select
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 shadow-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                        value={userUnitKerja}
                        onChange={handleUserUnitKerjaChange}
                      >
                        <option value="">Semua Unit Kerja</option>
                        {unitKerjaList.map((item, idx) => (
                          <option key={item.id || idx} value={item.unitKerja}>
                            {item.unitKerja}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Cari Nama / NPA
                      </Label>
                      <div className="relative">
                        <input
                          type="text"
                          placeholder="Cari nama atau NPA..."
                          className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-700 shadow-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                          value={userSearch}
                          onChange={handleUserSearch}
                        />
                        <FontAwesomeIcon
                          icon={faMagnifyingGlass}
                          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="userEntries" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Tampilkan
                      </Label>
                      <div className="flex items-center gap-2">
                        <select
                          id="userEntries"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 shadow-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                          value={userEntries}
                          onChange={handleUserEntriesChange}
                        >
                          <option value="10">10</option>
                          <option value="25">25</option>
                          <option value="50">50</option>
                        </select>
                        <span className="whitespace-nowrap text-xs text-slate-500">entri</span>
                      </div>
                    </div>
                  </div>

                  <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200">
                    <table className="w-full min-w-[980px] divide-y divide-slate-100 text-left text-sm">
                      <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-4 py-3.5 text-center w-14">No</th>
                          <th className="px-4 py-3.5">Nama</th>
                          <th className="px-4 py-3.5">Cabang</th>
                          <th className="px-4 py-3.5">Unit Kerja</th>
                          <th className="px-4 py-3.5">NPA</th>
                          <th className="px-4 py-3.5">Email</th>
                          <th className="px-4 py-3.5">Log Terakhir</th>
                          <th className="px-4 py-3.5 text-center">Password</th>
                          <th className="px-4 py-3.5 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {userLoading ? (
                          Array.from({ length: 4 }, (_, i) => (
                            <tr key={i} className="animate-pulse">
                              <td colSpan="9" className="px-4 py-4">
                                <div className="h-4 w-full rounded bg-slate-100" />
                              </td>
                            </tr>
                          ))
                        ) : userList.length > 0 ? (
                          userList.map((item, index) => (
                            <tr key={item.id || index} className="transition hover:bg-slate-50/80">
                              <td className="px-4 py-3.5 text-center text-xs font-semibold text-slate-400">
                                {index + 1 + userPage * userEntries}
                              </td>
                              <td className="px-4 py-3.5">
                                <span className="inline-flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-slate-800">{item.namaLengkap || "-"}</span>
                                  <OnlineBadge online={item.online === true} />
                                </span>
                              </td>
                              <td className="px-4 py-3.5 text-sm text-slate-600">{item.cabang || "-"}</td>
                              <td className="px-4 py-3.5 text-sm text-slate-600">{item.unitKerja || "-"}</td>
                              <td className="px-4 py-3.5 text-sm text-slate-600">{item.npaPgri || "-"}</td>
                              <td className="max-w-[190px] truncate px-4 py-3.5 text-sm text-slate-600" title={item.email || ""}>{item.email || "-"}</td>
                              <td className="px-4 py-3.5">
                                <LogTime value={item.lastLogin} />
                              </td>
                              <td className="px-4 py-3.5 text-center">
                                {item.passwordNew ? (
                                  <button
                                    type="button"
                                    onClick={() => handleCopyPassword(item.passwordNew)}
                                    className="max-w-[130px] truncate rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700 transition hover:bg-teal-50 hover:text-teal-700"
                                    title="Klik untuk menyalin password"
                                  >
                                    {item.passwordNew}
                                  </button>
                                ) : (
                                  <span
                                    className="text-slate-400"
                                    title="Password belum tersedia. Atur lewat tombol Edit."
                                  >
                                    -
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="flex items-center justify-center gap-2">
                                  {["SUPERADMIN", "ADMIN"].includes(sessionStorage.getItem("role")) && (
                                    <button
                                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition hover:bg-blue-100"
                                      onClick={() => handleEditUserClick(item)}
                                      title="Edit User"
                                    >
                                      <FontAwesomeIcon icon={faEdit} />
                                    </button>
                                  )}
                                  {item.nomorHp ? (
                                    <a
                                      href={`https://wa.me/${phoneNumberForLink(
                                        item.nomorHp,
                                      )}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition hover:bg-emerald-100"
                                      title="Hubungi via WhatsApp"
                                    >
                                      <FontAwesomeIcon icon={faWhatsapp} />
                                    </a>
                                  ) : (
                                    <span
                                      className="inline-flex h-9 w-9 cursor-not-allowed items-center justify-center rounded-xl bg-slate-100 text-slate-300"
                                      title="Nomor HP tidak tersedia"
                                    >
                                      <FontAwesomeIcon icon={faWhatsapp} />
                                    </span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan="9" className="px-4 py-12 text-center text-sm text-slate-400">
                              No data found
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="space-y-3 md:hidden">
                    {userLoading ? (
                      Array.from({ length: 4 }, (_, i) => (
                        <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-100" />
                      ))
                    ) : userList.length > 0 ? (
                      userList.map((item, index) => (
                        <details
                          key={item.id || index}
                          className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition open:shadow-md"
                        >
                          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-[11px] font-bold text-teal-700">
                                  {index + 1 + userPage * userEntries}
                                </span>
                                <p className="truncate text-sm font-semibold text-slate-800">
                                  {item.namaLengkap || "-"}
                                </p>
                                <OnlineBadge online={item.online === true} />
                              </div>
                              <p className="mt-1 truncate text-xs text-slate-500">
                                {item.npaPgri || "-"} · {item.email || "-"}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-500 transition group-open:bg-teal-50 group-open:text-teal-700">
                              Detail
                            </span>
                          </summary>
                          <div className="space-y-3 border-t border-slate-100 p-4 text-sm">
                            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <div>
                                <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Cabang</dt>
                                <dd className="mt-0.5 text-slate-700">{item.cabang || "-"}</dd>
                              </div>
                              <div>
                                <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Unit Kerja</dt>
                                <dd className="mt-0.5 text-slate-700">{item.unitKerja || "-"}</dd>
                              </div>
                              <div>
                                <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">NPA</dt>
                                <dd className="mt-0.5 text-slate-700">{item.npaPgri || "-"}</dd>
                              </div>
                              <div>
                                <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Email</dt>
                                <dd className="mt-0.5 break-all text-slate-700">{item.email || "-"}</dd>
                              </div>
                              <div>
                                <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Password</dt>
                                <dd className="mt-0.5">
                                  {item.passwordNew ? (
                                    <button
                                      type="button"
                                      onClick={() => handleCopyPassword(item.passwordNew)}
                                      className="max-w-full truncate rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700 transition hover:bg-teal-50 hover:text-teal-700"
                                      title="Klik untuk menyalin password"
                                    >
                                      {item.passwordNew}
                                    </button>
                                  ) : (
                                    <span className="text-slate-400">-</span>
                                  )}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Status</dt>
                                <dd className="mt-0.5"><OnlineBadge online={item.online === true} /></dd>
                              </div>
                            </dl>
                            <div>
                              <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">Log Terakhir</p>
                              <LogTime value={item.lastLogin} />
                            </div>
                            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                              {["SUPERADMIN", "ADMIN"].includes(sessionStorage.getItem("role")) && (
                                <button
                                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-50 px-3 py-2.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
                                  onClick={() => handleEditUserClick(item)}
                                  title="Edit User"
                                >
                                  <FontAwesomeIcon icon={faEdit} /> Edit
                                </button>
                              )}
                              {item.nomorHp ? (
                                <a
                                  href={`https://wa.me/${phoneNumberForLink(item.nomorHp)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100"
                                  title="Hubungi via WhatsApp"
                                >
                                  <FontAwesomeIcon icon={faWhatsapp} /> WhatsApp
                                </a>
                              ) : (
                                <span
                                  className="inline-flex flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-slate-100 px-3 py-2.5 text-xs font-bold text-slate-400"
                                  title="Nomor HP tidak tersedia"
                                >
                                  <FontAwesomeIcon icon={faWhatsapp} /> WhatsApp
                                </span>
                              )}
                            </div>
                          </div>
                        </details>
                      ))
                    ) : (
                      <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-400">
                        No data found
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500 sm:flex-row">
                    <span className="text-center sm:text-left">
                      Showing{" "}
                      {userTotalEntries === 0 ? 0 : userPage * userEntries + 1} to{" "}
                      {Math.min((userPage + 1) * userEntries, userTotalEntries)} of{" "}
                      {userTotalEntries} entries
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleUserPageChange(userPage - 1)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          userPage === 0
                            ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                        disabled={userPage === 0}
                      >
                        Previous
                      </button>
                      <span className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">
                        {userTotalPages === 0 ? 0 : userPage + 1} / {userTotalPages}
                      </span>
                      <button
                        onClick={() => handleUserPageChange(userPage + 1)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          userPage >= userTotalPages - 1
                            ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                        disabled={userPage >= userTotalPages - 1}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
              <>
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {activeRoleTab === "SUPERADMIN"
                      ? "Data Super Admin"
                      : activeRoleTab === "EDITOR"
                      ? "Data Editor"
                      : "Data Pengurus Cabang (Admin)"}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Kelola akun {activeRoleTab === "SUPERADMIN" ? "super admin" : activeRoleTab === "EDITOR" ? "editor" : "admin cabang"} dan pantau log login terakhir (WIB).
                  </p>
                </div>
                {sessionStorage.getItem("role") === "SUPERADMIN" && (
                  <Button
                    className="inline-flex w-fit items-center justify-center rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700"
                    onClick={handleAddUserClick}
                  >
                    {activeRoleTab === "SUPERADMIN"
                      ? "Tambah Super Admin"
                      : activeRoleTab === "EDITOR"
                      ? "Tambah Editor"
                      : "Tambah Admin"}
                  </Button>
                )}
              </div>
              <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Label htmlFor="entries" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Tampilkan
                  </Label>
                  <select
                    id="entries"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                    onChange={handleEntriesChange}
                  >
                    <option value="10">10</option>
                    <option value="25">25</option>
                    <option value="50">50</option>
                  </select>
                  <span className="text-xs text-slate-500">entri</span>
                </div>
                <div className="relative w-full sm:max-w-xs">
                  <input
                    type="text"
                    placeholder="Cari..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-700 shadow-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                    onChange={handleSearchChange}
                  />
                  <FontAwesomeIcon
                    icon={faMagnifyingGlass}
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  />
                </div>
              </div>
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-100 text-left text-sm">
                  <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3.5 text-center w-14">No</th>
                      <th className="px-4 py-3.5 hidden md:table-cell">
                        Cabang
                      </th>
                      <th className="px-4 py-3.5 hidden md:table-cell">
                        Nama
                      </th>
                      <th className="px-4 py-3.5 hidden md:table-cell">
                        NPA PGRI
                      </th>
                      <th className="px-4 py-3.5 hidden md:table-cell">
                        No HP
                      </th>
                      <th className="px-4 py-3.5">Email</th>
                      {sessionStorage.getItem("role") === "SUPERADMIN" && (
                        <th className="px-4 py-3.5 hidden md:table-cell text-center">
                          Password
                        </th>
                      )}
                      <th className="px-4 py-3.5 hidden md:table-cell">
                        Log Terakhir
                      </th>
                      <th className="px-4 py-3.5 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredData.length > 0 ? (
                      filteredData.map((item, index) => {
                        return (
                          <React.Fragment key={item.id}>
                            <tr className="transition hover:bg-slate-50/80">
                              <td className="px-4 py-3.5 text-center text-xs font-semibold text-slate-400">
                                {index + 1 + currentPage * entries}
                              </td>
                              <td className="px-4 py-3.5 hidden text-sm text-slate-600 md:table-cell">
                                {item.cabang}
                              </td>
                              <td className="px-4 py-3.5 hidden md:table-cell">
                                <span className="inline-flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-slate-800">{item.nama}</span>
                                  <OnlineBadge online={item.online === true} />
                                </span>
                              </td>
                              <td className="px-4 py-3.5 hidden text-sm text-slate-600 md:table-cell">
                                {item.npaPgri}
                              </td>
                              <td className="px-4 py-3.5 hidden text-sm text-slate-600 md:table-cell">
                                {item.noHp}
                              </td>
                              <td className="max-w-[190px] truncate px-4 py-3.5 text-sm text-slate-600" title={item.email || ""}>
                                {item.email}
                              </td>
                              {sessionStorage.getItem("role") ===
                                "SUPERADMIN" && (
                                <td className="px-4 py-3.5 hidden text-center md:table-cell">
                                  <span
                                    className="cursor-pointer rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700 transition hover:bg-teal-50 hover:text-teal-700"
                                    onClick={() =>
                                      setShowPassword(!showPassword)
                                    }
                                    title="Klik untuk tampilkan/sembunyikan password"
                                  >
                                    {showPassword
                                      ? item.passwordNew
                                        ? item.passwordNew
                                        : "-"
                                      : "*****"}
                                  </span>
                                </td>
                              )}
                              <td className="px-4 py-3.5 hidden whitespace-nowrap md:table-cell">
                                <LogTime value={item.lastLogin} />
                              </td>
                              <td className="px-4 py-3.5 text-center">
                                <div className="flex items-center justify-center gap-2">
                                  {!isMobile ? (
                                    <>
                                      {sessionStorage.getItem("role") ===
                                        "SUPERADMIN" && (
                                        <>
                                          <button
                                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition hover:bg-blue-100"
                                            onClick={() =>
                                              handleEditAdminClick(item)
                                            }
                                            title="Edit Admin"
                                          >
                                            <FontAwesomeIcon icon={faEdit} />
                                          </button>
                                          <button
                                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 transition hover:bg-rose-100"
                                            onClick={() =>
                                              handleDeleteAdminClick(item.id)
                                            }
                                            title="Hapus Admin"
                                          >
                                            <FontAwesomeIcon icon={faTrash} />
                                          </button>
                                        </>
                                      )}
                                      <Link
                                        href={`https://wa.me/${phoneNumberForLink(
                                          item.noHp,
                                        )}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition hover:bg-emerald-100"
                                        title="Hubungi via WhatsApp"
                                      >
                                        <FontAwesomeIcon icon={faWhatsapp} />
                                      </Link>
                                    </>
                                  ) : (
                                    <Button
                                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 transition hover:bg-teal-100"
                                      onClick={() => toggleDetails(item.id)}
                                      title={expandedRow === item.id ? "Tutup detail" : "Lihat detail"}
                                    >
                                      <FontAwesomeIcon
                                        icon={
                                          expandedRow === item.id
                                            ? faMinusCircle
                                            : faPlusCircle
                                        }
                                      />
                                    </Button>
                                  )}
                                </div>
                              </td>
                            </tr>
                            {expandedRow === item.id && (
                              <tr className="bg-slate-50/70">
                                <td
                                  colSpan={
                                    sessionStorage.getItem("role") === "SUPERADMIN"
                                      ? 9
                                      : 8
                                  }
                                  className="p-4"
                                >
                                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                    <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                                      <div>
                                        <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Cabang</dt>
                                        <dd className="mt-0.5 font-medium text-slate-800">{item.cabang || "-"}</dd>
                                      </div>
                                      <div>
                                        <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Nama</dt>
                                        <dd className="mt-0.5 flex flex-wrap items-center gap-2 font-medium text-slate-800">
                                          {item.nama || "-"}{" "}
                                          <OnlineBadge online={item.online === true} />
                                        </dd>
                                      </div>
                                      <div>
                                        <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">NPA PGRI</dt>
                                        <dd className="mt-0.5 font-medium text-slate-800">{item.npaPgri || "-"}</dd>
                                      </div>
                                      <div>
                                        <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Nomor HP</dt>
                                        <dd className="mt-0.5 font-medium text-slate-800">{item.noHp || "-"}</dd>
                                      </div>
                                      <div>
                                        <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Email</dt>
                                        <dd className="mt-0.5 break-all font-medium text-slate-800">{item.email || "-"}</dd>
                                      </div>
                                      <div>
                                        <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Log Terakhir</dt>
                                        <dd className="mt-1">
                                          <LogTime value={item.lastLogin} />
                                        </dd>
                                      </div>
                                      {sessionStorage.getItem("role") ===
                                        "SUPERADMIN" && (
                                        <div>
                                          <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Password</dt>
                                          <dd className="mt-0.5">
                                            <span
                                              className="cursor-pointer rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700 transition hover:bg-teal-50 hover:text-teal-700"
                                              onClick={() =>
                                                setShowPassword(!showPassword)
                                              }
                                              title="Klik untuk tampilkan/sembunyikan password"
                                            >
                                              {showPassword
                                                ? item.passwordNew || "-"
                                                : "*****"}
                                            </span>
                                          </dd>
                                        </div>
                                      )}
                                    </dl>
                                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                                      {sessionStorage.getItem("role") ===
                                        "SUPERADMIN" && (
                                        <>
                                          <button
                                            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-50 px-3 py-2.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
                                            onClick={() =>
                                              handleEditAdminClick(item)
                                            }
                                            title="Edit Admin"
                                          >
                                            <FontAwesomeIcon icon={faEdit} /> Edit
                                          </button>
                                          <button
                                            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                                            onClick={() =>
                                              handleDeleteAdminClick(item.id)
                                            }
                                            title="Hapus Admin"
                                          >
                                            <FontAwesomeIcon icon={faTrash} /> Hapus
                                          </button>
                                        </>
                                      )}
                                      <Link
                                        href={`https://wa.me/${phoneNumberForLink(
                                          item.noHp,
                                        )}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100"
                                        title="Hubungi via WhatsApp"
                                      >
                                        <FontAwesomeIcon icon={faWhatsapp} /> WhatsApp
                                      </Link>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={
                            sessionStorage.getItem("role") === "SUPERADMIN" ? 9 : 8
                          }
                          className="px-4 py-12 text-center text-sm text-slate-400"
                        >
                          No data found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-5 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500 sm:flex-row">
                <span className="text-center sm:text-left">
                  Showing{" "}
                  {filteredData.length === 0 ? 0 : currentPage * entries + 1} to{" "}
                  {Math.min((currentPage + 1) * entries, filteredData.length)} of{" "}
                  {filteredData.length} entries
                </span>

                <div className="flex flex-wrap items-center justify-center gap-1.5 md:justify-end">
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      currentPage === 0
                        ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                    disabled={currentPage === 0}
                  >
                    Previous
                  </button>

                  {Array.from({ length: totalPages }).map((_, index) => {
                    if (
                      index < 3 ||
                      index > totalPages - 4 ||
                      (index >= currentPage - 1 && index <= currentPage + 1)
                    ) {
                      return (
                        <button
                          key={index}
                          onClick={() => handlePageChange(index)}
                          className={`min-w-[32px] rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                            currentPage === index
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {index + 1}
                        </button>
                      );
                    }
                    if (index === 3 || index === totalPages - 4) {
                      return (
                        <span
                          key={index}
                          className="px-1.5 py-1.5 text-xs text-slate-400"
                        >
                          ...
                        </span>
                      );
                    }
                    return null;
                  })}

                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      currentPage === totalPages - 1
                        ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                    disabled={currentPage === totalPages - 1}
                  >
                    Next
                  </button>
                </div>
              </div>
              </>
              )}
</>
)}
            </main>
            {/* POPUP: TAMBAH USER BARU */}
            {isPopupVisible && (
              <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex justify-center items-center mt-20 z-50">
                <div className="bg-white p-6 rounded shadow-lg w-full md:w-3/6 max-h-[80vh] overflow-auto relative">
                  <Button
                    className="absolute top-2 right-2 bg-red-500 text-white hover:bg-red-600 hover:text-white"
                    onClick={handleClosePopup}
                  >
                    <FontAwesomeIcon icon={faTimes} className="w-5 h-5" />
                  </Button>

                  <h2 className="text-lg font-bold mb-4 text-center">
                    Tambah User Baru
                  </h2>

                  <div className="flex flex-col md:flex-row items-center md:space-x-4 mb-4">
                    <Label className="block flex-1">
                      <span className="text-gray-700">NPA PGRI</span>
                      <Input
                        type="text"
                        value={npa}
                        onChange={handleNpaChange}
                        className="mt-1 block w-full"
                        placeholder="Masukkan NPA PGRI"
                      />
                    </Label>
                    <Button
                      className="bg-blue-500 text-white px-4 py-2 mt-4 md:mt-6 rounded w-full md:w-auto"
                      onClick={handleCekNpa}
                    >
                      Cek NPA
                    </Button>
                  </div>

                  {adminData && (
                    <div className="mt-4">
                      <h3 className="text-lg font-semibold mb-4 text-center md:text-left">
                        Data Admin
                      </h3>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div className="flex flex-col md:flex-row md:items-center space-y-2 md:space-y-0">
                          <Label
                            htmlFor="nama"
                            className="block font-semibold md:w-1/3"
                          >
                            Nama:
                          </Label>
                          <Input
                            type="text"
                            id="nama"
                            value={adminData.namaLengkap}
                            readOnly
                            className="border rounded w-full p-2 text-black bg-gray-200"
                          />
                        </div>

                        <div className="flex flex-col md:flex-row md:items-center space-y-2 md:space-y-0">
                          <Label
                            htmlFor="npa_pgri"
                            className="block font-semibold md:w-1/3"
                          >
                            NPA:
                          </Label>
                          <Input
                            type="text"
                            id="npa_pgri"
                            value={adminData.npaPgri}
                            readOnly
                            className="border rounded w-full p-2 text-black bg-gray-200"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div className="flex flex-col md:flex-row md:items-center space-y-2 md:space-y-0">
                          <Label
                            htmlFor="jabatan"
                            className="block font-semibold md:w-1/3"
                          >
                            Jabatan:
                          </Label>
                          <Input
                            type="text"
                            id="jabatan"
                            value={adminData.jabatan}
                            readOnly
                            className="border rounded w-full p-2 text-black bg-gray-200"
                          />
                        </div>

                        <div className="flex flex-col md:flex-row md:items-center space-y-2 md:space-y-0">
                          <Label
                            htmlFor="email"
                            className="block font-semibold md:w-1/3"
                          >
                            Email Asli:
                          </Label>
                          <Input
                            type="text"
                            id="email"
                            value={adminData.email || "-"}
                            readOnly
                            className="border rounded w-full p-2 text-black bg-gray-200"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div className="flex flex-col md:flex-row md:items-center space-y-2 md:space-y-0">
                          <Label
                            htmlFor="adminEmailInput"
                            className="block font-semibold md:w-1/3"
                          >
                            Email Login:
                          </Label>
                          <div className="w-full">
                            <Input
                              type="email"
                              id="adminEmailInput"
                              value={adminEmailInput}
                              onChange={(e) =>
                                setAdminEmailInput(e.target.value)
                              }
                              className="border rounded w-full p-2 text-black bg-white"
                              placeholder="Masukkan email untuk login admin"
                              required
                            />
                            <p className="text-xs text-gray-500 mt-1">
                              * Email ini yang akan digunakan pengurus untuk login
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col md:flex-row md:items-center space-y-2 md:space-y-0">
                          <Label
                            htmlFor="cabang"
                            className="block font-semibold md:w-1/3"
                          >
                            Cabang:
                          </Label>
                          <div className="w-full">
                            <div className="relative" ref={dropdownRef}>
                              <Input
                                type="text"
                                className="border-teal-500 rounded-lg p-2 bg-white shadow-sm w-full"
                                placeholder="Pilih Cabang"
                                value={selectedCabang}
                                readOnly
                                onFocus={() => {
                                  setQuery("");
                                  setShowDropdown(true);
                                }}
                              />
                              {showDropdown && (
                                <div className="absolute z-10 w-full mt-1">
                                  <Input
                                    type="text"
                                    className="border rounded-lg p-2 w-full"
                                    placeholder="Cari Cabang..."
                                    value={query}
                                    onChange={(e) =>
                                      setQuery(e.target.value)
                                    }
                                    autoFocus
                                  />
                                  <ul className="mt-1 max-h-48 overflow-y-auto bg-white border rounded-lg shadow-sm">
                                    {[...filteredOptions]
                                      .sort((a, b) => a.kecamatan.localeCompare(b.kecamatan, "id"))
                                      .map((item) => (
                                      <li
                                        key={item.idKecamatan}
                                        className="p-2 cursor-pointer hover:bg-gray-100"
                                        onClick={() => {
                                          handleCabangChange(item);
                                          setShowDropdown(false);
                                        }}
                                      >
                                        {item.kecamatan}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div className="flex flex-col md:flex-row md:items-center space-y-2 md:space-y-0">
                          <Label
                            htmlFor="password"
                            className="block font-semibold md:w-1/3"
                          >
                            Password:
                          </Label>
                          <div className="w-full relative">
                            <Input
                              type={showAddPassword ? "text" : "password"}
                              id="password"
                              value={editablePassword}
                              onChange={(e) => {
                                setEditablePassword(e.target.value);
                                setPasswordError("");
                              }}
                              className={`border rounded w-full p-2 pr-10 text-black bg-white ${
                                passwordError ? "border-red-500" : ""
                              }`}
                              placeholder="Masukkan password"
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setShowAddPassword(!showAddPassword)}
                              className="absolute right-3 top-2.5 text-gray-500 hover:text-gray-700 focus:outline-none"
                            >
                              <FontAwesomeIcon
                                icon={showAddPassword ? faEyeSlash : faEye}
                              />
                            </button>
                            {passwordError && (
                              <span className="text-red-500 text-sm mt-1 block">
                                {passwordError}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col md:flex-row md:items-center space-y-2 md:space-y-0">
                          <Label
                            htmlFor="role"
                            className="block font-semibold md:w-1/3"
                          >
                            Role:
                          </Label>
                          <select
                            id="role"
                            className="border rounded w-full p-2 text-black bg-white"
                            value={role}
                            onChange={handleRoleChange}
                          >
                            <option value="SUPERADMIN">
                              SUPER ADMIN
                            </option>
                            <option value="ADMIN">ADMIN</option>
                            <option value="EDITOR">EDITOR</option>
                          </select>
                        </div>
                      </div>

                      <div className="mt-6 flex justify-end">
                        <Button
                          className="bg-teal-600 text-white px-4 py-2 rounded w-full md:w-auto"
                          onClick={handleAddUser}
                        >
                          Tambah
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* POPUP: EDIT ADMIN */}
            {isEditPopupVisible && (
              <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex justify-center items-center mt-20 z-50">
                <div className="bg-white p-6 rounded-lg shadow-lg w-full md:w-3/6 max-h-[85vh] overflow-auto relative">
                  <Button
                    className="absolute top-2 right-2 bg-red-500 text-white hover:bg-red-600"
                    onClick={handleCloseEditPopup}
                  >
                    <FontAwesomeIcon icon={faTimes} className="w-5 h-5" />
                  </Button>

                  <h2 className="text-lg font-bold mb-4 text-center">
                    Edit Data Admin / Pengurus
                  </h2>

                  <form onSubmit={handleSaveEditAdmin} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label className="block font-semibold mb-1">
                          Nama Lengkap:
                        </Label>
                        <Input
                          type="text"
                          value={editAdminData.nama}
                          onChange={(e) =>
                            setEditAdminData({
                              ...editAdminData,
                              nama: e.target.value,
                            })
                          }
                          className="border rounded w-full p-2 text-black bg-white"
                          required
                        />
                      </div>

                      <div>
                        <Label className="block font-semibold mb-1">
                          NPA PGRI:
                        </Label>
                        <Input
                          type="text"
                          value={editAdminData.npaPgri}
                          readOnly
                          className="border rounded w-full p-2 text-black bg-gray-200"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label className="block font-semibold mb-1">
                          Email Login Pengurus:
                        </Label>
                        <Input
                          type="email"
                          value={editAdminData.email}
                          onChange={(e) =>
                            setEditAdminData({
                              ...editAdminData,
                              email: e.target.value,
                            })
                          }
                          className="border rounded w-full p-2 text-black bg-white"
                          placeholder="Email untuk login"
                          required
                        />
                        <p className="text-xs text-gray-500 mt-1">
                          * Email ini yang digunakan untuk login
                        </p>
                      </div>

                      <div>
                        <Label className="block font-semibold mb-1">
                          Cabang:
                        </Label>
                        <div className="relative" ref={editDropdownRef}>
                          <Input
                            type="text"
                            className="border-teal-500 rounded-lg p-2 bg-white shadow-sm w-full"
                            placeholder="Pilih Cabang"
                            value={selectedEditCabang}
                            readOnly
                            onFocus={() => {
                              setEditQuery("");
                              setShowEditDropdown(true);
                            }}
                          />
                          {showEditDropdown && (
                            <div className="absolute z-20 w-full mt-1">
                              <Input
                                type="text"
                                className="border rounded-lg p-2 w-full"
                                placeholder="Cari Cabang..."
                                value={editQuery}
                                onChange={(e) =>
                                  setEditQuery(e.target.value)
                                }
                                autoFocus
                              />
                              <ul className="mt-1 max-h-48 overflow-y-auto bg-white border rounded-lg shadow-lg">
                                {[...cabang]
                                  .filter((c) =>
                                    c.kecamatan
                                      .toLowerCase()
                                      .includes(editQuery.toLowerCase()),
                                  )
                                  .sort((a, b) =>
                                    a.kecamatan.localeCompare(
                                      b.kecamatan,
                                      "id",
                                    ),
                                  )
                                  .map((item) => (
                                    <li
                                      key={item.idKecamatan || item.id}
                                      className="p-2 cursor-pointer hover:bg-gray-100"
                                      onClick={() => {
                                        setSelectedEditCabang(
                                          item.kecamatan,
                                        );
                                        setShowEditDropdown(false);
                                      }}
                                    >
                                      {item.kecamatan}
                                    </li>
                                  ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label className="block font-semibold mb-1">
                          No. HP / WhatsApp:
                        </Label>
                        <Input
                          type="text"
                          value={editAdminData.nohp}
                          onChange={(e) =>
                            setEditAdminData({
                              ...editAdminData,
                              nohp: e.target.value,
                            })
                          }
                          className="border rounded w-full p-2 text-black bg-white"
                        />
                      </div>

                      <div>
                        <Label className="block font-semibold mb-1">
                          Role:
                        </Label>
                        <select
                          className="border rounded w-full p-2 text-black bg-white"
                          value={editAdminData.role}
                          onChange={(e) =>
                            setEditAdminData({
                              ...editAdminData,
                              role: e.target.value,
                            })
                          }
                        >
                          <option value="SUPERADMIN">SUPER ADMIN</option>
                          <option value="ADMIN">ADMIN</option>
                          <option value="EDITOR">EDITOR</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4">
                      <div>
                        <Label className="block font-semibold mb-1">
                          Password Akun:
                        </Label>
                        <div className="relative">
                          <Input
                            type={showEditModalPassword ? "text" : "password"}
                            value={editAdminData.password}
                            onChange={(e) => {
                              setEditAdminData({
                                ...editAdminData,
                                password: e.target.value,
                              });
                              setEditPasswordError("");
                            }}
                            className={`border rounded w-full p-2 pr-10 text-black bg-white ${
                              editPasswordError ? "border-red-500" : ""
                            }`}
                            placeholder="Kosongkan jika tidak diubah"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setShowEditModalPassword(!showEditModalPassword)
                            }
                            className="absolute right-3 top-2.5 text-gray-500 hover:text-gray-700 focus:outline-none"
                          >
                            <FontAwesomeIcon
                              icon={
                                showEditModalPassword ? faEyeSlash : faEye
                              }
                            />
                          </button>
                        </div>
                        {editPasswordError && (
                          <span className="text-red-500 text-sm mt-1 block">
                            {editPasswordError}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-6 flex justify-end space-x-3">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleCloseEditPopup}
                      >
                        Batal
                      </Button>
                      <Button
                        type="submit"
                        className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded"
                      >
                        Simpan Perubahan
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {isEditUserPopupVisible && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex justify-center items-center z-50 p-4">
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-md relative">
            <Button
              className="absolute top-2 right-2 bg-red-500 text-white hover:bg-red-600"
              onClick={() => setIsEditUserPopupVisible(false)}
            >
              <FontAwesomeIcon icon={faTimes} className="w-5 h-5" />
            </Button>
            <h2 className="text-lg font-bold mb-4 text-center">Edit Data User</h2>
            <form onSubmit={handleSaveEditUser} className="space-y-4">
              <div>
                <Label className="block font-semibold mb-1">Nama:</Label>
                <Input
                  type="text"
                  value={editUserData.nama}
                  onChange={(e) => {
                    setEditUserData({ ...editUserData, nama: e.target.value });
                    setEditUserError("");
                  }}
                  className="border rounded w-full p-2 text-black bg-white"
                  required
                />
              </div>
              <div>
                <Label className="block font-semibold mb-1">Password Lama:</Label>
                <Input
                  type="password"
                  value={editUserData.passwordLama}
                  onChange={(e) => {
                    setEditUserData({ ...editUserData, passwordLama: e.target.value });
                    setEditUserError("");
                  }}
                  className="border rounded w-full p-2 text-black bg-white"
                  placeholder="Kosongkan jika tidak mengubah password"
                  autoComplete="new-password"
                />
              </div>
              <div>
                <Label className="block font-semibold mb-1">Password Baru:</Label>
                <Input
                  type="password"
                  value={editUserData.passwordBaru}
                  onChange={(e) => {
                    setEditUserData({ ...editUserData, passwordBaru: e.target.value });
                    setEditUserError("");
                  }}
                  className="border rounded w-full p-2 text-black bg-white"
                  placeholder="Kosongkan jika tidak mengubah password"
                  autoComplete="new-password"
                />
              </div>
              {editUserError && (
                <p className="text-red-500 text-sm">{editUserError}</p>
              )}
              <div className="flex justify-end space-x-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditUserPopupVisible(false)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={savingEditUser}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded"
                >
                  {savingEditUser ? "Menyimpan..." : "Simpan Perubahan"}
                </Button>
              </div>
            </form>
            <div className="mt-5 border-t pt-4">
              {(editUserData.mustResetPassword || editUserData.mustChangePassword) && (
                <p className="text-amber-600 text-sm mb-3">
                  {editUserData.mustResetPassword
                    ? "Akun ini terkunci (5x gagal) dan wajib reset password."
                    : "Akun ini sedang memakai token password sementara dan wajib mengganti password."}
                </p>
              )}
              <Button
                type="button"
                onClick={handleAdminResetPassword}
                disabled={resettingAdminPassword}
                className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded w-full"
              >
                {resettingAdminPassword
                  ? "Mengirim token ke email..."
                  : "Reset Password Pengguna (Kirim Token ke Email)"}
              </Button>
              <p className="text-gray-500 text-xs mt-2">
                Khusus Admin/Superadmin. Sistem membuat token password sementara
                (huruf+angka+simbol) dan mengirimnya ke email pengguna.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Page;
