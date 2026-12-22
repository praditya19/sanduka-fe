"use client";
import React, { useState, useEffect, useRef } from "react";
import { useForm, Controller } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import dynamic from "next/dynamic";
import GlobalApi from "@/app/_utils/GlobalApi";
import toast, { Toaster } from "react-hot-toast";
import { useSearchParams } from "next/navigation";
import { AiOutlineInfoCircle } from "react-icons/ai";
import { useRouter } from "next/navigation";
import HeaderMobile from "@/app/_components/HeaderMobile";
import HeaderMenu from "@/app/_components/HeaderMenu";
import {
  FaTimesCircle,
  FaCheckCircle,
  FaExclamationCircle,
  FaCamera,
  FaUpload,
  FaArrowLeft,
  FaSpinner,
  FaLocationArrow,
  FaSearch,
  FaClipboardCheck,
  FaLock,
  FaCheck,
  FaMapMarkerAlt,
  FaWhatsapp,
  FaEye,
  FaEyeSlash,
  FaClock,
} from "react-icons/fa";

const MapComponent = dynamic(
  () => import("../../../_components/MapComponent"),
  {
    ssr: false,
  }
);

const GOOGLE_MAPS_API_KEY =
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

const padTwo = (value) => String(value).padStart(2, "0");

const normalizeDateValue = (value) => {
  if (value === null || value === undefined || value === "") return "";
  if (Array.isArray(value)) {
    if (value.length < 3) return "";
    const [year, month, day] = value.map(Number);
    if (!year || !month || !day) return "";
    return `${year}-${padTwo(month)}-${padTwo(day)}`;
  }
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return "";
    return `${value.getFullYear()}-${padTwo(value.getMonth() + 1)}-${padTwo(
      value.getDate()
    )}`;
  }
  const text = String(value).trim();
  if (!text) return "";
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (dateOnly) return `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`;
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return "";
  return `${parsed.getFullYear()}-${padTwo(parsed.getMonth() + 1)}-${padTwo(
    parsed.getDate()
  )}`;
};

const formatLocalDate = (date = new Date()) =>
  `${date.getFullYear()}-${padTwo(date.getMonth() + 1)}-${padTwo(
    date.getDate()
  )}`;

const formatDateTimeId = (value) => {
  if (value === null || value === undefined || value === "") return "";
  let date = null;
  if (Array.isArray(value)) {
    const [year, month, day, hour = 0, minute = 0, second = 0] = value.map(Number);
    if (year && month && day) {
      date = new Date(year, month - 1, day, hour, minute, second);
    }
  } else {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }
  if (!date) return "";
  const bulan = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
  ];
  return `${padTwo(date.getDate())} ${bulan[date.getMonth()]} ${date.getFullYear()}, ${padTwo(date.getHours())}.${padTwo(date.getMinutes())}`;
};

const limitHistoryField = (value, maxLength) => {
  const text = String(value ?? "").trim();
  const safe = text && text !== "null" && text !== "undefined" ? text : "-";
  return maxLength ? safe.slice(0, maxLength) : safe;
};

const buildHistoryPayload = ({
  date = new Date(),
  npa,
  nama,
  cabang,
  uraian,
  masuk = "-",
  keluar = "-",
  cabangKe2 = "-",
  unitKerja = "-",
  unitKerjaKe2 = "-",
  user,
  keterangan = null,
}) => ({
  hari: limitHistoryField(
    date.toLocaleDateString("id-ID", { weekday: "long" }),
    15
  ),
  tanggal: formatLocalDate(date),
  jam: `${padTwo(date.getHours())}:${padTwo(date.getMinutes())}:${padTwo(
    date.getSeconds()
  )}`,
  npa: limitHistoryField(npa, 20),
  nama: limitHistoryField(nama, 100),
  cabang: limitHistoryField(cabang, 50),
  uraian: uraian || "Edit Data",
  masuk: limitHistoryField(masuk, 30),
  keluar: limitHistoryField(keluar, 30),
  bulan: date.toLocaleDateString("id-ID", { month: "long" }),
  tahun: date.getFullYear(),
  cabang_ke_2: limitHistoryField(cabangKe2, 50),
  unit_kerja: limitHistoryField(unitKerja, 100),
  unit_kerja_ke_2: limitHistoryField(unitKerjaKe2, 100),
  user: limitHistoryField(user || nama, 50),
  keterangan: keterangan ? String(keterangan) : null,
});

const getSessionActor = (fallbackName) => {
  try {
    const role = sessionStorage.getItem("role");
    if (role === "USER") return fallbackName || "-";
    return sessionStorage.getItem("nama") || fallbackName || "-";
  } catch (error) {
    return fallbackName || "-";
  }
};

const recordHistorySafely = async (payload) => {
  try {
    await GlobalApi.createHistoryData(payload);
    return true;
  } catch (error) {
    console.error("Gagal mencatat riwayat data anggota:", error);
    toast.error("Perubahan tersimpan, tetapi riwayat gagal dicatat.");
    return false;
  }
};

const NotificationPopup = ({ type, title, message, details, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(
      () => {
        onClose();
      },
      Array.isArray(details) && details.length ? 12000 : 4000,
    );

    return () => clearTimeout(timer);
  }, [onClose, details]);

  const isSuccess = type === "success";
  const isError = type === "error";

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center px-4">
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]"
        onClick={onClose}
      ></div>
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
        <button
          onClick={onClose}
          type="button"
          className="absolute right-3 top-3 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-rose-600"
          aria-label="Tutup notifikasi"
        >
          <FaTimesCircle size={22} />
        </button>
        <div className="p-6 pt-8 text-center">
          <div
            className={`mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl ${
              isSuccess
                ? "bg-emerald-50 text-emerald-600"
                : isError
                  ? "bg-rose-50 text-rose-600"
                  : "bg-sky-50 text-sky-600"
            }`}
          >
            {isSuccess ? (
              <FaCheckCircle className="h-7 w-7" />
            ) : isError ? (
              <FaExclamationCircle className="h-7 w-7" />
            ) : (
              <FaClipboardCheck className="h-7 w-7" />
            )}
          </div>
          <h3
            className={`text-lg font-bold ${
              isSuccess
                ? "text-emerald-700"
                : isError
                  ? "text-rose-700"
                  : "text-slate-800"
            }`}
          >
            {title || (isSuccess ? "Berhasil!" : isError ? "Gagal!" : "Info")}
          </h3>
          <div className="mt-2 text-sm leading-relaxed text-slate-600">
            {message}
          </div>

          {Array.isArray(details) && details.length > 0 && (
            <div className="mt-4 max-h-56 overflow-y-auto rounded-2xl border border-rose-100 bg-rose-50/60 p-3 text-left">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-rose-700">
                Yang belum terisi ({details.length})
              </p>
              <ul className="space-y-1.5">
                {details.map((item, idx) => (
                  <li
                    key={`${item}-${idx}`}
                    className="flex items-start gap-2 text-xs font-medium text-rose-800 sm:text-sm"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                    <span className="break-words">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const isNomorWhatsappValid = (value) => {
  if (!value) return false;
  let digits = String(value).replace(/\D/g, "");
  if (digits.startsWith("62")) digits = "0" + digits.slice(2);
  else if (digits.startsWith("8")) digits = "0" + digits;
  return /^08\d{8,11}$/.test(digits);
};

const formatNomorWhatsapp = (value) => {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  else if (digits.startsWith("8")) digits = "62" + digits;
  return digits;
};

const onlyDigits = (value) => String(value || "").replace(/\D/g, "");

// Suara notifikasi berhasil (tanpa file eksternal).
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
  } catch (e) {}
};

const inputBase =
  "h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:ring-2 focus:ring-teal-500/70 disabled:cursor-not-allowed disabled:bg-slate-50";
const inputOk = `${inputBase} border-slate-300 focus:border-teal-500`;
const inputErr = `${inputBase} border-rose-400 bg-rose-50/30 focus:border-rose-500 focus:ring-rose-200`;

const FieldLabel = ({ children, required, badge, optional }) => (
  <Label className="mb-1.5 flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-700">
    <span>
      {children}
      {required && <span className="ml-0.5 text-rose-500">*</span>}
    </span>
    {badge && (
      <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 ring-1 ring-inset ring-teal-100">
        {badge}
      </span>
    )}
    {optional && (
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
        Opsional
      </span>
    )}
  </Label>
);

const FieldError = ({ error }) => {
  if (!error) return null;
  return (
    <p className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-rose-600">
      <FaExclamationCircle className="mt-0.5 h-3 w-3 shrink-0" />
      <span>{typeof error === "string" ? error : "Wajib diisi"}</span>
    </p>
  );
};

const Page = () => {
  const router = useRouter();
  const { control, setValue } = useForm();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [lokasiLabel, setLokasiLabel] = useState("");
  const [isClient, setIsClient] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [cabang, setCabang] = useState([]);
  const [jabatan, setJabatan] = useState([]);
  const [golonganJabatan, setGolonganJabatan] = useState([]);
  const [valueGolonganJabatan, setValueGolonganJabatan] = useState("");

  const [valueKategoriDaspen, setValueKategoriDaspen] = useState("");
  const [role, setRole] = useState(null);
  const [isValidRole, setIsValidRole] = useState(false);

  const [unitKerja, setUnitKerja] = useState([]);
  const [selectedCabang, setSelectedCabang] = useState(null);
  const [query, setQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [base64String, setBase64String] = useState("");
  const [selectedUnitKerja, setSelectedUnitKerja] = useState("");
  const [queryUnitKerja, setQueryUnitKerja] = useState("");
  const [showDropdownUnitKerja, setShowDropdownUnitKerja] = useState(false);
  const [filteredUnitKerja, setFilteredUnitKerja] = useState([]);
  const [today, setToday] = useState("");
  const [data, setData] = useState(null);
  const [isPopupVisible, setIsPopupVisible] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [npaPgri, setNpaPgri] = useState("");
  const [nomorRekening, setNomorRekening] = useState("");
  const [nip, setNip] = useState("");
  const [nik, setNik] = useState("");
  const [namaLengkap, setNamaLengkap] = useState("");
  const [tempatLahir, setTempatLahir] = useState("");
  const [jenisKelamin, setJenisKelamin] = useState("");
  const [kodePos, setKodePos] = useState("");
  const [nomorHp, setNomorHp] = useState("");
  const [namaSuamiIstri, setNamaSuamiIstri] = useState("");
  const [namaAnak, setNamaAnak] = useState([]);
  const [agama, setAgama] = useState("");
  const [golonganDarah, setGolonganDarah] = useState("");
  const [alamat, setAlamat] = useState("");
  const [tingkatSekolah, setTingkatSekolah] = useState("");
  const [statusSekolah, setStatusSekolah] = useState("");
  const [statusPegawai, setStatusPegawai] = useState("");
  const [pangkatGolongan, setPangkatGolongan] = useState("");
  const [mulaiJadiAnggotaPgri, setMulaiJadiAnggotaPgri] = useState("");
  const [pendidikanTerakhir, setPendidikanTerakhir] = useState("");
  const [sertifikatPendidik, setSertifikatPendidik] = useState("");
  const [mengajar, setMengajar] = useState("");
  const [isMobile, setIsMobile] = useState(false);
  const [valueJabatan, setValueJabatan] = useState("");
  const [fotoBase64, setFotoBase64] = useState("");
  const [preview, setPreview] = useState(null);
  const [fotoLama, setFotoLama] = useState("");
  const previousData = useRef(null);
  const [error, setError] = useState("");
  const [pesertaSanduka, setPesertaSanduka] = useState(false);
  const [pesertaDaspen, setPesertaDaspen] = useState(false);
  const [pesertaKtaDigital, setPesertaKtaDigital] = useState(false);
  const [daspenMatch, setDaspenMatch] = useState(false);
  const jabatanList = [
    { id: 1, jabatan: "Guru" },
    { id: 2, jabatan: "Kepala Sekolah" },
    { id: 3, jabatan: "Wakil Kepala Sekolah" },
    { id: 4, jabatan: "Kepala TU" },
    { id: 5, jabatan: "Tata Usaha" },
    { id: 6, jabatan: "Pustakawan" },
    { id: 7, jabatan: "Pengawas" },
    { id: 8, jabatan: "Penjaga" },
    { id: 9, jabatan: "Pamong" },
    { id: 10, jabatan: "Penilik" },
    { id: 11, jabatan: "Dosen" },
    { id: 12, jabatan: "Sarkodik" },
    { id: 13, jabatan: "Lain-Lain" },
  ];
  const [isPasswordInfoOpen, setIsPasswordInfoOpen] = useState(false);
  const [isLocationInfoOpen, setIsLocationInfoOpen] = useState(false);
  const [formattedMulaiJadiAnggota, setFormattedMulaiJadiAnggota] =
    useState("");
  const [tahunDiangkat, setTahunDiangkat] = useState([]);
  const [formattedTahunDiangkat, setFormattedTahunDiangkat] = useState("");
  const [tanggalLahir, setTanggalLahir] = useState("");
  const [formattedTanggalLahir, setFormattedTanggalLahir] = useState("");
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    npaPgri: "",
    nip: "",
    nik: "",
    namaLengkap: "",
    tempatLahir: "",
    tanggalLahir: "",
    jenisKelamin: "",
    agama: "",
    golonganDarah: "",
    alamat: "",
    latitude: "",
    longitude: "",
    kodePos: "",
    nomorHp: "",
    namaSuamiIstri: "",
    namaAnak: [],
    foto: null,
    cabang: "",
    unitKerja: "",
    jabatan: "",
    tingkatSekolah: "",
    statusSekolah: "",
    statusPegawai: "",
    tahunDiangkat: "",
    pangkatGolongan: "",
    pendidikanTerakhir: "",
    sertifikatPendidik: "",
    mulaiJadiAnggotaPgri: "",
    golonganJabatan: "",
    mengajar: "",
  });
  const [allUnitKerja, setAllUnitKerja] = useState([]);
  const cabangRef = useRef(null);
  const unitKerjaRef = useRef(null);
  const [errorFields, setErrorFields] = useState({});
  const [notification, setNotification] = useState(null);
  const [idAnggota, setIdAnggota] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [lokasiSearch, setLokasiSearch] = useState("");
  const [lokasiOptions, setLokasiOptions] = useState([]);
  const [searchingLokasi, setSearchingLokasi] = useState(false);
  const [updatedAt, setUpdatedAt] = useState("");

  // const handleChange = (index, e) => {
  //   const { value } = e.target;
  //   setNamaAnak((prevNamaAnak) => {
  //     const updatedNamaAnak = [...prevNamaAnak];
  //     updatedNamaAnak[index] = value;
  //     return updatedNamaAnak;
  //   });
  // };
  const handleChange = (index, e) => {
    const updatedNamaAnak = [...namaAnak];
    updatedNamaAnak[index] = e.target.value;
    setNamaAnak(updatedNamaAnak);
  };

  const terapkanKepesertaanDaspen = (ditemukan) => {
    if (!ditemukan) {
      setDaspenMatch(false);
      return;
    }
    setPesertaSanduka(true);
    setPesertaKtaDigital(true);
    setPesertaDaspen(true);
    setDaspenMatch(true);
  };

  const cekKepesertaanDaspen = async (nipValue) => {
    const value = String(nipValue || "").trim();
    if (!value) {
      setDaspenMatch(false);
      return;
    }
    try {
      const fileData = await GlobalApi.getFileByNip(value);
      terapkanKepesertaanDaspen(Boolean(fileData));
    } catch (error) {
      setDaspenMatch(false);
    }
  };

  const getAnggotaById = async (explicitId) => {
    const anggotaId = sessionStorage.getItem("anggotaId");
    const userId = sessionStorage.getItem("userId");

    const id = explicitId || anggotaId || userId;

    if (!id) {
      console.error(
        "User ID atau Anggota ID tidak ditemukan atau tidak valid."
      );
      return;
    }
    setIdAnggota(id);

    try {
      const response = await GlobalApi.getUserById(id);
      previousData.current = response;
      // 35
      if (response) {
        setNamaLengkap(response.namaLengkap || "");
        setPassword(response.passwordNew || response.password || "");
        setEmail(response.email || "");
        setValue("email", response.email || "");
        setNpaPgri(response.npaPgri || "");
        setNomorRekening(response.nomorRekening || "");
        setTempatLahir(response.tempatLahir || "");
        setTanggalLahir(response.tanggalLahir || "");
        setFormattedTanggalLahir(
          normalizeDateValue(response.tanggalLahir)
        );
        setNip(response.nip || "");
        setNik(response.nik || "");
        setJenisKelamin(response.jenisKelamin || "");
        setValue("jenisKelamin", response.jenisKelamin);
        setAgama(response.agama);
        setValue("agama", response.agama || "");
        setGolonganDarah(response.golonganDarah || "");
        setValue("golonganDarah", response.golonganDarah);
        setAlamat(response.alamat || "");
        setKodePos(response.kodePos || "");
        setNomorHp(response.nomorHp || "");
        setNamaSuamiIstri(response.namaSuamiIstri || "");
        let anakList = [];
        if (Array.isArray(response.namaAnak)) {
          anakList = response.namaAnak;
        } else if (typeof response.namaAnak === "string" && response.namaAnak.trim()) {
          try {
            const parsed = JSON.parse(response.namaAnak);
            anakList = Array.isArray(parsed) ? parsed : [response.namaAnak];
          } catch (e) {
            anakList = response.namaAnak
              .split(",")
              .map((n) => n.trim())
              .filter(Boolean);
          }
        }
        setNamaAnak(anakList);
        const punyaKoordinat =
          response.latitude &&
          response.longitude &&
          Number(response.latitude) !== 0 &&
          Number(response.longitude) !== 0;
        setLatitude(punyaKoordinat ? response.latitude : "");
        setLongitude(punyaKoordinat ? response.longitude : "");
        setLokasiLabel(response.lokasi || "");
        if (punyaKoordinat && !response.lokasi) {
          reverseGeocode(response.latitude, response.longitude);
        }
        setSelectedUnitKerja(response.unitKerja || "");
        setQueryUnitKerja(response.unitKerja || "");
        setSelectedCabang(response.cabang);
        setQuery(response.cabang || "");
        setValue("cabang", response.cabang || "");
        setValue("unitKerja", response.unitKerja || "");
        setTingkatSekolah(response.tingkatSekolah || "");
        setValue("tingkatSekolah", response.tingkatSekolah);
        setStatusSekolah(response.statusSekolah || "");
        setValue("statusSekolah", response.statusSekolah);
        setStatusPegawai(response.statusPegawai || "");
        setValue("statusPegawai", response.statusPegawai);
        setPangkatGolongan(response.pangkatGolongan || "");
        setTahunDiangkat(response.tahunDiangkat || "");
        setMulaiJadiAnggotaPgri(response.mulaiJadiAnggotaPgri || "");
        setFormattedMulaiJadiAnggota(
          normalizeDateValue(response.mulaiJadiAnggotaPgri)
        );
        setPendidikanTerakhir(response.pendidikanTerakhir || "");
        setValue("pendidikanTerakhir", response.pendidikanTerakhir);
        setSertifikatPendidik(response.sertifikatPendidik || "");
        setValueGolonganJabatan(response.golonganJabatan);
        setValueKategoriDaspen(response.kategoriDaspen || "");
        setValue("golonganJabatan", response.golonganJabatan);
        setJabatan(response.jabatan);

        setValue("jabatan", response.jabatan || "");

        setValueJabatan(response.jabatan);
        setMengajar(response.mengajar);
        setValue("mengajar", response.mengajar || "");

        setPesertaSanduka(response.pesertaSanduka === "Ya");
        setPesertaDaspen(response.pesertaDaspen === "Ya");
        setPesertaKtaDigital(response.pesertaKtaDigital === "Ya");
      }

      setUpdatedAt(response.updatedAt || response.lastUpdateIuran || "");
      let normalizedFoto = response.foto || "";
      if (normalizedFoto) {
        try {
          const decoded = atob(normalizedFoto);
          if (/^(\/9j\/|iVBOR|UklGR|R0lGOD)/.test(decoded)) {
            normalizedFoto = decoded;
          }
        } catch (error) {
          console.error("Error decoding Base64:", error);
        }
      }
      setFotoLama(normalizedFoto);
      setFotoBase64(normalizedFoto ? [normalizedFoto] : [null]);
    } catch (error) {
      console.error("Error Saat Mendapatkan Data:", error);
    }
  };

  useEffect(() => {
    return () => {
      setValueJabatan("");
      setJabatan([]);
    };
  }, []);

  const handleCreateHistory = async () => {
    try {
      const changedFields = [];

      if (previousData.current) {
        const prev = previousData.current;
        const normalizeText = (value) =>
          value === null || value === undefined ? "" : String(value);
        const sameValue = (a, b) => normalizeText(a) === normalizeText(b);
        const toNamaAnakArray = (value) => {
          if (Array.isArray(value)) return value;
          if (typeof value === "string" && value.trim() !== "") {
            try {
              const parsed = JSON.parse(value);
              return Array.isArray(parsed) ? parsed : [value];
            } catch (error) {
              return [value];
            }
          }
          return [];
        };

        if (!sameValue(email, prev.email)) changedFields.push("Email");
        const prevPasswordLabel = prev.passwordNew || prev.password || "";
        if (password && !sameValue(password, prevPasswordLabel))
          changedFields.push("Password");
        if (!sameValue(npaPgri, prev.npaPgri)) changedFields.push("NPA PGRI");
        if (!sameValue(namaLengkap, prev.namaLengkap))
          changedFields.push("Nama Lengkap");
        if (!sameValue(nomorHp, prev.nomorHp)) changedFields.push("Nomor HP");
        if (!sameValue(alamat, prev.alamat)) changedFields.push("Alamat");
        if (!sameValue(nik, prev.nik)) changedFields.push("NIK");
        if (!sameValue(nip, prev.nip)) changedFields.push("NIP");
        if (!sameValue(nomorRekening, prev.nomorRekening))
          changedFields.push("Nomor Rekening");
        if (!sameValue(tempatLahir, prev.tempatLahir))
          changedFields.push("Tempat Lahir");
        if (
          normalizeDateValue(tanggalLahir) !==
          normalizeDateValue(prev.tanggalLahir)
        )
          changedFields.push("Tanggal Lahir");
        if (!sameValue(jenisKelamin, prev.jenisKelamin))
          changedFields.push("Jenis Kelamin");
        if (!sameValue(agama, prev.agama)) changedFields.push("Agama");
        if (!sameValue(golonganDarah, prev.golonganDarah))
          changedFields.push("Golongan Darah");
        if (!sameValue(kodePos, prev.kodePos)) changedFields.push("Kode Pos");

        if (selectedFile || (prev.foto && !fotoBase64[0]))
          changedFields.push("Foto");

        if (!sameValue(latitude, prev.latitude)) changedFields.push("Latitude");
        if (!sameValue(longitude, prev.longitude))
          changedFields.push("Longitude");
        if (!sameValue(lokasiLabel, prev.lokasi)) changedFields.push("Lokasi");
        if (!sameValue(namaSuamiIstri, prev.namaSuamiIstri))
          changedFields.push("Nama Suami/Istri");

        const prevNamaAnak = toNamaAnakArray(prev.namaAnak);
        const currentNamaAnak = toNamaAnakArray(namaAnak);
        if (
          prevNamaAnak.length !== currentNamaAnak.length ||
          currentNamaAnak.some(
            (name, index) => !sameValue(name, prevNamaAnak[index])
          )
        ) {
          if (currentNamaAnak.some((name) => normalizeText(name).trim() !== "")) {
            changedFields.push("Nama Anak");
          }
        }

        if (!sameValue(selectedCabang, prev.cabang))
          changedFields.push("Cabang");
        if (!sameValue(selectedUnitKerja, prev.unitKerja))
          changedFields.push("Unit Kerja");
        if (!sameValue(valueJabatan, prev.jabatan))
          changedFields.push("Jabatan");
        if (!sameValue(tingkatSekolah, prev.tingkatSekolah))
          changedFields.push("Tingkat Sekolah");
        if (!sameValue(statusSekolah, prev.statusSekolah))
          changedFields.push("Status Sekolah");
        if (!sameValue(statusPegawai, prev.statusPegawai))
          changedFields.push("Status Pegawai");
        if (!sameValue(pangkatGolongan, prev.pangkatGolongan))
          changedFields.push("Pangkat Golongan");
        if (!sameValue(pendidikanTerakhir, prev.pendidikanTerakhir))
          changedFields.push("Pendidikan Terakhir");
        if (!sameValue(valueGolonganJabatan, prev.golonganJabatan))
          changedFields.push("Golongan Jabatan");
        if (!sameValue(mengajar, prev.mengajar)) changedFields.push("Mengajar");
        if (!sameValue(sertifikatPendidik, prev.sertifikatPendidik))
          changedFields.push("Sertifikat Pendidik");
        if (
          normalizeDateValue(tahunDiangkat) !==
          normalizeDateValue(prev.tahunDiangkat)
        )
          changedFields.push("Tahun Diangkat");
        if (
          normalizeDateValue(mulaiJadiAnggotaPgri) !==
          normalizeDateValue(prev.mulaiJadiAnggotaPgri)
        )
          changedFields.push("Mulai Jadi Anggota PGRI");
        if (!sameValue(valueKategoriDaspen, prev.kategoriDaspen))
          changedFields.push("Kategori Daspen");
        if (
          !sameValue(
            pesertaSanduka ? "Ya" : "Tidak",
            prev.pesertaSanduka || "Tidak",
          )
        )
          changedFields.push("Peserta Sanduka");
        if (
          !sameValue(
            pesertaDaspen ? "Ya" : "Tidak",
            prev.pesertaDaspen || "Tidak",
          )
        )
          changedFields.push("Peserta Daspen");
        if (
          !sameValue(
            pesertaKtaDigital ? "Ya" : "Tidak",
            prev.pesertaKtaDigital || "Tidak",
          )
        )
          changedFields.push("Peserta KTA Digital");
      }

      if (changedFields.length === 0) return;

      const fields = [...changedFields];
      let uraian = "Edit Data";

      if (fields.length === 1) {
        uraian = `Edit ${fields[0]}`;
      } else if (fields.length === 2) {
        uraian = `Edit ${fields[0]} dan ${fields[1]}`;
      } else if (fields.length > 2) {
        const lastField = fields[fields.length - 1];
        uraian = `Edit ${fields.slice(0, -1).join(", ")}, dan ${lastField}`;
      }

      await recordHistorySafely(
        buildHistoryPayload({
          npa: npaPgri,
          nama: namaLengkap,
          cabang: selectedCabang,
          unitKerja: selectedUnitKerja,
          uraian,
          user: getSessionActor(namaLengkap),
          keterangan: `Perubahan data anggota: ${fields.join(", ")}`,
        })
      );
    } catch (error) {
      console.error("Failed to create history data:", error);
    }
  };

  const validateStep1 = () => {
    const errors = [];
    const add = (key, label, id, message) =>
      errors.push({ key, label, id, message: message || "Wajib diisi" });

    const hasFoto =
      Boolean(selectedFile) ||
      Boolean(fotoLama) ||
      Boolean(Array.isArray(fotoBase64) && fotoBase64[0]);
    if (!hasFoto) {
      add("foto", "Foto (wajib menggunakan batik PGRI)", "fotoSection", "Foto wajib diunggah");
    }

    if (!email.trim()) {
      add("email", "Email", "email", "Email wajib diisi");
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      add("email", "Email (format tidak valid)", "email", "Format email tidak valid");
    }

    if (password && password.length < 6) {
      add("password", "Password Login (minimal 6 karakter)", "password", "Password minimal 6 karakter");
    }

    if (!String(npaPgri || "").trim()) {
      add("npaPgri", "NPA PGRI (minimal 11 digit angka)", "npaPgri", "NPA PGRI wajib diisi");
    } else if (!/^\d+$/.test(String(npaPgri).trim())) {
      add("npaPgri", "NPA PGRI (hanya angka)", "npaPgri", "NPA PGRI hanya boleh berisi angka");
    } else if (String(npaPgri).trim().length < 11) {
      add("npaPgri", "NPA PGRI (minimal 11 digit angka)", "npaPgri", "NPA PGRI minimal 11 digit angka");
    }

    if (!nik.trim()) {
      add("nik", "NIK (16 digit angka)", "nik", "NIK wajib diisi");
    } else if (!/^\d{16}$/.test(nik.trim())) {
      add("nik", "NIK (harus 16 digit angka)", "nik", "NIK harus 16 digit angka");
    }

    if (!namaLengkap.trim()) add("namaLengkap", "Nama Lengkap", "namaLengkap", "Nama lengkap wajib diisi");
    if (!tempatLahir.trim()) add("tempatLahir", "Tempat Lahir", "tempatLahir", "Tempat lahir wajib diisi");

    const tgl = normalizeDateValue(tanggalLahir) || formattedTanggalLahir;
    if (!tgl) add("tanggalLahir", "Tanggal Lahir", "tanggalLahir", "Tanggal lahir wajib diisi");
    if (!jenisKelamin) add("jenisKelamin", "Jenis Kelamin", "jenisKelamin", "Jenis kelamin wajib dipilih");
    if (!agama) add("agama", "Agama", "agama", "Agama wajib dipilih");
    if (!golonganDarah) add("golonganDarah", "Golongan Darah", "golonganDarah", "Golongan darah wajib dipilih");
    if (!alamat.trim()) add("alamat", "Alamat", "alamat", "Alamat wajib diisi");

    if (!kodePos.trim()) {
      add("kodePos", "Kode Pos (5 digit angka)", "kodePos", "Kode pos wajib diisi");
    } else if (!/^\d{5}$/.test(kodePos.trim())) {
      add("kodePos", "Kode Pos (harus 5 digit angka)", "kodePos", "Kode pos harus 5 digit angka");
    }

    if (!nomorHp.trim()) {
      add("nomorHp", "Nomor HP / WhatsApp", "nomorHp", "Nomor HP wajib diisi");
    } else if (!isNomorWhatsappValid(nomorHp)) {
      add("nomorHp", "Nomor HP / WhatsApp (format tidak valid)", "nomorHp", "Nomor HP tidak valid");
    }

    if (
      !latitude ||
      !longitude ||
      Number(latitude) === 0 ||
      Number(longitude) === 0 ||
      Number.isNaN(Number(latitude)) ||
      Number.isNaN(Number(longitude))
    ) {
      add(
        "lokasi",
        "Lokasi (klik Get Location atau pilih lokasi di peta)",
        "lokasiSection",
        "Lokasi wajib diisi. Klik Get Location atau pilih lokasi terlebih dahulu.",
      );
    }

    return errors;
  };

  const validateStep2 = () => {
    const errors = [];
    const add = (key, label, id, message) =>
      errors.push({ key, label, id, message: message || "Wajib diisi" });
    const tahun = normalizeDateValue(tahunDiangkat) || formattedTahunDiangkat;

    if (!selectedCabang) add("cabang", "Cabang", "cabang", "Cabang wajib dipilih");
    if (!selectedUnitKerja) add("unitKerja", "Unit Kerja", "unitKerja", "Unit kerja wajib dipilih");
    if (!valueJabatan) add("jabatan", "Jabatan", "jabatan", "Jabatan wajib dipilih");
    if (!tingkatSekolah) add("tingkatSekolah", "Tingkat Sekolah", "tingkatSekolah", "Tingkat sekolah wajib dipilih");
    if (!statusSekolah) add("statusSekolah", "Status Sekolah", "statusSekolah", "Status sekolah wajib dipilih");
    if (!statusPegawai) add("statusPegawai", "Status Pegawai", "statusPegawai", "Status pegawai wajib dipilih");
    if (!tahun) add("tahunDiangkat", "Tahun Diangkat", "tahunDiangkat", "Tahun diangkat wajib diisi");
    if (!pangkatGolongan) add("pangkatGolongan", "Pangkat Golongan", "pangkatGolongan", "Pangkat golongan wajib dipilih");
    if (!pendidikanTerakhir) add("pendidikanTerakhir", "Pendidikan Terakhir", "pendidikanTerakhir", "Pendidikan terakhir wajib dipilih");
    if (!sertifikatPendidik) add("sertifikatPendidik", "Sertifikat Pendidik", "sertifikatPendidik", "Sertifikat pendidik wajib dipilih");
    if (!valueGolonganJabatan) add("golonganJabatan", "Golongan Jabatan", "golonganJabatan", "Golongan jabatan wajib dipilih");
    if (!String(mengajar || "").trim()) add("mengajar", "Mengajar", "mengajar", "Mengajar wajib diisi");

    return errors;
  };

  const showMissingErrors = (errors, intro) => {
    const map = {};
    errors.forEach((err) => {
      map[err.key] = err.message || "Wajib diisi";
    });
    setErrorFields(map);
    setNotification({
      type: "error",
      title: "Data Belum Lengkap",
      message:
        intro ||
        "Ada kolom yang belum terisi lengkap. Silakan periksa daftar berikut:",
      details: errors.map((err) => err.label),
    });
    const first = errors[0];
    if (first?.id) {
      setTimeout(() => {
        const element = document.getElementById(first.id);
        if (element) {
          element.scrollIntoView({ behavior: "smooth", block: "center" });
          const focusTarget = element.matches("input, select, textarea, button")
            ? element
            : element.querySelector("input, select, textarea, button");
          if (focusTarget) focusTarget.focus({ preventScroll: true });
        }
      }, 60);
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const anggotaId = sessionStorage.getItem("anggotaId");
    const userId = sessionStorage.getItem("userId");
    const id = idAnggota || anggotaId || userId;

    if (!id) {
      console.error(
        "User ID atau Anggota ID tidak ditemukan atau tidak valid."
      );
      return;
    }

    const step1Errors = validateStep1();
    const step2Errors = validateStep2();

    if (step1Errors.length > 0 || step2Errors.length > 0) {
      const allErrors = [...step1Errors, ...step2Errors];
      showMissingErrors(
        allErrors,
        "Data belum lengkap. Lengkapi kolom berikut sebelum menyimpan:",
      );
      return;
    }
    setErrorFields({});

    const formattedTahunDiangkat =
      normalizeDateValue(tahunDiangkat) || formattedTahunDiangkat;
    const formattedTanggalLahir =
      normalizeDateValue(tanggalLahir) || formattedTanggalLahir;

    // const cleanNamaAnak = Array.isArray(namaAnak)
    //   ? namaAnak.map((name) => (typeof name === "string" ? name.trim() : name))
    //   : [];
    const cleanNamaAnak = (namaAnakArray) => {
      if (typeof namaAnakArray === "string") {
        try {
          namaAnakArray = JSON.parse(namaAnakArray);
        } catch (error) {
          console.error("Gagal parse JSON:", error);
          return [];
        }
      }

      if (!Array.isArray(namaAnakArray)) {
        console.error("namaAnakArray bukan array:", namaAnakArray);
        return [];
      }

      return namaAnakArray.map((name) =>
        typeof name === "string" ? name.replace(/[[\]"\\]/g, "").trim() : name
      );
    };

    const cleanedNamaAnak = cleanNamaAnak(namaAnak);

    const formattedMulaiJadiAnggota =
      normalizeDateValue(mulaiJadiAnggotaPgri) || formatLocalDate(new Date());

    const formData = new FormData();

    const originalPassword =
      previousData.current?.passwordNew || previousData.current?.password || "";
    const isPasswordChanged =
      !originalPassword || password !== originalPassword;
    if (isPasswordChanged && password) {
      formData.append("password", password);
    }

    formData.append("email", email.trim());
    formData.append("npaPgri", npaPgri.trim());
    formData.append("nomorRekening", nomorRekening || "");
    formData.append("nip", nip.trim());
    formData.append("nik", nik.trim());
    formData.append("namaLengkap", namaLengkap.trim());
    formData.append("tempatLahir", tempatLahir.trim());
    formData.append("tanggalLahir", formattedTanggalLahir);
    formData.append("jenisKelamin", jenisKelamin);
    formData.append("agama", agama);
    formData.append("golonganDarah", golonganDarah);
    formData.append("alamat", alamat.trim());
    formData.append("latitude", latitude);
    formData.append("longitude", longitude);
    formData.append("lokasi", lokasiLabel || "");
    formData.append("kodePos", kodePos.trim());
    formData.append("nomorHp", nomorHp.trim());
    formData.append("namaSuamiIstri", namaSuamiIstri || "");

    if (selectedFile) {
      formData.append("foto", selectedFile);
    }

    formData.append("cabang", selectedCabang);
    formData.append("unitKerja", selectedUnitKerja);
    formData.append("jabatan", valueJabatan);
    formData.append("tingkatSekolah", tingkatSekolah);
    formData.append("statusSekolah", statusSekolah);
    formData.append("statusPegawai", statusPegawai);
    formData.append("tahunDiangkat", formattedTahunDiangkat);
    formData.append("pangkatGolongan", pangkatGolongan);
    formData.append("pendidikanTerakhir", pendidikanTerakhir);
    formData.append("sertifikatPendidik", sertifikatPendidik);
    formData.append("mulaiJadiAnggotaPgri", formattedMulaiJadiAnggota);
    formData.append("golonganJabatan", valueGolonganJabatan);
    formData.append("kategoriDaspen", valueKategoriDaspen);
    formData.append("mengajar", mengajar.trim());
    cleanedNamaAnak
      .filter((name) => typeof name === "string" && name.trim())
      .forEach((name) => formData.append("namaAnak", name.trim()));
    formData.append("pesertaSanduka", pesertaSanduka ? "Ya" : "Tidak");
    formData.append("pesertaDaspen", pesertaDaspen ? "Ya" : "Tidak");
    formData.append("pesertaKtaDigital", pesertaKtaDigital ? "Ya" : "Tidak");

    try {
      await GlobalApi.updateUserById(id, formData);
    } catch (error) {
      console.error("Gagal mengupdate data:", error);
      const serverMessage =
        error?.response?.data?.message ||
        error?.response?.data ||
        (typeof error?.response?.data === "string" ? error.response.data : "");
      setNotification({
        type: "error",
        title: "Gagal Menyimpan",
        message:
          typeof serverMessage === "string" && serverMessage.trim()
            ? serverMessage
            : "Terjadi kesalahan saat menyimpan data. Silakan coba lagi.",
      });
      return;
    }

    await handleCreateHistory();

    // Notifikasi suara saat data berhasil disimpan.
    playSuccessSound();

    setNotification({
      type: "success",
      title: "Data Berhasil Disimpan",
      message: "Perubahan data anggota berhasil disimpan.",
    });
    sessionStorage.removeItem("anggotaId");
    setTimeout(() => {
      const role = sessionStorage.getItem("role");

      if (role === "USER") {
        router.push("/home");
      } else {
        router.push("/anggota/data-anggota");
      }
    }, 3000);
  };

  const handleConfirmAndSendData = async () => {
    try {
      const role = sessionStorage.getItem("role");
      const anggotaId = sessionStorage.getItem("anggotaId");
      const userId = sessionStorage.getItem("userId");

      let idToUse = null;

      if (role === "SUPERADMIN" || role === "ADMIN") {
        idToUse = anggotaId;
      } else if (role === "USER") {
        idToUse = userId;
      }

      if (!idToUse) {
        setNotification({
          type: "error",
          message: `ID tidak ditemukan!`,
        });
        return;
      }

      const nipData = await GlobalApi.getFileByNip(nip);
      if (nipData?.verifikasi === true) {
        terapkanKepesertaanDaspen(true);
        setNotification({
          type: "success",
          message: `Data Anda sudah Tersinkronisasi!`,
        });
        handleClosePopup();
        return;
      }

      const response = await GlobalApi.updateRegisUser(idToUse, data);
      const responseMessage =
        typeof response === "string" ? response.trim() : "";
      const alreadySynced =
        /sudah\s*tersingkronisasi|sudah\s*tersinkronisasi/i.test(
          responseMessage
        );

      if (!alreadySynced) {
        await recordHistorySafely(
          buildHistoryPayload({
            npa: npaPgri,
            nama: namaLengkap,
            cabang: selectedCabang,
            unitKerja: selectedUnitKerja,
            uraian: "Sinkronisasi Daspen",
            user: getSessionActor(namaLengkap),
            keterangan: "Data anggota disinkronkan dengan data Daspen",
          })
        );
      }

      terapkanKepesertaanDaspen(true);
      playSuccessSound();
      setNotification({
        type: "success",
        title: "Data Tersinkronisasi",
        message: `Data Berhasil disinkronkan!`,
      });
      handleClosePopup();
    } catch (error) {
      console.error("Error saat mengirim data:", error);
      setNotification({
        type: "error",
        message: `Terjadi kesalahan saat mengirim data. Silahkan coba lagi.`,
      });
    }
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (cabangRef.current && !cabangRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
      if (unitKerjaRef.current && !unitKerjaRef.current.contains(e.target)) {
        setShowDropdownUnitKerja(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleBackClick = () => {
    router.push("/anggota/data-anggota");
    sessionStorage.removeItem("anggotaId");
  };

  const handleCloseLocationInfo = () => {
    setIsLocationInfoOpen(false);
  };

  const handleOpenPasswordInfo = () => {
    setIsPasswordInfoOpen(true);
    setIsLocationInfoOpen(false);
  };

  const handleClosePasswordInfo = () => {
    setIsPasswordInfoOpen(false);
  };

  const filteredOptions = cabang.filter((item) =>
    item.kecamatan.toLowerCase().includes(query.toLowerCase())
  );

  const handleUnitKerjaChange = (item) => {
    setSelectedUnitKerja(item.unitKerja);
    setQueryUnitKerja(item.unitKerja || "");
    setShowDropdownUnitKerja(false);
    setErrorFields((prev) => {
      const next = { ...prev };
      delete next.unitKerja;
      return next;
    });
  };

  const handleCekNip = async () => {
    try {
      const data = await GlobalApi.getByNIP(nip);
      setData(data);
      terapkanKepesertaanDaspen(Boolean(data));
      setIsPopupVisible(true);
      setNotification({
        type: "success",
        message: `Data ditemukan!`,
      });
    } catch (error) {
      console.error("Gagal mengambil data NIP:", error);
      setNotification({
        type: "error",
        message: `Data NIP tidak ada. Silahkan hubungi admin!`,
      });
    }
  };

  const handleClosePopup = () => {
    setIsPopupVisible(false);
  };

  const convertToDateString = (value) => normalizeDateValue(value);

  useEffect(() => {
    getAnggotaById(id || undefined);
  }, [id]);

  useEffect(() => {
    const value = String(nip || "").trim();
    if (value.length < 8) {
      setDaspenMatch(false);
      return;
    }
    const timer = setTimeout(() => {
      cekKepesertaanDaspen(value);
    }, 600);
    return () => clearTimeout(timer);
  }, [nip]);

  useEffect(() => {
    const formattedLahir = convertToDateString(tanggalLahir);
    const formattedDiangkat = convertToDateString(tahunDiangkat);
    const formattedMulai = convertToDateString(mulaiJadiAnggotaPgri);

    setFormattedTanggalLahir(formattedLahir);
    setFormattedTahunDiangkat(formattedDiangkat);
    setFormattedMulaiJadiAnggota(formattedMulai);
  }, [tanggalLahir, tahunDiangkat, mulaiJadiAnggotaPgri]);

  useEffect(() => {
    const currentDate = formatLocalDate(new Date());
    setToday(currentDate);

    updateUnitKerja();
    setIsClient(true);
  }, []);

  const compressImage = (file) =>
    new Promise((resolve, reject) => {
      const img = new window.Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const maxSize = 800;
        let { width, height } = img;
        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob) return reject(new Error("Gagal memproses foto"));
            resolve(new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" }));
          },
          "image/jpeg",
          0.8,
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Gagal membaca foto"));
      };
      img.src = url;
    });

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      setPreview(null);
      setBase64String("");
      return;
    }
    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setNotification({
        type: "error",
        title: "Format Foto Salah",
        message: "Foto harus berformat JPG, PNG, atau WEBP.",
      });
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotification({
        type: "error",
        title: "Ukuran Foto Terlalu Besar",
        message: "Ukuran foto maksimal 5 MB. Silakan pilih foto lain.",
      });
      event.target.value = "";
      return;
    }
    try {
      const compressed = await compressImage(file);
      setSelectedFile(compressed);
      setPreview(URL.createObjectURL(compressed));
      setErrorFields((prev) => {
        const next = { ...prev };
        delete next.foto;
        return next;
      });
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result.split(",")[1];
        setBase64String(base64String);
      };
      reader.readAsDataURL(compressed);
    } catch (err) {
      setNotification({
        type: "error",
        title: "Gagal Memproses Foto",
        message: "Foto tidak dapat diproses. Silakan pilih foto lain.",
      });
    }
  };

  const updateUnitKerja = (kecamatan) => {
    const filteredUnitKerja = unitKerja.filter((item) => {
      return item.cabang === kecamatan;
    });
    setFilteredUnitKerja(filteredUnitKerja);
  };

  const handleCabangChange = (item) => {
    setSelectedCabang(item.kecamatan);
    setQuery("");
    setShowDropdown(false);
    setSelectedUnitKerja("");
    setQueryUnitKerja("");
    setShowDropdownUnitKerja(false);
    setErrorFields((prev) => {
      const next = { ...prev };
      delete next.cabang;
      delete next.unitKerja;
      return next;
    });

    if (Array.isArray(allUnitKerja)) {
      setFilteredUnitKerja(
        allUnitKerja.filter((uk) => uk.cabang === item.kecamatan)
      );
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      const anggotaId = sessionStorage.getItem("anggotaId");
      const userId = sessionStorage.getItem("userId");

      const id = anggotaId || userId;

      if (!id) {
        console.error(
          "User ID atau Anggota ID tidak ditemukan atau tidak valid."
        );
        return;
      }

      try {
        const response = await GlobalApi.getUserById(id);
        const data = response;

        if (data.tahunDiangkat) {
          const formattedDate = normalizeDateValue(data.tahunDiangkat);
          if (formattedDate) {
            setTahunDiangkat(formattedDate);
            setValue("tahunDiangkat", formattedDate);
          }
        }
      } catch (error) {
        console.error("Error fetching user data:", error);
      }
    };

    fetchData();
  }, [setValue]);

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

  useEffect(() => {
    fetchJabatan();
  }, []);

  const fetchJabatan = async () => {
    try {
      const response = await GlobalApi.getJabatan();

      setJabatan(response.data || []);
    } catch (error) {
      console.error("Error fetching jabatan:", error);
    }
  };

  useEffect(() => {
    fetchJabatan();
  }, []);

  const fetchGolonganJabatan = async () => {
    try {
      const response = await GlobalApi.getGolonganJabatan();
      setGolonganJabatan(response.data || []);
    } catch (error) {
      console.error("Error fetching golongan jabatan:", error);
    }
  };

  useEffect(() => {
    fetchGolonganJabatan();
  }, []);

  useEffect(() => {}, [golonganJabatan]);

  useEffect(() => {
    const fetchUnitKerja = async () => {
      try {
        const response = await GlobalApi.getUnitKerja();
        setAllUnitKerja(response.data || []);
        setFilteredUnitKerja(response.data || []);
      } catch (error) {
        console.error("Error fetching unit kerja:", error);
      }
    };

    fetchUnitKerja();
  }, []);

  const reverseGeocode = async (lat, lng) => {
    if (GOOGLE_MAPS_API_KEY) {
      try {
        const res = await fetch(
          `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&language=id&key=${GOOGLE_MAPS_API_KEY}`,
        );
        const data = await res.json();
        if (data.status === "OK" && data.results?.[0]?.formatted_address) {
          setLokasiLabel(data.results[0].formatted_address);
          return;
        }
      } catch (err) {
        console.error("Gagal mengambil nama lokasi Google:", err);
      }
    }
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&lat=${lat}&lon=${lng}`,
        { headers: { Accept: "application/json" } },
      );
      const data = await res.json();
      if (data?.display_name) setLokasiLabel(data.display_name);
    } catch (err) {
      console.error("Gagal mengambil nama lokasi:", err);
    }
  };

  const handleGetLocation = () => {
    setLoading(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLatitude(position.coords.latitude);
          setLongitude(position.coords.longitude);
          setLokasiLabel(
            `Lokasi GPS (${position.coords.latitude.toFixed(6)}, ${position.coords.longitude.toFixed(6)})`,
          );
          setLokasiSearch("");
          setLokasiOptions([]);
          setErrorFields((prev) => {
            const next = { ...prev };
            delete next.lokasi;
            return next;
          });
          reverseGeocode(position.coords.latitude, position.coords.longitude);
          setError("");
          setLoading(false);
        },
        () => {
          const pesan =
            "Gagal mendapatkan lokasi. Pastikan izin lokasi aktif lalu coba lagi.";
          setError(pesan);
          setNotification({ type: "error", message: pesan });
          setLoading(false);
        },
        { enableHighAccuracy: true, timeout: 15000 },
      );
    } else {
      setError("Geolocation is not supported by this browser.");
      setLoading(false);
    }
  };

  const handleRemoveInput = (index) => {
    setNamaAnak((prevNamaAnak) => {
      const updatedNamaAnak = prevNamaAnak.filter((_, i) => i !== index);

      setFormData((prevFormData) => ({
        ...prevFormData,
        namaAnak: updatedNamaAnak,
      }));

      return updatedNamaAnak;
    });
  };

  const handleAddInput = () => {
    setNamaAnak((prevNamaAnak) => [...prevNamaAnak, ""]);
  };

  const cleanName = (name) => {
    if (typeof name !== "string") return name;
    return name.replace(/[[\]"\\]/g, "");
  };

  const handleResize = () => {
    setIsMobile(window.innerWidth <= 768);
  };

  useEffect(() => {
    handleResize();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  useEffect(() => {
    const userRole = sessionStorage.getItem("role");

    if (userRole === "ADMIN" || userRole === "SUPERADMIN") {
      setRole(userRole);
      setIsValidRole(true);
    } else {
      setIsValidRole(false);
    }
  }, []);

  const handlePositionChange = (newLatitude, newLongitude) => {
    setLatitude(newLatitude);
    setLongitude(newLongitude);
    setLokasiLabel(
      `Koordinat: ${Number(newLatitude).toFixed(6)}, ${Number(newLongitude).toFixed(6)}`,
    );
    setErrorFields((prev) => {
      const next = { ...prev };
      delete next.lokasi;
      return next;
    });
    reverseGeocode(newLatitude, newLongitude);
  };

  // Pencarian lokasi (sama seperti form pendaftaran)
  const cariLokasiNominatim = async (keyword) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=id&q=${encodeURIComponent(keyword)}`,
        { headers: { Accept: "application/json" } },
      );
      const data = await res.json();
      return Array.isArray(data)
        ? data.map((item) => ({
            label: item.display_name,
            lat: parseFloat(item.lat),
            lng: parseFloat(item.lon),
          }))
        : [];
    } catch (err) {
      console.error("Gagal mencari lokasi (Nominatim):", err);
      return [];
    }
  };

  const cariLokasiGoogle = async (keyword) => {
    if (!GOOGLE_MAPS_API_KEY) return [];
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(keyword)}&language=id&key=${GOOGLE_MAPS_API_KEY}`,
      );
      const data = await res.json();
      if (data.status === "OK" && Array.isArray(data.results)) {
        return data.results.slice(0, 5).map((item) => ({
          label: item.formatted_address,
          lat: item.geometry.location.lat,
          lng: item.geometry.location.lng,
        }));
      }
    } catch (err) {
      console.error("Gagal mencari lokasi (Google):", err);
    }
    return [];
  };

  const pilihLokasi = (item) => {
    setLatitude(item.lat);
    setLongitude(item.lng);
    setLokasiLabel(item.label);
    setLokasiSearch(item.label);
    setLokasiOptions([]);
    setErrorFields((prev) => {
      const next = { ...prev };
      delete next.lokasi;
      return next;
    });
    setError("");
  };

  useEffect(() => {
    const keyword = lokasiSearch.trim();
    if (keyword.length < 3) {
      setLokasiOptions([]);
      return;
    }
    let aktif = true;
    const timer = setTimeout(async () => {
      setSearchingLokasi(true);
      let hasil = await cariLokasiGoogle(keyword);
      if (!hasil.length) hasil = await cariLokasiNominatim(keyword);
      if (aktif) {
        setLokasiOptions(hasil);
        setSearchingLokasi(false);
      }
    }, 600);
    return () => {
      aktif = false;
      clearTimeout(timer);
    };
  }, [lokasiSearch]);

  useEffect(() => {
    if (!Array.isArray(allUnitKerja)) return;
    const byCabang = selectedCabang
      ? allUnitKerja.filter((uk) => uk.cabang === selectedCabang)
      : allUnitKerja;
    const q = String(queryUnitKerja || "").toLowerCase();
    setFilteredUnitKerja(
      byCabang.filter((uk) =>
        String(uk.unitKerja || "").toLowerCase().includes(q),
      ),
    );
  }, [allUnitKerja, selectedCabang, queryUnitKerja]);

  const clearErr = (...keys) => {
    setErrorFields((prev) => {
      const next = { ...prev };
      keys.forEach((key) => delete next[key]);
      return next;
    });
  };

  const tanggalLahirValue =
    formattedTanggalLahir || normalizeDateValue(tanggalLahir) || "";
  const tahunDiangkatValue =
    formattedTahunDiangkat || normalizeDateValue(tahunDiangkat) || "";
  const mulaiJadiAnggotaValue =
    formattedMulaiJadiAnggota ||
    normalizeDateValue(mulaiJadiAnggotaPgri) ||
    "";
  const fotoMime = (() => {
    const b = String(fotoLama || "");
    if (b.startsWith("iVBOR")) return "image/png";
    if (b.startsWith("UklGR")) return "image/webp";
    if (b.startsWith("R0lGOD")) return "image/gif";
    return "image/jpeg";
  })();
  const fotoSrc =
    preview ||
    (fotoLama ? `data:${fotoMime};base64,${fotoLama}` : "");
  const updatedAtLabel = formatDateTimeId(updatedAt);
  const stepOneFilledCount = [
    email,
    password,
    npaPgri,
    nik,
    namaLengkap,
    tempatLahir,
    tanggalLahirValue,
    jenisKelamin,
    agama,
    golonganDarah,
    alamat,
    kodePos,
    nomorHp,
    latitude && longitude && Number(latitude) !== 0 ? "ok" : "",
  ].filter((v) => String(v || "").trim()).length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-teal-50/70 to-emerald-50">
      {isMobile ? <HeaderMobile /> : <HeaderMenu />}

      {notification && (
        <NotificationPopup
          type={notification.type}
          title={notification.title}
          message={notification.message}
          details={notification.details}
          onClose={() => setNotification(null)}
        />
      )}

      <div className="mx-auto w-full max-w-5xl px-3 pb-14 pt-6 sm:px-6 sm:pt-10">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-800">
              <FaMapMarkerAlt className="h-3 w-3" /> Edit Anggota
            </span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Edit Data Anggota
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Perbarui data pribadi dan data pekerjaan anggota pada satu
              tampilan. Kolom bertanda{" "}
              <span className="font-semibold text-rose-500">*</span> wajib
              diisi.
            </p>
            {updatedAtLabel && (
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                <FaClock className="h-3 w-3" /> Terakhir diperbarui:{" "}
                {updatedAtLabel}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleBackClick}
            className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 sm:self-auto"
          >
            <FaArrowLeft className="h-3.5 w-3.5" /> Kembali ke Data Anggota
          </button>
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-6">
          <section className="overflow-hidden rounded-3xl border border-white/80 bg-white/95 shadow-xl shadow-slate-200/70">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-teal-50/80 to-emerald-50/40 px-4 py-4 sm:px-7">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 text-sm font-bold text-white shadow-sm">
                  1
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-800 sm:text-lg">
                    Data Pribadi
                  </h2>
                  <p className="text-xs text-slate-500 sm:text-sm">
                    Identitas, kontak, foto, dan lokasi rumah anggota.
                  </p>
                </div>
              </div>
              <span className="hidden shrink-0 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-teal-700 ring-1 ring-teal-100 sm:inline-flex">
                {stepOneFilledCount} kolom terisi
              </span>
            </div>
            <div className="space-y-7 p-4 sm:p-7">
              {/* Foto */}
              <section id="fotoSection">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
                    <FaCamera className="h-3 w-3" />
                  </span>
                  Foto Anggota
                </h3>
                <div
                  className={`flex flex-col items-center gap-4 rounded-2xl border-2 border-dashed p-4 sm:flex-row sm:p-5 ${
                    errorFields.foto
                      ? "border-rose-300 bg-rose-50/40"
                      : "border-teal-200 bg-teal-50/30"
                  }`}
                >
                  <div className="relative h-36 w-36 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    {fotoSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={fotoSrc}
                        alt="Foto anggota"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-slate-300">
                        <FaCamera className="h-8 w-8" />
                        <span className="text-[10px] font-medium">Belum ada foto</span>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 text-center sm:text-left">
                    {fotoSrc ? (
                      <p className="mb-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        <FaCheckCircle className="h-3 w-3" />{" "}
                        {preview
                          ? "Foto baru siap disimpan"
                          : "Foto tersimpan di database"}
                      </p>
                    ) : (
                      <p className="mb-2 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200">
                        <FaExclamationCircle className="h-3 w-3" /> Belum ada foto
                        tersimpan
                      </p>
                    )}
                    <p className="text-sm font-semibold text-slate-800">
                      Foto formal menggunakan batik PGRI{" "}
                      <span className="text-rose-500">*</span>
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      Format JPG, PNG, atau WEBP. Maksimal 5 MB. Foto akan
                      dikompres otomatis agar ringan.
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                      <label
                        htmlFor="foto"
                        className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700"
                      >
                        <FaUpload className="h-3.5 w-3.5" />
                        {fotoSrc ? "Ganti Foto" : "Pilih Foto"}
                      </label>
                      <input
                        type="file"
                        id="foto"
                        accept="image/jpeg,image/jpg,image/png,image/webp"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                      {selectedFile && (
                        <span className="max-w-[180px] truncate text-[11px] text-slate-500">
                          {selectedFile.name}
                        </span>
                      )}
                    </div>
                    <FieldError error={errorFields.foto} />
                    {error && (
                      <p className="mt-1.5 text-xs font-medium text-rose-600">
                        {error}
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {/* Identitas & Kontak */}
              <section>
                <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-800">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
                    <FaClipboardCheck className="h-3 w-3" />
                  </span>
                  Identitas &amp; Kontak
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel required badge="Harap diingat">
                      Email
                    </FieldLabel>
                    <Input
                      className={errorFields.email ? inputErr : inputOk}
                      type="email"
                      id="email"
                      placeholder="contoh: nama@email.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearErr("email");
                      }}
                    />
                    <FieldError error={errorFields.email} />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <FieldLabel optional>Password Login</FieldLabel>
                      <button
                        type="button"
                        onClick={handleOpenPasswordInfo}
                        className="mb-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline"
                      >
                        <AiOutlineInfoCircle className="h-4 w-4 text-rose-500" />
                        Info password
                      </button>
                    </div>
                    <div className="relative">
                      <Input
                        type={showPassword ? "text" : "password"}
                        id="password"
                        placeholder="Kosongkan jika tidak diubah"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          clearErr("password");
                        }}
                        className={`${errorFields.password ? inputErr : inputOk} pr-11`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-teal-600"
                        aria-label={
                          showPassword
                            ? "Sembunyikan password"
                            : "Tampilkan password"
                        }
                      >
                        {showPassword ? (
                          <FaEyeSlash className="h-4 w-4" />
                        ) : (
                          <FaEye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <FieldError error={errorFields.password} />
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      Isi hanya jika ingin mengganti password (minimal 6 karakter).
                    </p>
                  </div>

                  <div>
                    <FieldLabel required badge="Minimal 11 digit angka">
                      NPA PGRI
                    </FieldLabel>
                    <Input
                      className={errorFields.npaPgri ? inputErr : inputOk}
                      type="text"
                      inputMode="numeric"
                      id="npaPgri"
                      placeholder="Tuliskan NPA PGRI"
                      value={npaPgri}
                      maxLength={20}
                      onChange={(e) => {
                        setNpaPgri(onlyDigits(e.target.value));
                        clearErr("npaPgri");
                      }}
                    />
                    <FieldError error={errorFields.npaPgri} />
                  </div>

                  <div>
                    <FieldLabel required badge="16 digit angka">
                      NIK
                    </FieldLabel>
                    <Input
                      className={errorFields.nik ? inputErr : inputOk}
                      type="text"
                      inputMode="numeric"
                      id="nik"
                      placeholder="Tuliskan 16 digit NIK"
                      value={nik}
                      maxLength={16}
                      onChange={(e) => {
                        setNik(onlyDigits(e.target.value));
                        clearErr("nik");
                      }}
                    />
                    <FieldError error={errorFields.nik} />
                  </div>

                  <div>
                    <FieldLabel optional>NIP</FieldLabel>
                    <div className="flex gap-2">
                      <Input
                        className={errorFields.nip ? inputErr : inputOk}
                        type="text"
                        inputMode="numeric"
                        id="nip"
                        placeholder="Nomor Induk Pegawai"
                        value={nip}
                        onChange={(e) => {
                          setNip(e.target.value);
                          clearErr("nip");
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleCekNip}
                        className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700 sm:px-4"
                      >
                        <FaSearch className="h-3.5 w-3.5" /> Cek NIP
                      </button>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      Opsional. Kosongkan jika tidak memiliki NIP. Tombol Cek NIP
                      untuk mengecek kepesertaan Daspen Jateng.
                    </p>
                  </div>

                  <div>
                    <FieldLabel optional>Nomor Rekening</FieldLabel>
                    <Input
                      className={inputOk}
                      type="text"
                      id="nomorRekening"
                      placeholder="Tuliskan nomor rekening"
                      value={nomorRekening}
                      onChange={(e) => setNomorRekening(e.target.value)}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <FieldLabel required>Nama Lengkap</FieldLabel>
                    <Input
                      className={errorFields.namaLengkap ? inputErr : inputOk}
                      type="text"
                      id="namaLengkap"
                      placeholder="Tuliskan nama lengkap"
                      value={namaLengkap}
                      onChange={(e) => {
                        setNamaLengkap(e.target.value);
                        clearErr("namaLengkap");
                      }}
                    />
                    <FieldError error={errorFields.namaLengkap} />
                  </div>

                  <div>
                    <FieldLabel required>Tempat Lahir</FieldLabel>
                    <Input
                      className={errorFields.tempatLahir ? inputErr : inputOk}
                      type="text"
                      id="tempatLahir"
                      placeholder="Tuliskan tempat lahir"
                      value={tempatLahir}
                      onChange={(e) => {
                        setTempatLahir(e.target.value);
                        clearErr("tempatLahir");
                      }}
                    />
                    <FieldError error={errorFields.tempatLahir} />
                  </div>

                  <div>
                    <FieldLabel required>Tanggal Lahir</FieldLabel>
                    <Input
                      className={errorFields.tanggalLahir ? inputErr : inputOk}
                      type="date"
                      id="tanggalLahir"
                      value={tanggalLahirValue}
                      onChange={(e) => {
                        setTanggalLahir(e.target.value);
                        setFormattedTanggalLahir(e.target.value);
                        clearErr("tanggalLahir");
                      }}
                    />
                    <FieldError error={errorFields.tanggalLahir} />
                  </div>

                  <div>
                    <FieldLabel required>Jenis Kelamin</FieldLabel>
                    <Select
                      value={jenisKelamin || ""}
                      onValueChange={(v) => {
                        setJenisKelamin(v);
                        clearErr("jenisKelamin");
                      }}
                    >
                      <SelectTrigger
                        id="jenisKelamin"
                        className={errorFields.jenisKelamin ? inputErr : inputOk}
                      >
                        <SelectValue placeholder="Pilih jenis kelamin" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="LAKI_LAKI">Laki-laki</SelectItem>
                        <SelectItem value="PEREMPUAN">Perempuan</SelectItem>
                      </SelectContent>
                    </Select>
                    <FieldError error={errorFields.jenisKelamin} />
                  </div>

                  <div>
                    <FieldLabel required>Agama</FieldLabel>
                    <Select
                      value={agama || ""}
                      onValueChange={(v) => {
                        setAgama(v);
                        clearErr("agama");
                      }}
                    >
                      <SelectTrigger
                        id="agama"
                        className={errorFields.agama ? inputErr : inputOk}
                      >
                        <SelectValue placeholder="Pilih agama" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ISLAM">Islam</SelectItem>
                        <SelectItem value="KRISTEN">Kristen</SelectItem>
                        <SelectItem value="KATOLIK">Katolik</SelectItem>
                        <SelectItem value="HINDU">Hindu</SelectItem>
                        <SelectItem value="BUDHA">Budha</SelectItem>
                        <SelectItem value="KONGHUCU">Konghucu</SelectItem>
                        <SelectItem value="LAINNYA">Lainnya</SelectItem>
                      </SelectContent>
                    </Select>
                    <FieldError error={errorFields.agama} />
                  </div>

                  <div>
                    <FieldLabel required>Golongan Darah</FieldLabel>
                    <Select
                      value={golonganDarah || ""}
                      onValueChange={(v) => {
                        setGolonganDarah(v);
                        clearErr("golonganDarah");
                      }}
                    >
                      <SelectTrigger
                        id="golonganDarah"
                        className={errorFields.golonganDarah ? inputErr : inputOk}
                      >
                        <SelectValue placeholder="Pilih golongan darah" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="A">A</SelectItem>
                        <SelectItem value="B">B</SelectItem>
                        <SelectItem value="AB">AB</SelectItem>
                        <SelectItem value="O">O</SelectItem>
                      </SelectContent>
                    </Select>
                    <FieldError error={errorFields.golonganDarah} />
                  </div>

                  <div>
                    <FieldLabel required>Nomor HP / WhatsApp</FieldLabel>
                    <div className="relative">
                      <FaWhatsapp className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500" />
                      <Input
                        className={`${errorFields.nomorHp ? inputErr : inputOk} pl-10`}
                        type="tel"
                        inputMode="tel"
                        id="nomorHp"
                        placeholder="contoh: 081234567890"
                        value={nomorHp}
                        onChange={(e) => {
                          setNomorHp(e.target.value);
                          clearErr("nomorHp");
                        }}
                      />
                    </div>
                    <FieldError error={errorFields.nomorHp} />
                    {isNomorWhatsappValid(nomorHp) && (
                      <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                        <FaCheckCircle className="h-3 w-3" /> Format nomor valid
                        (WhatsApp: {formatNomorWhatsapp(nomorHp)})
                      </p>
                    )}
                  </div>

                  <div>
                    <FieldLabel required badge="5 digit angka">
                      Kode Pos
                    </FieldLabel>
                    <Input
                      className={errorFields.kodePos ? inputErr : inputOk}
                      type="text"
                      inputMode="numeric"
                      id="kodePos"
                      placeholder="Tuliskan kode pos"
                      value={kodePos}
                      maxLength={5}
                      onChange={(e) => {
                        setKodePos(onlyDigits(e.target.value));
                        clearErr("kodePos");
                      }}
                    />
                    <FieldError error={errorFields.kodePos} />
                  </div>

                  <div className="sm:col-span-2">
                    <FieldLabel required>Alamat Lengkap</FieldLabel>
                    <Textarea
                      id="alamat"
                      rows={3}
                      placeholder="Tuliskan alamat lengkap (jalan, RT/RW, desa/kelurahan, kecamatan, kabupaten)"
                      value={alamat}
                      onChange={(e) => {
                        setAlamat(e.target.value);
                        clearErr("alamat");
                      }}
                      className={`min-h-[84px] rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:ring-2 focus:ring-teal-500/70 ${
                        errorFields.alamat
                          ? "border-rose-400 bg-rose-50/30 focus:border-rose-500 focus:ring-rose-200"
                          : "border-slate-300 focus:border-teal-500"
                      }`}
                    />
                    <FieldError error={errorFields.alamat} />
                  </div>

                  <div>
                    <FieldLabel optional>Nama Suami/Istri</FieldLabel>
                    <Input
                      className={inputOk}
                      type="text"
                      id="namaSuamiIstri"
                      placeholder="Nama suami/istri"
                      value={namaSuamiIstri}
                      onChange={(e) => setNamaSuamiIstri(e.target.value)}
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <Label className="text-sm font-semibold text-slate-700">
                        Nama Anak
                        <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                          Opsional
                        </span>
                      </Label>
                      <button
                        type="button"
                        onClick={handleAddInput}
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-700 ring-1 ring-inset ring-teal-100 transition hover:bg-teal-100"
                      >
                        + Tambah Anak
                      </button>
                    </div>
                    {Array.isArray(namaAnak) && namaAnak.length > 0 ? (
                      <div className="space-y-2">
                        {namaAnak.map((name, index) => (
                          <div key={index} className="flex items-center gap-2">
                            <Input
                              className={inputOk}
                              type="text"
                              name={`namaAnak-${index}`}
                              placeholder={`Nama anak ke-${index + 1}`}
                              value={cleanName(name) || ""}
                              onChange={(e) => handleChange(index, e)}
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveInput(index)}
                              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-600 transition hover:bg-rose-100"
                              aria-label={`Hapus nama anak ke-${index + 1}`}
                            >
                              <FaTimesCircle className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-3 py-2.5 text-xs text-slate-400">
                        Belum ada nama anak. Klik &quot;+ Tambah Anak&quot; untuk
                        menambahkan.
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {/* Lokasi */}
              <section id="lokasiSection">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
                    <FaMapMarkerAlt className="h-3 w-3" />
                  </span>
                  Lokasi Rumah <span className="text-rose-500">*</span>
                </h3>
                <div
                  className={`rounded-2xl border p-4 sm:p-5 ${
                    errorFields.lokasi
                      ? "border-rose-300 bg-rose-50/40"
                      : "border-teal-100 bg-gradient-to-br from-teal-50/60 to-emerald-50/40"
                  }`}
                >
                  <p className="text-xs leading-relaxed text-slate-600">
                    Tentukan lokasi rumah dengan klik{" "}
                    <span className="font-semibold text-teal-700">
                      Get Location
                    </span>
                    , mencari nama tempat/alamat, atau menggeser pin pada peta.
                  </p>

                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <button
                      type="button"
                      onClick={handleGetLocation}
                      disabled={loading}
                      className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
                    >
                      {loading ? (
                        <>
                          <FaSpinner className="h-4 w-4 animate-spin" />
                          Mencari lokasi...
                        </>
                      ) : (
                        <>
                          <FaLocationArrow className="h-3.5 w-3.5" />
                          Get Location
                        </>
                      )}
                    </button>

                    <div className="relative flex-1">
                      <FaSearch className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <Input
                        className={`${inputOk} pl-9`}
                        type="text"
                        placeholder="Cari tempat/alamat (mis. Prambatan Kidul, Kudus)"
                        value={lokasiSearch}
                        onChange={(e) => setLokasiSearch(e.target.value)}
                        onFocus={() => {
                          if (lokasiLabel && !lokasiSearch) {
                            setLokasiSearch(lokasiLabel);
                          }
                        }}
                      />
                      {searchingLokasi && (
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-teal-600">
                          Mencari...
                        </span>
                      )}
                      {lokasiOptions.length > 0 && (
                        <div className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-60 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                          {lokasiOptions.map((item, idx) => (
                            <button
                              key={`${item.lat}-${item.lng}-${idx}`}
                              type="button"
                              onClick={() => pilihLokasi(item)}
                              className="flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left text-xs text-slate-700 transition hover:bg-teal-50"
                            >
                              <FaMapMarkerAlt className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
                              <span className="line-clamp-2">{item.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {latitude && longitude && Number(latitude) !== 0 ? (
                    <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                        <FaCheckCircle className="h-4 w-4" /> Lokasi tersimpan
                      </p>
                      <p className="mt-1 break-words text-xs text-slate-700">
                        {lokasiLabel ||
                          "Koordinat lokasi siap digunakan. Geser pin pada peta jika perlu."}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-slate-500">
                        {Number(latitude).toFixed(6)}, {Number(longitude).toFixed(6)}
                      </p>
                    </div>
                  ) : (
                    <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                      <p className="flex items-start gap-1.5 text-xs font-medium text-amber-800">
                        <FaExclamationCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        Lokasi belum dipilih. Klik Get Location, cari alamat, atau
                        pilih titik pada peta.
                      </p>
                    </div>
                  )}

                  <FieldError error={errorFields.lokasi} />

                  {latitude && longitude && Number(latitude) !== 0 && (
                    <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                      <MapComponent
                        latitude={latitude}
                        longitude={longitude}
                        locationLabel={lokasiLabel}
                        onPositionChange={handlePositionChange}
                      />
                    </div>
                  )}
                </div>
              </section>

            </div>
          </section>

          <section className="overflow-hidden rounded-3xl border border-white/80 bg-white/95 shadow-xl shadow-slate-200/70">
            <div className="flex items-center gap-3 border-b border-slate-100 bg-gradient-to-r from-teal-50/80 to-emerald-50/40 px-4 py-4 sm:px-7">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 text-sm font-bold text-white shadow-sm">
                2
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-800 sm:text-lg">
                  Data Pekerjaan
                </h2>
                <p className="text-xs text-slate-500 sm:text-sm">
                  Sekolah, jabatan, dan kepesertaan anggota.
                </p>
              </div>
            </div>
            <div className="space-y-7 p-4 sm:p-7">
              <section>
                <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-800">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
                    <FaClipboardCheck className="h-3 w-3" />
                  </span>
                  Data Sekolah &amp; Kepegawaian
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Cabang */}
                  <div ref={cabangRef}>
                    <FieldLabel required>Cabang</FieldLabel>
                    <div className="relative">
                      <Input
                        className={errorFields.cabang ? inputErr : inputOk}
                        type="text"
                        id="cabang"
                        placeholder="Pilih atau cari cabang"
                        value={query}
                        autoComplete="off"
                        onFocus={() => {
                          setShowDropdown(true);
                          if (query === selectedCabang) setQuery("");
                        }}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setShowDropdown(true);
                          clearErr("cabang");
                        }}
                      />
                      {selectedCabang && !showDropdown && (
                        <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                          <FaCheck className="h-3 w-3" /> Terpilih: {selectedCabang}
                        </p>
                      )}
                      {showDropdown && (
                        <div className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-56 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                          {Array.isArray(filteredOptions) &&
                          filteredOptions.length > 0 ? (
                            filteredOptions.map((item) => (
                              <button
                                key={item.id || item.kecamatan}
                                type="button"
                                onClick={() => handleCabangChange(item)}
                                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition hover:bg-teal-50 ${
                                  selectedCabang === item.kecamatan
                                    ? "bg-teal-50 font-semibold text-teal-700"
                                    : "text-slate-700"
                                }`}
                              >
                                <span>{item.kecamatan}</span>
                                {selectedCabang === item.kecamatan && (
                                  <FaCheck className="h-3.5 w-3.5 shrink-0" />
                                )}
                              </button>
                            ))
                          ) : (
                            <p className="px-3 py-2 text-xs text-slate-400">
                              Cabang tidak ditemukan
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                    <FieldError error={errorFields.cabang} />
                  </div>

                  {/* Unit Kerja */}
                  <div ref={unitKerjaRef}>
                    <FieldLabel required>Unit Kerja</FieldLabel>
                    <div className="relative">
                      <Input
                        className={errorFields.unitKerja ? inputErr : inputOk}
                        type="text"
                        id="unitKerja"
                        placeholder={
                          selectedCabang
                            ? "Pilih atau cari unit kerja"
                            : "Pilih cabang terlebih dahulu"
                        }
                        value={queryUnitKerja}
                        autoComplete="off"
                        onFocus={() => {
                          if (!selectedCabang) return;
                          setShowDropdownUnitKerja(true);
                          if (queryUnitKerja === selectedUnitKerja) {
                            setQueryUnitKerja("");
                          }
                        }}
                        onChange={(e) => {
                          setQueryUnitKerja(e.target.value);
                          setShowDropdownUnitKerja(true);
                          clearErr("unitKerja");
                        }}
                      />
                      {selectedUnitKerja && !showDropdownUnitKerja && (
                        <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                          <FaCheck className="h-3 w-3" /> Terpilih:{" "}
                          {selectedUnitKerja}
                        </p>
                      )}
                      {showDropdownUnitKerja && (
                        <div className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-56 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                          {Array.isArray(filteredUnitKerja) &&
                          filteredUnitKerja.length > 0 ? (
                            filteredUnitKerja.map((item) => (
                              <button
                                key={item.id || item.unitKerja}
                                type="button"
                                onClick={() => handleUnitKerjaChange(item)}
                                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition hover:bg-teal-50 ${
                                  selectedUnitKerja === item.unitKerja
                                    ? "bg-teal-50 font-semibold text-teal-700"
                                    : "text-slate-700"
                                }`}
                              >
                                <span>{item.unitKerja}</span>
                                {selectedUnitKerja === item.unitKerja && (
                                  <FaCheck className="h-3.5 w-3.5 shrink-0" />
                                )}
                              </button>
                            ))
                          ) : (
                            <p className="px-3 py-2 text-xs text-slate-400">
                              {selectedCabang
                                ? "Unit kerja tidak ditemukan"
                                : "Pilih cabang terlebih dahulu"}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                    <FieldError error={errorFields.unitKerja} />
                  </div>

                  <div>
                    <FieldLabel required>Jabatan</FieldLabel>
                    <Select
                      value={valueJabatan || ""}
                      onValueChange={(v) => {
                        setValueJabatan(v);
                        clearErr("jabatan");
                      }}
                    >
                      <SelectTrigger
                        id="jabatan"
                        className={errorFields.jabatan ? inputErr : inputOk}
                      >
                        <SelectValue placeholder="Pilih jabatan" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {jabatanList.map((item) => (
                            <SelectItem key={item.id} value={item.jabatan}>
                              {item.jabatan}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FieldError error={errorFields.jabatan} />
                  </div>

                  <div>
                    <FieldLabel required>Tingkat Sekolah</FieldLabel>
                    <Select
                      value={tingkatSekolah || ""}
                      onValueChange={(v) => {
                        setTingkatSekolah(v);
                        clearErr("tingkatSekolah");
                      }}
                    >
                      <SelectTrigger
                        id="tingkatSekolah"
                        className={errorFields.tingkatSekolah ? inputErr : inputOk}
                      >
                        <SelectValue placeholder="Pilih jenjang sekolah" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="PAUD">PAUD</SelectItem>
                          <SelectItem value="TK_RA">TK/RA</SelectItem>
                          <SelectItem value="SD_MI">SD/MI</SelectItem>
                          <SelectItem value="SMP_MTS">SMP/MTS</SelectItem>
                          <SelectItem value="SMA_MA">SMA/MA</SelectItem>
                          <SelectItem value="SMK">SMK</SelectItem>
                          <SelectItem value="SEKOLAH_LUAR_BIASA">
                            SEKOLAH LUAR BIASA
                          </SelectItem>
                          <SelectItem value="PERGURUAN_TINGGI">
                            PERGURUAN TINGGI
                          </SelectItem>
                          <SelectItem value="LAINNYA">Lainnya</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FieldError error={errorFields.tingkatSekolah} />
                  </div>

                  <div>
                    <FieldLabel required>Status Sekolah</FieldLabel>
                    <Select
                      value={statusSekolah || ""}
                      onValueChange={(v) => {
                        setStatusSekolah(v);
                        clearErr("statusSekolah");
                      }}
                    >
                      <SelectTrigger
                        id="statusSekolah"
                        className={errorFields.statusSekolah ? inputErr : inputOk}
                      >
                        <SelectValue placeholder="Pilih status sekolah" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="SWASTA">Swasta</SelectItem>
                          <SelectItem value="NEGERI">Negeri</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FieldError error={errorFields.statusSekolah} />
                  </div>

                  <div>
                    <FieldLabel required>Status Pegawai</FieldLabel>
                    <Select
                      value={statusPegawai || ""}
                      onValueChange={(v) => {
                        setStatusPegawai(v);
                        clearErr("statusPegawai");
                      }}
                    >
                      <SelectTrigger
                        id="statusPegawai"
                        className={errorFields.statusPegawai ? inputErr : inputOk}
                      >
                        <SelectValue placeholder="Pilih status pegawai" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="PNS">PNS</SelectItem>
                          <SelectItem value="NON_PNS">NON PNS</SelectItem>
                          <SelectItem value="PPPK">PPPK</SelectItem>
                          <SelectItem value="GTY">GTY</SelectItem>
                          <SelectItem value="GTTY">GTTY</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FieldError error={errorFields.statusPegawai} />
                  </div>

                  <div>
                    <FieldLabel required>Tahun Diangkat</FieldLabel>
                    <Input
                      className={errorFields.tahunDiangkat ? inputErr : inputOk}
                      type="date"
                      id="tahunDiangkat"
                      value={tahunDiangkatValue}
                      onChange={(e) => {
                        setTahunDiangkat(e.target.value);
                        setFormattedTahunDiangkat(e.target.value);
                        clearErr("tahunDiangkat");
                      }}
                    />
                    <FieldError error={errorFields.tahunDiangkat} />
                  </div>

                  <div>
                    <FieldLabel required>Pangkat Golongan</FieldLabel>
                    <Select
                      value={String(pangkatGolongan || "")}
                      onValueChange={(v) => {
                        if (!v) return;
                        setPangkatGolongan(v);
                        clearErr("pangkatGolongan");
                      }}
                    >
                      <SelectTrigger
                        id="pangkatGolongan"
                        className={errorFields.pangkatGolongan ? inputErr : inputOk}
                      >
                        <SelectValue placeholder="Pilih pangkat/golongan" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {Array.isArray(golonganJabatan) &&
                            golonganJabatan.map((item) => (
                              <SelectItem
                                key={item.id || item.golongan}
                                value={String(item.golongan)}
                              >
                                {item.golongan}
                              </SelectItem>
                            ))}
                          {pangkatGolongan &&
                            !golonganJabatan.some(
                              (item) =>
                                String(item.golongan) === String(pangkatGolongan),
                            ) && (
                              <SelectItem value={String(pangkatGolongan)}>
                                {pangkatGolongan}
                              </SelectItem>
                            )}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FieldError error={errorFields.pangkatGolongan} />
                  </div>

                  <div>
                    <FieldLabel required>Pendidikan Terakhir</FieldLabel>
                    <Select
                      value={pendidikanTerakhir || ""}
                      onValueChange={(v) => {
                        setPendidikanTerakhir(v);
                        clearErr("pendidikanTerakhir");
                      }}
                    >
                      <SelectTrigger
                        id="pendidikanTerakhir"
                        className={
                          errorFields.pendidikanTerakhir ? inputErr : inputOk
                        }
                      >
                        <SelectValue placeholder="Pilih pendidikan terakhir" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="SMA">SMA</SelectItem>
                          <SelectItem value="SMK">SMK</SelectItem>
                          <SelectItem value="DIPLOMA">DIPLOMA</SelectItem>
                          <SelectItem value="SARJANA">SARJANA</SelectItem>
                          <SelectItem value="MAGISTER">MAGISTER</SelectItem>
                          <SelectItem value="DOKTOR">DOKTOR</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FieldError error={errorFields.pendidikanTerakhir} />
                  </div>

                  <div>
                    <FieldLabel required>Sertifikat Pendidik</FieldLabel>
                    <Select
                      value={sertifikatPendidik || ""}
                      onValueChange={(v) => {
                        setSertifikatPendidik(v);
                        clearErr("sertifikatPendidik");
                      }}
                    >
                      <SelectTrigger
                        id="sertifikatPendidik"
                        className={
                          errorFields.sertifikatPendidik ? inputErr : inputOk
                        }
                      >
                        <SelectValue placeholder="Pilih status sertifikat" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="YA">Sudah</SelectItem>
                          <SelectItem value="TIDAK">Belum</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FieldError error={errorFields.sertifikatPendidik} />
                  </div>

                  <div>
                    <FieldLabel optional badge="Berdasarkan data Daspen Jateng">
                      Kategori Daspen
                    </FieldLabel>
                    <Select
                      value={valueKategoriDaspen || ""}
                      onValueChange={(v) => setValueKategoriDaspen(v)}
                    >
                      <SelectTrigger
                        id="kategoriDaspen"
                        className={inputOk}
                      >
                        <SelectValue placeholder="Pilih kategori Daspen" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="I">I</SelectItem>
                          <SelectItem value="II">II</SelectItem>
                          <SelectItem value="III">III</SelectItem>
                          <SelectItem value="non_kategori">Non Kategori</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <FieldLabel required>Golongan Jabatan</FieldLabel>
                    <Select
                      value={valueGolonganJabatan || ""}
                      onValueChange={(v) => {
                        setValueGolonganJabatan(v);
                        clearErr("golonganJabatan");
                      }}
                    >
                      <SelectTrigger
                        id="golonganJabatan"
                        className={
                          errorFields.golonganJabatan ? inputErr : inputOk
                        }
                      >
                        <SelectValue placeholder="Pilih golongan jabatan" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="Pendidik">Pendidik</SelectItem>
                          <SelectItem value="Tenaga Kependidikan">
                            Tenaga Kependidikan
                          </SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                      *Pendidik usia pensiun 60 tahun. *Tenaga Kependidikan usia
                      pensiun 58 tahun.
                    </p>
                    <FieldError error={errorFields.golonganJabatan} />
                  </div>

                  <div className="sm:col-span-2">
                    <FieldLabel required badge="Mata pelajaran">
                      Mengajar
                    </FieldLabel>
                    <Input
                      className={errorFields.mengajar ? inputErr : inputOk}
                      type="text"
                      id="mengajar"
                      placeholder="Contoh: Guru Kelas / Matematika"
                      value={mengajar || ""}
                      onChange={(e) => {
                        setMengajar(e.target.value);
                        clearErr("mengajar");
                      }}
                    />
                    <FieldError error={errorFields.mengajar} />
                  </div>
                </div>
              </section>

              <section>
                <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-800">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
                    <FaCheckCircle className="h-3 w-3" />
                  </span>
                  Kepesertaan &amp; Keanggotaan
                </h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel optional>Mulai Jadi Anggota PGRI</FieldLabel>
                    <Input
                      className={inputOk}
                      type="date"
                      id="mulaiJadiAnggotaPgri"
                      value={mulaiJadiAnggotaValue}
                      onChange={(e) => {
                        setMulaiJadiAnggotaPgri(e.target.value);
                        setFormattedMulaiJadiAnggota(e.target.value);
                      }}
                    />
                  </div>
                  <div className="flex flex-col justify-center gap-2.5">
                    <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-teal-100 bg-teal-50/40 px-4 py-3 transition hover:bg-teal-50">
                      <input
                        type="checkbox"
                        id="pesertaSanduka"
                        className="h-4 w-4 accent-teal-600"
                        checked={pesertaSanduka}
                        onChange={(e) => setPesertaSanduka(e.target.checked)}
                      />
                      <span className="text-sm font-semibold text-slate-700">
                        Peserta Sanduka
                      </span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-teal-100 bg-teal-50/40 px-4 py-3 transition hover:bg-teal-50">
                      <input
                        type="checkbox"
                        id="pesertaKtaDigital"
                        className="h-4 w-4 accent-teal-600"
                        checked={pesertaKtaDigital}
                        onChange={(e) => setPesertaKtaDigital(e.target.checked)}
                      />
                      <span className="text-sm font-semibold text-slate-700">
                        Peserta KTA Digital
                      </span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-teal-100 bg-teal-50/40 px-4 py-3 transition hover:bg-teal-50">
                      <input
                        type="checkbox"
                        id="pesertaDaspen"
                        className="h-4 w-4 accent-teal-600"
                        checked={pesertaDaspen}
                        onChange={(e) => setPesertaDaspen(e.target.checked)}
                      />
                      <span className="text-sm font-semibold text-slate-700">
                        Peserta Daspen
                      </span>
                    </label>
                    {daspenMatch && (
                      <p className="flex items-start gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] font-medium text-emerald-700">
                        <FaCheckCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        NIP ditemukan di data Daspen. Kepesertaan Sanduka, KTA
                        Digital, dan Daspen otomatis disamakan.
                      </p>
                    )}
                  </div>
                </div>
              </section>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={handleBackClick}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <FaArrowLeft className="h-3.5 w-3.5" /> Kembali
                </button>
                <button
                  type="submit"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-6 text-sm font-bold text-white shadow-md shadow-teal-200 transition hover:from-teal-700 hover:to-emerald-700"
                >
                  <FaCheckCircle className="h-4 w-4" /> Simpan Perubahan
                </button>
              </div>
            </div>
          </section>
        </form>

        <p className="mt-4 text-center text-[11px] text-slate-400">
          Pastikan data yang disimpan sudah benar. Setelah berhasil disimpan,
          Anda akan mendengar notifikasi suara dan diarahkan kembali.
        </p>
      </div>

      {/* Modal Info Password */}
      {isPasswordInfoOpen && (
        <div className="fixed inset-0 z-[99990] flex items-center justify-center px-4">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={handleClosePasswordInfo}
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-3 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
                <FaLock className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-800">
                Informasi Password
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-slate-600">
              Password login digunakan untuk masuk ke akun anggota. Isi kolom
              password hanya jika ingin mengganti password. Password minimal 6
              karakter dan sebaiknya mudah Anda ingat. Password akan di-hash
              otomatis oleh sistem agar lebih aman.
            </p>
            <button
              type="button"
              onClick={handleClosePasswordInfo}
              className="mt-5 h-11 w-full rounded-xl bg-teal-600 text-sm font-semibold text-white transition hover:bg-teal-700"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}

      {/* Modal Cek NIP / Daspen */}
      {isPopupVisible && (
        <div className="fixed inset-0 z-[99990] flex items-center justify-center px-4">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={handleClosePopup}
          />
          <div className="relative z-10 w-full max-w-lg rounded-3xl bg-white p-5 shadow-2xl sm:p-6">
            <button
              type="button"
              onClick={handleClosePopup}
              className="absolute right-4 top-4 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-rose-600"
              aria-label="Tutup"
            >
              <FaTimesCircle className="h-5 w-5" />
            </button>
            <h2 className="pr-8 text-lg font-bold text-slate-800">
              Apakah Data Anda Sudah Benar?
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Data kepesertaan Daspen Jateng berdasarkan NIP yang dicek.
            </p>
            {data ? (
              <div className="mt-4 space-y-2 rounded-2xl border border-teal-100 bg-teal-50/50 p-4 text-sm">
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <span className="w-36 shrink-0 font-semibold text-slate-500">
                    Nama
                  </span>
                  <span className="font-medium text-slate-800">
                    {data.namaAnggota || "-"}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <span className="w-36 shrink-0 font-semibold text-slate-500">
                    Tanggal Lahir
                  </span>
                  <span className="font-medium text-slate-800">
                    {data.tanggalLahir || "-"}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <span className="w-36 shrink-0 font-semibold text-slate-500">
                    Cabang
                  </span>
                  <span className="font-medium text-slate-800">
                    {data.cabang || "-"}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <span className="w-36 shrink-0 font-semibold text-slate-500">
                    Unit Kerja
                  </span>
                  <span className="font-medium text-slate-800">
                    {data.unitKerja || "-"}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <span className="w-36 shrink-0 font-semibold text-slate-500">
                    Kategori Daspen
                  </span>
                  <span className="font-medium text-slate-800">
                    {data.kategoriDaspen || "-"}
                  </span>
                </div>
              </div>
            ) : (
              <p className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
                Data tidak tersedia.
              </p>
            )}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={handleClosePopup}
                className="h-11 rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Belum
              </button>
              <button
                type="button"
                onClick={handleConfirmAndSendData}
                className="h-11 rounded-xl bg-teal-600 px-5 text-sm font-semibold text-white transition hover:bg-teal-700"
              >
                Sudah
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default Page;
