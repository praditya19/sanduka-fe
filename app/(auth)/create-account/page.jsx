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
import dynamic from "next/dynamic";
import GlobalApi from "@/app/_utils/GlobalApi";
import { useRouter } from "next/navigation";
import {
  AiOutlineEye,
  AiOutlineEyeInvisible,
} from "react-icons/ai";
import {
  FaTimesCircle,
  FaCheckCircle,
  FaExclamationCircle,
  FaWhatsapp,
  FaMapMarkerAlt,
  FaCamera,
  FaUpload,
  FaArrowRight,
  FaArrowLeft,
  FaSpinner,
  FaLocationArrow,
  FaSearch,
  FaClipboardCheck,
  FaLock,
  FaCheck,
} from "react-icons/fa";
import Link from "next/link";

const MapComponent = dynamic(
  () => import("../../_components/MapComponent"),
  { ssr: false },
);

const GOOGLE_MAPS_API_KEY =
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

const LOKASI_DRAFT_KEY = "sanduka_lokasi_draft_v1";

const STEPS = [
  { id: 1, title: "Syarat & Ketentuan", short: "Syarat" },
  { id: 2, title: "Data Pribadi", short: "Pribadi" },
  { id: 3, title: "Data Pekerjaan", short: "Pekerjaan" },
  { id: 4, title: "Menunggu Verifikasi", short: "Verifikasi" },
  { id: 5, title: "Selesai", short: "Selesai" },
];

const STEP2_FIELD_IDS = {
  foto: "fotoSection",
  email: "email",
  password: "password",
  npaPgri: "npaPgri",
  nik: "nik",
  namaLengkap: "namaLengkap",
  tempatLahir: "tempatLahir",
  tanggalLahir: "tanggalLahir",
  jenisKelamin: "jenisKelaminField",
  agama: "agamaField",
  golonganDarah: "golonganDarahField",
  kodePos: "kodePos",
  nomorHp: "nomorHp",
  alamat: "alamat",
  lokasi: "lokasiSection",
};

const STEP3_LABELS = {
  cabang: "Cabang/Kecamatan",
  unitKerja: "Unit Kerja",
  jabatan: "Jabatan",
  tingkatSekolah: "Tingkat Sekolah",
  statusSekolah: "Status Sekolah",
  statusPegawai: "Status Pegawai",
  tahunDiangkat: "Tahun Diangkat",
  pangkatGolongan: "Pangkat Golongan",
  pendidikanTerakhir: "Pendidikan Terakhir",
  sertifikatPendidik: "Sertifikat Pendidik",
  golonganJabatan: "Golongan Jabatan",
  mengajar: "Mengajar",
};

const NotificationPopup = ({ type, title, message, details, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, details?.length ? 12000 : 4000);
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
          className="absolute right-3 top-3 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-rose-600"
          aria-label="Tutup notifikasi"
          type="button"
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

const toDateOnly = (value) => {
  if (!value) return null;
  if (Array.isArray(value)) {
    const [year, month, day] = value;
    if (!year || !month || !day) return null;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().split("T")[0];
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
      <span>{error.message || "Wajib diisi"}</span>
    </p>
  );
};

const Page = () => {
  const router = useRouter();

  const [step, setStep] = useState(2);
  const [notification, setNotification] = useState(null);

  // Foto
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [base64String, setBase64String] = useState("");
  const [fotoError, setFotoError] = useState("");

  // Lokasi
  const [latitude, setLatitude] = useState(0);
  const [longitude, setLongitude] = useState(0);
  const [lokasiLabel, setLokasiLabel] = useState("");
  const [lokasiSearch, setLokasiSearch] = useState("");
  const [lokasiOptions, setLokasiOptions] = useState([]);
  const [searchingLokasi, setSearchingLokasi] = useState(false);
  const [loadingLokasi, setLoadingLokasi] = useState(false);
  const [lokasiTersimpan, setLokasiTersimpan] = useState(false);

  // NPA
  const [npaMessage, setNpaMessage] = useState(null);
  const [npaTerdaftar, setNpaTerdaftar] = useState(false);
  const npaTerdaftarRef = useRef(false);
  const lastCheckedNpaRef = useRef("");
  const [showPassword, setShowPassword] = useState(false);

  // Data referensi
  const [cabang, setCabang] = useState([]);
  const [jabatan, setJabatan] = useState([]);
  const [golonganJabatan, setGolonganJabatan] = useState([]);
  const [allUnitKerja, setAllUnitKerja] = useState([]);
  const [filteredUnitKerjaByCabang, setFilteredUnitKerjaByCabang] = useState([]);
  const [selectedCabang, setSelectedCabang] = useState("");
  const [selectedUnitKerja, setSelectedUnitKerja] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [showDropdownUnitKerja, setShowDropdownUnitKerja] = useState(false);
  const [searchTermUnitKerja, setSearchTermUnitKerja] = useState("");
  const dropdownRef = useRef(null);
  const dropdownRefUnitKerja = useRef(null);

  // Lainnya
  const [namaAnak, setNamaAnak] = useState([]);
  const [today, setToday] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  const {
    register,
    handleSubmit,
    watch,
    control,
    formState: { errors },
    setValue,
    getValues,
    trigger,
  } = useForm({
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: {
      email: "",
      password: "P4ssword@1",
      npaPgri: "332",
      namaAnak: [],
    },
  });

  const nomorHpInput = watch("nomorHp");
  const isWhatsappAktif = isNomorWhatsappValid(nomorHpInput);
  const hasLocation =
    Number(latitude) !== 0 &&
    Number(longitude) !== 0 &&
    !Number.isNaN(Number(latitude)) &&
    !Number.isNaN(Number(longitude));

  // Pulihkan lokasi yang tersimpan di perangkat agar tidak hilang saat halaman dibuka lagi.
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(LOKASI_DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);
      const lat = Number(draft?.latitude);
      const lng = Number(draft?.longitude);
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat !== 0 &&
        lng !== 0
      ) {
        setLatitude(lat);
        setLongitude(lng);
        setLokasiLabel(String(draft?.lokasiLabel || ""));
        setLokasiTersimpan(true);
      }
    } catch (err) {
      console.warn("Gagal memulihkan lokasi tersimpan:", err);
    }
  }, []);

  // Simpan lokasi ke localStorage setiap kali berubah.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat === 0 ||
      lng === 0
    ) {
      return;
    }
    try {
      window.localStorage.setItem(
        LOKASI_DRAFT_KEY,
        JSON.stringify({
          latitude: lat,
          longitude: lng,
          lokasiLabel: lokasiLabel || "",
        }),
      );
      setLokasiTersimpan(true);
    } catch (err) {
      console.warn("Gagal menyimpan draf lokasi:", err);
    }
  }, [latitude, longitude, lokasiLabel]);

  useEffect(() => {
    const currentDate = new Date().toISOString().split("T")[0];
    setToday(currentDate);
    fetchData();
    fetchJabatan();
    fetchGolonganJabatan();
    fetchUnitKerja();
  }, []);

  const fetchData = async () => {
    try {
      const response = await GlobalApi.getCabang();
      setCabang(response.data || []);
    } catch (error) {
      console.error("Error fetching cabang:", error);
    }
  };

  const fetchJabatan = async () => {
    try {
      const response = await GlobalApi.getJabatan();
      setJabatan(response.data || []);
    } catch (error) {
      console.error("Error fetching jabatan:", error);
    }
  };

  const fetchGolonganJabatan = async () => {
    try {
      const response = await GlobalApi.getGolonganJabatan();
      setGolonganJabatan(response.data || []);
    } catch (error) {
      console.error("Error fetching golongan jabatan:", error);
    }
  };

  const fetchUnitKerja = async () => {
    try {
      const response = await GlobalApi.getUnitKerja();
      setAllUnitKerja(response.data || []);
    } catch (error) {
      console.error("Gagal memuat data Unit Kerja", error);
    }
  };

  useEffect(() => {
    if (!allUnitKerja.length) return;
    if (selectedCabang) {
      const filtered = allUnitKerja.filter(
        (unit) =>
          unit.cabang === selectedCabang &&
          String(unit.unitKerja || "")
            .toLowerCase()
            .includes(searchTermUnitKerja.toLowerCase()),
      );
      setFilteredUnitKerjaByCabang(filtered);
    } else {
      setFilteredUnitKerjaByCabang(
        allUnitKerja.filter((item) =>
          String(item.unitKerja || "")
            .toLowerCase()
            .includes(searchTermUnitKerja.toLowerCase()),
        ),
      );
    }
  }, [selectedCabang, searchTermUnitKerja, allUnitKerja]);

  const filteredCabang = cabang.filter((item) =>
    String(item.kecamatan || "")
      .toLowerCase()
      .includes(searchTerm.toLowerCase()),
  );

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
      if (
        dropdownRefUnitKerja.current &&
        !dropdownRefUnitKerja.current.contains(e.target)
      ) {
        setShowDropdownUnitKerja(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ---------- Lokasi ----------
  const reverseGeocodeNominatim = async (lat, lng) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&lat=${lat}&lon=${lng}`,
        { headers: { Accept: "application/json" } },
      );
      const data = await res.json();
      if (data?.display_name) {
        setLokasiLabel(data.display_name);
      }
    } catch (err) {
      console.error("Gagal mengambil nama lokasi:", err);
    }
  };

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
    await reverseGeocodeNominatim(lat, lng);
  };

  const clearLokasi = () => {
    setLatitude(0);
    setLongitude(0);
    setLokasiLabel("");
    setLokasiSearch("");
    setLokasiOptions([]);
    setLokasiTersimpan(false);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(LOKASI_DRAFT_KEY);
      } catch (err) {
        console.warn("Gagal menghapus draf lokasi:", err);
      }
    }
  };

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setNotification({
        type: "error",
        title: "Lokasi Tidak Tersedia",
        message: "Geolocation tidak tersedia di perangkat Anda.",
      });
      return;
    }
    setLoadingLokasi(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setLatitude(lat);
        setLongitude(lng);
        setLokasiLabel(
          `Lokasi GPS (${lat.toFixed(6)}, ${lng.toFixed(6)})`,
        );
        setLokasiSearch("");
        reverseGeocode(lat, lng);
        setLoadingLokasi(false);
      },
      () => {
        setNotification({
          type: "error",
          title: "Gagal Mendapatkan Lokasi",
          message:
            "Pastikan izin lokasi di browser aktif, lalu coba lagi. Anda juga bisa memilih lokasi lewat kolom pencarian.",
        });
        setLoadingLokasi(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  const cariLokasiNominatim = async (keyword) => {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=id&limit=5&q=${encodeURIComponent(keyword)}`,
      { headers: { Accept: "application/json" } },
    );
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  };

  const cariLokasiGoogle = async (keyword) => {
    const res = await fetch(
      `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(keyword)}&components=country:ID&language=id&key=${GOOGLE_MAPS_API_KEY}`,
    );
    const data = await res.json();
    if (data.status !== "OK" || !Array.isArray(data.results)) return [];
    return data.results.slice(0, 5).map((item) => ({
      place_id: item.place_id,
      display_name: item.formatted_address,
      lat: String(item.geometry.location.lat),
      lon: String(item.geometry.location.lng),
    }));
  };

  const pilihLokasi = (item) => {
    const lat = parseFloat(item.lat);
    const lng = parseFloat(item.lon);
    setLatitude(lat);
    setLongitude(lng);
    setLokasiLabel(item.display_name || item.name || "");
    setLokasiSearch(item.display_name || item.name || "");
    setLokasiOptions([]);
  };

  useEffect(() => {
    const keyword = lokasiSearch.trim();
    if (keyword.length < 3) {
      setLokasiOptions([]);
      return;
    }
    if (lokasiLabel && keyword === lokasiLabel) return;
    const timer = setTimeout(async () => {
      setSearchingLokasi(true);
      let options = [];
      if (GOOGLE_MAPS_API_KEY) {
        try {
          options = await cariLokasiGoogle(keyword);
        } catch (err) {
          console.error("Gagal mencari lokasi Google:", err);
        }
      }
      if (!options.length) {
        try {
          options = await cariLokasiNominatim(keyword);
        } catch (err) {
          console.error("Gagal mencari lokasi:", err);
        }
      }
      setLokasiOptions(options);
      setSearchingLokasi(false);
    }, 600);
    return () => clearTimeout(timer);
  }, [lokasiSearch, lokasiLabel]);

  // ---------- Foto ----------
  const compressImage = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const image = new window.Image();
        image.onload = () => {
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          const maxWidth = 1024;
          const maxHeight = 1024;
          let width = image.width;
          let height = image.height;
          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
          canvas.width = width;
          canvas.height = height;
          ctx.drawImage(image, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.8));
        };
        image.onerror = () => reject(new Error("Gagal membaca gambar"));
        image.src = reader.result;
      };
      reader.onerror = () => reject(new Error("Gagal membaca file"));
      reader.readAsDataURL(file);
    });
  };

  const handleFileChange = async (event) => {
    const file = event.target.files[0];
    if (!file) {
      setSelectedFile(null);
      setPreview(null);
      setBase64String("");
      return;
    }
    const validFormats = ["image/jpeg", "image/png", "image/jpg"];
    if (!validFormats.includes(file.type)) {
      setFotoError(
        "Format file tidak didukung. Harap unggah file JPG, JPEG, atau PNG.",
      );
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFotoError("Ukuran foto maksimal 5 MB.");
      event.target.value = "";
      return;
    }
    setFotoError("");
    setSelectedFile(file);
    setPreview(URL.createObjectURL(file));
    try {
      const compressedBase64 = await compressImage(file);
      setBase64String(compressedBase64);
    } catch (err) {
      console.error(err);
      setFotoError("Gagal memproses foto. Coba pilih foto lain.");
    }
  };

  // ---------- NPA ----------
  const handleNpaChange = async (digits) => {
    setNpaMessage(null);
    setNpaTerdaftar(false);
    npaTerdaftarRef.current = false;

    if (!digits) return;
    if (digits.length < 11) {
      setNpaMessage({
        type: "info",
        text: `NPA PGRI minimal 11 digit angka. Saat ini ${digits.length} digit.`,
      });
      return;
    }
    if (lastCheckedNpaRef.current === digits) return;
    lastCheckedNpaRef.current = digits;

    try {
      const response = await GlobalApi.cekNpaPublik(digits);
      if (response?.terdaftar) {
        setNpaTerdaftar(true);
        npaTerdaftarRef.current = true;
        setNpaMessage({
          type: "terdaftar",
          text: "NPA sudah terdaftar. Silakan login memakai akun Anda.",
        });
      }
    } catch (error) {
      if (error.response?.status === 404) {
        setNpaMessage({
          type: "ok",
          text: "NPA belum terdaftar. Silakan lanjutkan pendaftaran.",
        });
      } else {
        console.error("Error saat mengecek NPA:", error.message);
      }
    }
  };

  // ---------- Nama Anak ----------
  const handleChangeAnak = (index, event) => {
    const newNamesAnak = [...namaAnak];
    newNamesAnak[index] = event.target.value;
    setNamaAnak(newNamesAnak);
    setValue("namaAnak", newNamesAnak);
  };
  const handleAddInput = () => {
    const newNamesAnak = [...namaAnak, ""];
    setNamaAnak(newNamesAnak);
    setValue("namaAnak", newNamesAnak);
  };
  const handleRemoveInput = (index) => {
    const newNamesAnak = namaAnak.filter((_, i) => i !== index);
    setNamaAnak(newNamesAnak);
    setValue("namaAnak", newNamesAnak);
  };

  // ---------- Validasi ----------
  const collectStep2Missing = () => {
    const v = getValues();
    const missing = [];
    const add = (key, label) => missing.push({ key, label });

    if (!selectedFile) add("foto", "Foto (wajib menggunakan batik PGRI)");

    const email = String(v.email || "").trim();
    if (!email) add("email", "Email");
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      add("email", "Email (format tidak valid)");

    const password = String(v.password || "");
    if (!password) add("password", "Password Login");
    else if (password.length < 6)
      add("password", "Password Login (minimal 6 karakter)");

    const npa = String(v.npaPgri || "").trim();
    if (!npa) add("npaPgri", "NPA PGRI");
    else if (!/^\d+$/.test(npa))
      add("npaPgri", "NPA PGRI (hanya angka)");
    else if (npa.length < 11)
      add("npaPgri", "NPA PGRI (minimal 11 digit angka)");
    else if (npaTerdaftarRef.current)
      add("npaPgri", "NPA PGRI (sudah terdaftar)");

    const nik = String(v.nik || "").trim();
    if (!nik) add("nik", "NIK");
    else if (!/^\d{16}$/.test(nik)) add("nik", "NIK (harus 16 digit angka)");

    if (!String(v.namaLengkap || "").trim())
      add("namaLengkap", "Nama Lengkap");
    if (!String(v.tempatLahir || "").trim())
      add("tempatLahir", "Tempat Lahir");
    if (!v.tanggalLahir) add("tanggalLahir", "Tanggal Lahir");
    if (!v.jenisKelamin) add("jenisKelamin", "Jenis Kelamin");
    if (!v.agama) add("agama", "Agama");
    if (!v.golonganDarah) add("golonganDarah", "Golongan Darah");

    const kodePos = String(v.kodePos || "").trim();
    if (!kodePos) add("kodePos", "Kode Pos");
    else if (!/^\d{5}$/.test(kodePos))
      add("kodePos", "Kode Pos (harus 5 digit angka)");

    const nomorHp = String(v.nomorHp || "").trim();
    if (!nomorHp) add("nomorHp", "Nomor Handphone");
    else if (!isNomorWhatsappValid(nomorHp))
      add("nomorHp", "Nomor Handphone (format tidak valid)");

    if (!String(v.alamat || "").trim()) add("alamat", "Alamat");

    if (!hasLocation)
      add("lokasi", "Lokasi (klik Get Location atau pilih lokasi di peta)");

    return missing;
  };

  const showMissing = (items, intro = "Lengkapi isian berikut sebelum melanjutkan:") => {
    const unique = items.filter(
      (item, index, arr) =>
        arr.findIndex((x) => x.key === item.key) === index,
    );
    setNotification({
      type: "error",
      title: "Data Belum Lengkap",
      message: intro,
      details: unique.map((item) => item.label),
    });
    const first = unique[0];
    if (first) {
      const elementId =
        STEP2_FIELD_IDS[first.key] || first.key || STEP3_LABELS[first.key];
      setTimeout(() => {
        const el = document.getElementById(elementId);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          if (typeof el.focus === "function") {
            try {
              el.focus({ preventScroll: true });
            } catch (e) {}
          }
        }
      }, 150);
    }
  };

  const goToStep = async (target) => {
    if (target === 1) {
      router.push("/create-account/syarat-ketentuan");
      return;
    }
    if (target === step) return;
    if (target === 2) {
      setStep(2);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (target === 3) {
      await trigger([
        "email",
        "password",
        "npaPgri",
        "nik",
        "namaLengkap",
        "tempatLahir",
        "tanggalLahir",
        "jenisKelamin",
        "agama",
        "golonganDarah",
        "kodePos",
        "nomorHp",
        "alamat",
      ]);
      const missing = collectStep2Missing();
      if (missing.length) {
        showMissing(missing);
        return;
      }
      setNotification(null);
      setStep(3);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleNextFromStep2 = async () => {
    await trigger([
      "email",
      "password",
      "npaPgri",
      "nik",
      "namaLengkap",
      "tempatLahir",
      "tanggalLahir",
      "jenisKelamin",
      "agama",
      "golonganDarah",
      "kodePos",
      "nomorHp",
      "alamat",
    ]);
    const missing = collectStep2Missing();
    if (missing.length) {
      showMissing(missing);
      return;
    }
    setNotification(null);
    setStep(3);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onInvalidStep3 = (formErrors) => {
    const step3Items = Object.keys(formErrors)
      .filter((key) => STEP3_LABELS[key])
      .map((key) => ({ key, label: STEP3_LABELS[key] }));
    const step2Items = collectStep2Missing();
    if (step2Items.length) {
      setStep(2);
      showMissing(step2Items);
      return;
    }
    showMissing(step3Items, "Lengkapi data pekerjaan berikut sebelum mengirim:");
  };

  const createHistory = async (data) => {
    const now = new Date();
    const wibParts = (options) =>
      new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        ...options,
      }).format(now);
    const hari = wibParts({ weekday: "long" });
    const tanggal = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    const jam = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(now);
    const bulan = wibParts({ month: "long" });
    const tahun = parseInt(wibParts({ year: "numeric" }), 10);
    const historyData = {
      hari,
      tanggal,
      jam,
      npa: data.npa,
      nama: data.nama,
      cabang: data.cabang,
      uraian: "Menunggu Verifikasi",
      masuk: "",
      keluar: "",
      bulan,
      tahun,
      cabang_ke_2: "",
      user: "",
      keterangan: "Pendaftaran anggota baru, menunggu verifikasi admin.",
    };
    await GlobalApi.createHistoryData(historyData);
  };

  const submitRegistration = async (values) => {
    if (submitLockRef.current) return;
    const missingStep2 = collectStep2Missing();
    if (missingStep2.length) {
      setStep(2);
      showMissing(missingStep2);
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    setNotification(null);

    const all = { ...getValues(), ...values };
    const cleanBase64 = base64String.split(",")[1] || base64String;

    const finalData = {
      email: String(all.email || "").trim(),
      password: all.password || "",
      npaPgri: String(all.npaPgri || "").trim(),
      nip: all.nip || "",
      nik: String(all.nik || "").trim(),
      namaLengkap: all.namaLengkap || "",
      tempatLahir: all.tempatLahir || "",
      nomorRekening: all.nomorRekening || "",
      tanggalLahir: toDateOnly(all.tanggalLahir),
      namaAnak: namaAnak.filter((item) => String(item || "").trim() !== ""),
      latitude: Number(latitude),
      longitude: Number(longitude),
      lokasi:
        lokasiLabel ||
        `Koordinat: ${Number(latitude).toFixed(6)}, ${Number(longitude).toFixed(6)}`,
      foto: cleanBase64,
      agama: all.agama || "",
      alamat: all.alamat || "",
      cabang: all.cabang || "",
      golonganDarah: all.golonganDarah || "",
      golonganJabatan: all.golonganJabatan || "",
      isVerified: false,
      jabatan: all.jabatan || "",
      jenisKelamin: all.jenisKelamin || "",
      kodePos: String(all.kodePos || ""),
      pangkatGolongan: all.pangkatGolongan || "",
      pendidikanTerakhir: all.pendidikanTerakhir || "",
      pesertaKtaDigital: all.pesertaKtaDigital || "",
      pesertaSanduka: all.pesertaSanduka || "",
      statusPegawai: all.statusPegawai || "",
      statusSekolah: all.statusSekolah || "",
      tingkatSekolah: all.tingkatSekolah || "",
      unitKerja: all.unitKerja || "",
      nomorHp: String(all.nomorHp || ""),
      namaSuamiIstri: all.namaSuamiIstri || "",
      sertifikatPendidik: all.sertifikatPendidik || "",
      mengajar: all.mengajar || "",
      tahunDiangkat: toDateOnly(all.tahunDiangkat),
      mulaiJadiAnggotaPgri: today,
    };

    try {
      await GlobalApi.registerUser(finalData);
    } catch (registerError) {
      const rawData = registerError?.response?.data;
      const backendMessage =
        (typeof rawData === "string" ? rawData : rawData?.message || "") || "";
      const cleanMessage = backendMessage
        .replace(/^Terjadi kesalahan saat registrasi:\s*/i, "")
        .trim();
      setNotification({
        type: "error",
        title: "Pendaftaran Gagal",
        message:
          cleanMessage ||
          "Pendaftaran gagal. Periksa kembali data Anda lalu coba lagi.",
      });
      submitLockRef.current = false;
      setIsSubmitting(false);
      return;
    }

    try {
      await createHistory({
        npa: finalData.npaPgri,
        nama: finalData.namaLengkap,
        cabang: finalData.cabang,
      });
    } catch (historyError) {
      console.warn("Gagal menyimpan riwayat pendaftaran:", historyError);
    }

    try {
      localStorage.setItem("sanduka_pending_npa", finalData.npaPgri);
      localStorage.setItem("sanduka_pending_nama", finalData.namaLengkap);
      localStorage.setItem("sanduka_pending_email", finalData.email);
      localStorage.removeItem(LOKASI_DRAFT_KEY);
    } catch (e) {}

    setNotification({
      type: "success",
      title: "Pendaftaran Berhasil Dikirim",
      message: (
        <>
          <p className="font-semibold text-amber-700">
            Status: Menunggu Verifikasi Admin
          </p>
          <p className="mt-1">
            Akun Anda akan aktif setelah admin memverifikasi pendaftaran.
            Notifikasi dikirim ke email{" "}
            <span className="font-semibold break-all">{finalData.email}</span>.
          </p>
        </>
      ),
    });

    setTimeout(() => {
      router.push(
        `/tunggu-admin?npa=${encodeURIComponent(finalData.npaPgri)}`,
      );
    }, 2200);
  };

  const npaField = register("npaPgri", {
    validate: (value) => {
      const v = String(value || "").trim();
      if (!v) return "NPA PGRI wajib diisi";
      if (!/^\d+$/.test(v)) return "NPA PGRI hanya boleh berisi angka";
      if (v.length < 11) return "NPA PGRI minimal 11 digit angka";
      if (npaTerdaftarRef.current) return "NPA PGRI sudah terdaftar";
      return true;
    },
  });

  const namaField = register("namaLengkap", {
    required: "Nama Lengkap wajib diisi",
    validate: (value) =>
      String(value || "").trim() ? true : "Nama Lengkap wajib diisi",
  });

  const nikField = register("nik", {
    required: "NIK wajib diisi",
    pattern: {
      value: /^\d{16}$/,
      message: "NIK harus 16 digit angka",
    },
  });

  const hpField = register("nomorHp", {
    required: "Nomor Handphone wajib diisi",
    validate: (value) =>
      isNomorWhatsappValid(value) ||
      "Nomor Handphone tidak valid (contoh: 08123456789)",
  });

  const kodePosField = register("kodePos", {
    required: "Kode Pos wajib diisi",
    pattern: {
      value: /^\d{5}$/,
      message: "Kode Pos harus 5 digit angka",
    },
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-teal-50 to-emerald-50 px-3 py-6 sm:px-6 sm:py-10">
      {notification && (
        <NotificationPopup
          type={notification.type}
          title={notification.title}
          message={notification.message}
          details={notification.details}
          onClose={() => setNotification(null)}
        />
      )}

      <div className="mx-auto w-full max-w-5xl">
        {/* Header */}
        <div className="mb-5 flex flex-col items-center gap-3 text-center">
          <div className="flex items-center gap-3">
            <img
              src="/sanduka.png"
              alt="Sanduka PGRI"
              className="h-14 w-auto object-contain sm:h-16"
            />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Pendaftaran Anggota Baru
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              Lengkapi data diri dan data pekerjaan. Kolom bertanda{" "}
              <span className="font-semibold text-rose-500">*</span> wajib
              diisi.
            </p>
          </div>
        </div>

        {/* Stepper */}
        <div className="mb-5 rounded-2xl border border-white/70 bg-white/80 p-3 shadow-sm backdrop-blur sm:p-4">
          <div className="hidden items-center sm:flex">
            {STEPS.map((s, idx) => {
              const isActive = s.id === step;
              const isDone = step > s.id;
              const clickable = s.id === 1 || s.id === 2 || s.id === 3;
              return (
                <div key={s.id} className="flex flex-1 items-center">
                  <button
                    type="button"
                    onClick={() => clickable && goToStep(s.id)}
                    disabled={!clickable}
                    className={`group flex min-w-0 flex-col items-center gap-1.5 ${
                      clickable ? "cursor-pointer" : "cursor-default"
                    }`}
                  >
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition ${
                        isDone
                          ? "bg-emerald-500 text-white"
                          : isActive
                            ? "bg-teal-600 text-white ring-4 ring-teal-100"
                            : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {isDone ? <FaCheck className="h-3 w-3" /> : s.id}
                    </div>
                    <span
                      className={`max-w-[120px] text-center text-[11px] font-semibold leading-tight ${
                        isDone
                          ? "text-emerald-600"
                          : isActive
                            ? "text-teal-700"
                            : "text-slate-500"
                      }`}
                    >
                      {s.title}
                    </span>
                  </button>
                  {idx < STEPS.length - 1 && (
                    <div
                      className={`mx-1 -mt-4 h-0.5 flex-1 rounded sm:mx-2 ${
                        step > s.id ? "bg-emerald-400" : "bg-slate-200"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="sm:hidden">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
              <span>
                Langkah {step} dari {STEPS.length}
              </span>
              <span className="text-teal-700">
                {STEPS.find((s) => s.id === step)?.title}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-teal-500 transition-all"
                style={{ width: `${(step / STEPS.length) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* STEP 2 - DATA PRIBADI */}
        {step === 2 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleNextFromStep2();
            }}
            className="overflow-hidden rounded-3xl border border-white/70 bg-white shadow-xl shadow-teal-900/5"
          >
            <div className="border-b border-slate-100 px-4 py-4 sm:px-6 sm:py-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                  <FaClipboardCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                    Data Pribadi
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                    Pastikan data sesuai KTP dan foto memakai batik PGRI.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-6 px-4 py-5 sm:px-6 sm:py-6">
              {/* Foto */}
              <div id="fotoSection" className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
                <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                  <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl border-2 border-dashed border-teal-300 bg-white shadow-sm">
                    {preview ? (
                      <img
                        src={preview}
                        alt="Preview foto"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center text-teal-500">
                        <FaCamera className="h-7 w-7" />
                        <span className="mt-1 text-[10px] font-semibold">
                          Foto 3x4
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 text-center sm:text-left">
                    <p className="text-sm font-semibold text-slate-800">
                      Foto Profil <span className="text-rose-500">*</span>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Format JPG/JPEG/PNG, maksimal 5 MB.{" "}
                      <span className="font-semibold text-rose-600">
                        Wajib menggunakan batik PGRI.
                      </span>
                    </p>
                    <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                      <label
                        htmlFor="foto"
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-teal-500 bg-white px-4 py-2 text-xs font-semibold text-teal-700 transition hover:bg-teal-50"
                      >
                        <FaUpload className="h-3 w-3" /> Pilih File
                      </label>
                      <label
                        htmlFor="fotoKamera"
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-700"
                      >
                        <FaCamera className="h-3 w-3" /> Ambil Foto Kamera
                      </label>
                    </div>
                    <input
                      type="file"
                      id="foto"
                      accept=".jpg,.jpeg,.png"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <input
                      type="file"
                      id="fotoKamera"
                      accept="image/*"
                      capture="user"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    {(fotoError || errors.foto) && (
                      <p className="mt-2 text-xs font-medium text-rose-600">
                        {fotoError || "Foto wajib diunggah"}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Akun */}
              <div>
                <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">
                  Akun Login
                </h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel required badge="*Harap Diingat">
                      Email
                    </FieldLabel>
                    <Input
                      type="email"
                      id="email"
                      placeholder="nama@email.com"
                      autoComplete="off"
                      {...register("email", {
                        required: "Email wajib diisi",
                        pattern: {
                          value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                          message: "Format email tidak valid",
                        },
                      })}
                      className={errors.email ? inputErr : inputOk}
                    />
                    <FieldError error={errors.email} />
                  </div>

                  <div>
                    <FieldLabel required badge="*Harap Diingat">
                      Password Login
                    </FieldLabel>
                    <div className="relative">
                      <Input
                        type={showPassword ? "text" : "password"}
                        id="password"
                        placeholder="Minimal 6 karakter"
                        autoComplete="new-password"
                        {...register("password", {
                          required: "Password wajib diisi",
                          minLength: {
                            value: 6,
                            message: "Password minimal 6 karakter",
                          },
                        })}
                        className={`${errors.password ? inputErr : inputOk} pr-11`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        aria-label="Tampilkan password"
                      >
                        {showPassword ? (
                          <AiOutlineEyeInvisible className="h-5 w-5" />
                        ) : (
                          <AiOutlineEye className="h-5 w-5" />
                        )}
                      </button>
                    </div>
                    <FieldError error={errors.password} />
                  </div>
                </div>
              </div>

              {/* Identitas */}
              <div>
                <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">
                  Identitas Diri
                </h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel required badge="Minimal 11 digit">
                      NPA PGRI
                    </FieldLabel>
                    <Input
                      {...npaField}
                      type="text"
                      inputMode="numeric"
                      id="npaPgri"
                      placeholder="Contoh: 33201318539"
                      maxLength={20}
                      onChange={(e) => {
                        const digits = onlyDigits(e.target.value);
                        e.target.value = digits;
                        lastCheckedNpaRef.current = "";
                        npaField.onChange(e);
                        handleNpaChange(digits);
                      }}
                      className={errors.npaPgri ? inputErr : inputOk}
                    />
                    {npaMessage && (
                      <p
                        className={`mt-1.5 text-xs font-medium ${
                          npaMessage.type === "terdaftar"
                            ? "text-emerald-700"
                            : npaMessage.type === "ok"
                              ? "text-emerald-600"
                              : "text-amber-600"
                        }`}
                      >
                        {npaMessage.text}
                        {npaMessage.type === "terdaftar" && (
                          <>
                            {" "}
                            <Link
                              href="/sign-in"
                              className="font-semibold text-teal-700 underline"
                            >
                              Login
                            </Link>
                          </>
                        )}
                      </p>
                    )}
                    <FieldError error={errors.npaPgri} />
                  </div>

                  <div>
                    <FieldLabel required badge="16 digit">
                      NIK
                    </FieldLabel>
                    <Input
                      {...nikField}
                      type="text"
                      inputMode="numeric"
                      id="nik"
                      placeholder="16 digit NIK"
                      maxLength={16}
                      onChange={(e) => {
                        e.target.value = onlyDigits(e.target.value).slice(0, 16);
                        nikField.onChange(e);
                      }}
                      className={errors.nik ? inputErr : inputOk}
                    />
                    <FieldError error={errors.nik} />
                  </div>

                  <div>
                    <FieldLabel required badge="Sesuai KTP">
                      Nama Lengkap
                    </FieldLabel>
                    <Input
                      {...namaField}
                      type="text"
                      id="namaLengkap"
                      placeholder="Nama sesuai KTP"
                      onChange={(e) => {
                        const value = e.target.value;
                        const parts = value.split(/([.,])/);
                        parts[0] = parts[0].toUpperCase();
                        e.target.value = parts.join("");
                        namaField.onChange(e);
                      }}
                      className={errors.namaLengkap ? inputErr : inputOk}
                    />
                    <FieldError error={errors.namaLengkap} />
                  </div>

                  <div>
                    <FieldLabel optional>NIP</FieldLabel>
                    <Input
                      type="text"
                      inputMode="numeric"
                      id="nip"
                      placeholder="Nomor Induk Pendidik (opsional)"
                      maxLength={30}
                      {...register("nip")}
                      className={inputOk}
                    />
                    <p className="mt-1 text-[11px] text-slate-400">
                      Boleh dikosongkan bila belum memiliki NIP.
                    </p>
                  </div>

                  <div>
                    <FieldLabel required>Tempat Lahir</FieldLabel>
                    <Input
                      type="text"
                      id="tempatLahir"
                      placeholder="Tempat kelahiran"
                      {...register("tempatLahir", {
                        required: "Tempat Lahir wajib diisi",
                      })}
                      className={errors.tempatLahir ? inputErr : inputOk}
                    />
                    <FieldError error={errors.tempatLahir} />
                  </div>

                  <div>
                    <FieldLabel required>Tanggal Lahir</FieldLabel>
                    <Input
                      type="date"
                      id="tanggalLahir"
                      max={today}
                      {...register("tanggalLahir", {
                        required: "Tanggal Lahir wajib diisi",
                      })}
                      className={errors.tanggalLahir ? inputErr : inputOk}
                    />
                    <FieldError error={errors.tanggalLahir} />
                  </div>

                  <div id="jenisKelaminField">
                    <FieldLabel required>Jenis Kelamin</FieldLabel>
                    <Controller
                      name="jenisKelamin"
                      control={control}
                      rules={{ required: "Jenis Kelamin wajib dipilih" }}
                      render={({ field }) => (
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger
                            className={errors.jenisKelamin ? inputErr : inputOk}
                          >
                            <SelectValue placeholder="Pilih Jenis Kelamin" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value="LAKI_LAKI">
                                Laki - Laki
                              </SelectItem>
                              <SelectItem value="PEREMPUAN">
                                Perempuan
                              </SelectItem>
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      )}
                    />
                    <FieldError error={errors.jenisKelamin} />
                  </div>

                  <div id="agamaField">
                    <FieldLabel required>Agama</FieldLabel>
                    <Controller
                      name="agama"
                      control={control}
                      rules={{ required: "Agama wajib dipilih" }}
                      render={({ field }) => (
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger
                            className={errors.agama ? inputErr : inputOk}
                          >
                            <SelectValue placeholder="Pilih Agama" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value="ISLAM">Islam</SelectItem>
                              <SelectItem value="KRISTEN">Kristen</SelectItem>
                              <SelectItem value="KATOLIK">Katolik</SelectItem>
                              <SelectItem value="HINDU">Hindu</SelectItem>
                              <SelectItem value="BUDHA">Budha</SelectItem>
                              <SelectItem value="KONGHUCU">Konghucu</SelectItem>
                              <SelectItem value="LAINNYA">Lainnya</SelectItem>
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      )}
                    />
                    <FieldError error={errors.agama} />
                  </div>

                  <div id="golonganDarahField">
                    <FieldLabel required>Golongan Darah</FieldLabel>
                    <Controller
                      name="golonganDarah"
                      control={control}
                      rules={{ required: "Golongan Darah wajib dipilih" }}
                      render={({ field }) => (
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger
                            className={
                              errors.golonganDarah ? inputErr : inputOk
                            }
                          >
                            <SelectValue placeholder="Pilih Golongan Darah" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value="A">A</SelectItem>
                              <SelectItem value="B">B</SelectItem>
                              <SelectItem value="AB">AB</SelectItem>
                              <SelectItem value="O">O</SelectItem>
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      )}
                    />
                    <FieldError error={errors.golonganDarah} />
                  </div>

                  <div>
                    <FieldLabel required>Nomor Handphone</FieldLabel>
                    <Input
                      {...hpField}
                      type="text"
                      inputMode="tel"
                      id="nomorHp"
                      placeholder="Contoh: 08123456789"
                      maxLength={16}
                      onChange={(e) => {
                        e.target.value = onlyDigits(e.target.value).slice(0, 16);
                        hpField.onChange(e);
                      }}
                      className={errors.nomorHp ? inputErr : inputOk}
                    />
                    {isWhatsappAktif ? (
                      <a
                        href={`https://wa.me/${formatNomorWhatsapp(nomorHpInput)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex w-fit items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200"
                      >
                        <FaWhatsapp className="h-3 w-3" /> WhatsApp Aktif
                      </a>
                    ) : null}
                    <FieldError error={errors.nomorHp} />
                  </div>

                  <div>
                    <FieldLabel required>Kode Pos</FieldLabel>
                    <Input
                      {...kodePosField}
                      type="text"
                      inputMode="numeric"
                      id="kodePos"
                      placeholder="5 digit kode pos"
                      maxLength={5}
                      onChange={(e) => {
                        e.target.value = onlyDigits(e.target.value).slice(0, 5);
                        kodePosField.onChange(e);
                      }}
                      className={errors.kodePos ? inputErr : inputOk}
                    />
                    <FieldError error={errors.kodePos} />
                  </div>

                  <div>
                    <FieldLabel optional>Nomor Rekening</FieldLabel>
                    <Input
                      type="text"
                      inputMode="numeric"
                      id="nomorRekening"
                      placeholder="BPD Jateng bersumber gaji"
                      {...register("nomorRekening")}
                      className={inputOk}
                    />
                  </div>

                  <div>
                    <FieldLabel optional>Nama Suami/Istri</FieldLabel>
                    <Input
                      type="text"
                      id="namaSuamiIstri"
                      placeholder="Nama suami/istri"
                      {...register("namaSuamiIstri")}
                      className={inputOk}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <FieldLabel required badge="Sesuai KTP">
                      Alamat
                    </FieldLabel>
                    <Textarea
                      id="alamat"
                      placeholder="JL. RT. RW. Desa, Kecamatan, Kabupaten"
                      {...register("alamat", {
                        required: "Alamat wajib diisi",
                        validate: (value) =>
                          String(value || "").trim()
                            ? true
                            : "Alamat wajib diisi",
                      })}
                      className={`min-h-[88px] rounded-xl border bg-white px-3.5 py-2.5 text-sm shadow-sm outline-none transition focus:ring-2 focus:ring-teal-500/70 ${
                        errors.alamat
                          ? "border-rose-400 focus:border-rose-500"
                          : "border-slate-300 focus:border-teal-500"
                      }`}
                    />
                    <FieldError error={errors.alamat} />
                  </div>

                  {/* Nama Anak */}
                  <div className="sm:col-span-2">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <FieldLabel optional>Nama Anak</FieldLabel>
                      <Button
                        type="button"
                        onClick={handleAddInput}
                        className="h-8 rounded-lg bg-teal-50 px-3 text-xs font-semibold text-teal-700 hover:bg-teal-100"
                      >
                        + Tambah Anak
                      </Button>
                    </div>
                    {namaAnak.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Kosongkan bila tidak ada.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {namaAnak.map((name, index) => (
                          <div key={index} className="flex items-center gap-2">
                            <Input
                              className={inputOk}
                              type="text"
                              placeholder={`Nama Anak ${index + 1}`}
                              value={name}
                              onChange={(e) => handleChangeAnak(index, e)}
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveInput(index)}
                              className="inline-flex h-11 items-center justify-center rounded-xl bg-rose-50 px-3 text-xs font-semibold text-rose-600 transition hover:bg-rose-100"
                            >
                              Hapus
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Lokasi */}
              <div
                id="lokasiSection"
                className={`rounded-2xl border p-4 sm:p-5 ${
                  hasLocation
                    ? "border-emerald-200 bg-emerald-50/40"
                    : "border-amber-200 bg-amber-50/40"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      hasLocation
                        ? "bg-emerald-100 text-emerald-600"
                        : "bg-amber-100 text-amber-600"
                    }`}
                  >
                    <FaMapMarkerAlt className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-slate-900">
                      Lokasi Rumah <span className="text-rose-500">*</span>
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Wajib diisi. Klik Get Location atau cari lokasi, lalu
                      geser pin peta bila perlu.
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
                  <div className="space-y-3 lg:col-span-2">
                    <button
                      type="button"
                      onClick={handleGetLocation}
                      disabled={loadingLokasi}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-wait disabled:opacity-70"
                    >
                      {loadingLokasi ? (
                        <>
                          <FaSpinner className="h-4 w-4 animate-spin" />
                          Mendapatkan Lokasi...
                        </>
                      ) : (
                        <>
                          <FaLocationArrow className="h-4 w-4" />
                          Get Location
                        </>
                      )}
                    </button>

                    <div className="relative">
                      <FaSearch className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <Input
                        type="text"
                        id="cariLokasi"
                        placeholder="Cari jalan, desa, kecamatan..."
                        value={lokasiSearch}
                        onChange={(e) => {
                          setLokasiSearch(e.target.value);
                          if (lokasiLabel) setLokasiLabel("");
                        }}
                        className={`${inputOk} pl-9`}
                      />
                      {searchingLokasi && (
                        <p className="mt-1.5 text-xs text-slate-500">
                          Mencari lokasi...
                        </p>
                      )}
                      {lokasiOptions.length > 0 && (
                        <div className="absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
                          {lokasiOptions.map((item, idx) => (
                            <button
                              type="button"
                              key={`${item.place_id}-${idx}`}
                              onClick={() => pilihLokasi(item)}
                              className="block w-full border-b border-slate-100 px-3 py-2 text-left text-xs text-slate-700 transition last:border-b-0 hover:bg-teal-50"
                            >
                              {item.display_name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {hasLocation ? (
                      <div className="rounded-xl border border-emerald-200 bg-white p-3">
                        <div className="flex items-start justify-between gap-2">
                          <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                            <FaCheckCircle className="h-3.5 w-3.5" />
                            Lokasi siap digunakan
                          </p>
                          <button
                            type="button"
                            onClick={clearLokasi}
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-slate-500 underline transition hover:text-rose-600"
                          >
                            <FaTimesCircle className="h-3 w-3" />
                            Hapus lokasi
                          </button>
                        </div>
                        <p className="mt-1 break-words text-xs text-slate-600">
                          {lokasiLabel || "Lokasi dipilih pada peta"}
                        </p>
                        <p className="mt-1 text-[11px] font-medium text-slate-500">
                          {Number(latitude).toFixed(6)},{" "}
                          {Number(longitude).toFixed(6)}
                        </p>
                        {lokasiTersimpan && (
                          <p className="mt-1.5 text-[11px] text-emerald-700">
                            Lokasi tersimpan sementara di perangkat ini dan
                            otomatis muncul lagi saat halaman dibuka kembali.
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                        Lokasi belum diisi. Klik Get Location atau pilih lokasi
                        dari hasil pencarian.
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-3">
                    {hasLocation ? (
                      <MapComponent
                        latitude={Number(latitude)}
                        longitude={Number(longitude)}
                        locationLabel={lokasiLabel}
                        onPositionChange={(lat, lng) => {
                          setLatitude(lat);
                          setLongitude(lng);
                          setLokasiLabel(
                            `Koordinat: ${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}`,
                          );
                          reverseGeocode(lat, lng);
                        }}
                      />
                    ) : (
                      <div className="flex h-[220px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-white text-center text-slate-400 sm:h-[280px]">
                        <FaMapMarkerAlt className="h-8 w-8" />
                        <p className="mt-2 max-w-[220px] text-xs">
                          Peta akan muncul setelah lokasi ditemukan.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <Button
                type="button"
                onClick={() => goToStep(1)}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-100"
              >
                <FaArrowLeft className="h-3.5 w-3.5" />
                Kembali
              </Button>
              <Button
                type="submit"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
              >
                Lanjut ke Data Pekerjaan
                <FaArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </form>
        )}

        {/* STEP 3 - DATA PEKERJAAN */}
        {step === 3 && (
          <form
            onSubmit={handleSubmit(submitRegistration, onInvalidStep3)}
            className="overflow-hidden rounded-3xl border border-white/70 bg-white shadow-xl shadow-teal-900/5"
          >
            <div className="border-b border-slate-100 px-4 py-4 sm:px-6 sm:py-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                  <FaClipboardCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                    Data Pekerjaan
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                    Kolom bertanda <span className="font-semibold text-rose-500">*</span>{" "}
                    wajib diisi. Bila ada yang kurang, akan ditampilkan daftar
                    kolom yang belum lengkap.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-5 px-4 py-5 sm:px-6 sm:py-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Cabang */}
                <div id="cabang" ref={dropdownRef}>
                  <FieldLabel required badge="Sesuai Tempat Tugas">
                    Cabang / Kecamatan
                  </FieldLabel>
                  <Controller
                    name="cabang"
                    control={control}
                    rules={{ required: "Cabang/Kecamatan wajib dipilih" }}
                    render={({ field }) => (
                      <div className="relative">
                        <Input
                          type="text"
                          value={selectedCabang || field.value || ""}
                          onClick={() => setShowDropdown((prev) => !prev)}
                          readOnly
                          className={`${errors.cabang ? inputErr : inputOk} cursor-pointer`}
                          placeholder="Pilih Cabang"
                        />
                        {showDropdown && (
                          <div className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                            <Input
                              type="text"
                              placeholder="Cari Cabang..."
                              className={`${inputOk} mb-1 h-9 text-xs`}
                              value={searchTerm}
                              onChange={(e) => setSearchTerm(e.target.value)}
                              autoFocus
                            />
                            {filteredCabang.length > 0 ? (
                              filteredCabang.map((item) => (
                                <button
                                  type="button"
                                  key={item.idKecamatan}
                                  className="block w-full cursor-pointer rounded-lg p-2 text-left text-sm text-slate-700 hover:bg-teal-50"
                                  onClick={() => {
                                    setSelectedCabang(item.kecamatan);
                                    field.onChange(item.kecamatan);
                                    setShowDropdown(false);
                                    setSearchTerm("");
                                    if (selectedUnitKerja) {
                                      setSelectedUnitKerja("");
                                      setValue("unitKerja", "");
                                    }
                                  }}
                                >
                                  {item.kecamatan}
                                </button>
                              ))
                            ) : (
                              <div className="p-2 text-sm text-slate-500">
                                Cabang tidak ditemukan
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  />
                  <FieldError error={errors.cabang} />
                </div>

                {/* Unit Kerja */}
                <div id="unitKerja" ref={dropdownRefUnitKerja}>
                  <FieldLabel required>Unit Kerja</FieldLabel>
                  <Controller
                    name="unitKerja"
                    control={control}
                    rules={{ required: "Unit Kerja wajib dipilih" }}
                    render={({ field }) => (
                      <div className="relative">
                        <Input
                          type="text"
                          value={selectedUnitKerja || field.value || ""}
                          onClick={() => setShowDropdownUnitKerja(true)}
                          readOnly
                          className={`${errors.unitKerja ? inputErr : inputOk} cursor-pointer`}
                          placeholder="Pilih Unit Kerja"
                        />
                        {showDropdownUnitKerja && (
                          <div className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                            <Input
                              type="text"
                              placeholder="Cari Unit Kerja..."
                              className={`${inputOk} mb-1 h-9 text-xs`}
                              value={searchTermUnitKerja}
                              onChange={(e) =>
                                setSearchTermUnitKerja(e.target.value)
                              }
                              autoFocus
                            />
                            {filteredUnitKerjaByCabang.length > 0 ? (
                              filteredUnitKerjaByCabang.map((item) => (
                                <button
                                  type="button"
                                  key={item.id}
                                  className="block w-full cursor-pointer rounded-lg p-2 text-left text-sm text-slate-700 hover:bg-teal-50"
                                  onClick={() => {
                                    setSelectedUnitKerja(item.unitKerja);
                                    setShowDropdownUnitKerja(false);
                                    field.onChange(item.unitKerja);
                                    setSearchTermUnitKerja("");
                                  }}
                                >
                                  {item.unitKerja}
                                </button>
                              ))
                            ) : (
                              <div className="p-2 text-sm text-slate-500">
                                {selectedCabang
                                  ? "Unit kerja tidak ditemukan untuk cabang ini"
                                  : "Pilih cabang terlebih dahulu"}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  />
                  <FieldError error={errors.unitKerja} />
                </div>

                <div id="jabatan">
                  <FieldLabel required>Jabatan</FieldLabel>
                  <Controller
                    name="jabatan"
                    control={control}
                    rules={{ required: "Jabatan wajib dipilih" }}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          className={errors.jabatan ? inputErr : inputOk}
                        >
                          <SelectValue placeholder="Pilih Jabatan" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {jabatan.map((item) => (
                              <SelectItem key={item.id} value={item.jabatan}>
                                {item.jabatan}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FieldError error={errors.jabatan} />
                </div>

                <div id="tingkatSekolah">
                  <FieldLabel required>Tingkat Sekolah</FieldLabel>
                  <Controller
                    name="tingkatSekolah"
                    control={control}
                    rules={{ required: "Tingkat Sekolah wajib dipilih" }}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          className={errors.tingkatSekolah ? inputErr : inputOk}
                        >
                          <SelectValue placeholder="Pilih Jenjang Sekolah" />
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
                    )}
                  />
                  <FieldError error={errors.tingkatSekolah} />
                </div>

                <div id="statusSekolah">
                  <FieldLabel required>Status Sekolah</FieldLabel>
                  <Controller
                    name="statusSekolah"
                    control={control}
                    rules={{ required: "Status Sekolah wajib dipilih" }}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          className={errors.statusSekolah ? inputErr : inputOk}
                        >
                          <SelectValue placeholder="Pilih Status Sekolah" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectItem value="SWASTA">Swasta</SelectItem>
                            <SelectItem value="NEGERI">Negeri</SelectItem>
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FieldError error={errors.statusSekolah} />
                </div>

                <div id="statusPegawai">
                  <FieldLabel required>Status Pegawai</FieldLabel>
                  <Controller
                    name="statusPegawai"
                    control={control}
                    rules={{ required: "Status Pegawai wajib dipilih" }}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          className={errors.statusPegawai ? inputErr : inputOk}
                        >
                          <SelectValue placeholder="Pilih Status Pegawai" />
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
                    )}
                  />
                  <FieldError error={errors.statusPegawai} />
                </div>

                <div id="tahunDiangkat">
                  <FieldLabel required>
                    Tahun Diangkat PNS/P3K/GTT/GTY
                  </FieldLabel>
                  <Input
                    type="date"
                    id="tahunDiangkat"
                    {...register("tahunDiangkat", {
                      required: "Tahun Diangkat wajib diisi",
                    })}
                    className={errors.tahunDiangkat ? inputErr : inputOk}
                  />
                  <FieldError error={errors.tahunDiangkat} />
                </div>

                <div id="pangkatGolongan">
                  <FieldLabel required>Pangkat Golongan</FieldLabel>
                  <Controller
                    name="pangkatGolongan"
                    control={control}
                    rules={{ required: "Pangkat Golongan wajib dipilih" }}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          className={
                            errors.pangkatGolongan ? inputErr : inputOk
                          }
                        >
                          <SelectValue placeholder="Pilih Golongan" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {golonganJabatan.map((item) => (
                              <SelectItem key={item.id} value={item.golongan}>
                                {item.golongan}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FieldError error={errors.pangkatGolongan} />
                </div>

                <div id="pendidikanTerakhir">
                  <FieldLabel required>Pendidikan Terakhir</FieldLabel>
                  <Controller
                    name="pendidikanTerakhir"
                    control={control}
                    rules={{ required: "Pendidikan Terakhir wajib dipilih" }}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          className={
                            errors.pendidikanTerakhir ? inputErr : inputOk
                          }
                        >
                          <SelectValue placeholder="Pilih Pendidikan" />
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
                    )}
                  />
                  <FieldError error={errors.pendidikanTerakhir} />
                </div>

                <div id="sertifikatPendidik">
                  <FieldLabel required>Sertifikat Pendidik</FieldLabel>
                  <Controller
                    name="sertifikatPendidik"
                    control={control}
                    rules={{ required: "Sertifikat Pendidik wajib dipilih" }}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          className={
                            errors.sertifikatPendidik ? inputErr : inputOk
                          }
                        >
                          <SelectValue placeholder="Pilih Sertifikat" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectItem value="YA">Sudah</SelectItem>
                            <SelectItem value="TIDAK">Belum</SelectItem>
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FieldError error={errors.sertifikatPendidik} />
                </div>

                <div id="golonganJabatan" className="sm:col-span-2">
                  <FieldLabel required>Golongan Jabatan</FieldLabel>
                  <Controller
                    name="golonganJabatan"
                    control={control}
                    rules={{ required: "Golongan Jabatan wajib dipilih" }}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          className={
                            errors.golonganJabatan ? inputErr : inputOk
                          }
                        >
                          <SelectValue placeholder="Pilih Golongan Jabatan" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectItem value="PENDIDIK">Pendidik</SelectItem>
                            <SelectItem value="TENAGA KEPENDIDIKAN">
                              Tenaga Kependidikan
                            </SelectItem>
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    *Pendidik usia pensiun 60 tahun • *Tenaga Kependidikan usia
                    pensiun 58 tahun
                  </p>
                  <FieldError error={errors.golonganJabatan} />
                </div>

                <div id="mengajar" className="sm:col-span-2">
                  <FieldLabel required badge="Mata Pelajaran">
                    Mengajar
                  </FieldLabel>
                  <Input
                    type="text"
                    id="mengajar"
                    placeholder="Mata pelajaran yang diajarkan"
                    {...register("mengajar", {
                      required: "Mengajar wajib diisi",
                      validate: (value) =>
                        String(value || "").trim()
                          ? true
                          : "Mengajar wajib diisi",
                    })}
                    className={errors.mengajar ? inputErr : inputOk}
                  />
                  <FieldError error={errors.mengajar} />
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-2xl border border-teal-100 bg-teal-50/70 p-3 text-xs text-teal-800">
                <FaLock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <p>
                  Setelah dikirim, status pendaftaran menjadi{" "}
                  <span className="font-bold">Menunggu Verifikasi Admin</span>.
                  Status berubah menjadi{" "}
                  <span className="font-bold">Selesai</span> setelah admin
                  memverifikasi akun Anda.
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <Button
                type="button"
                onClick={() => {
                  setStep(2);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-100"
              >
                <FaArrowLeft className="h-3.5 w-3.5" />
                Kembali ke Data Pribadi
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <FaSpinner className="h-4 w-4 animate-spin" />
                    Memproses...
                  </>
                ) : (
                  <>
                    <FaCheckCircle className="h-4 w-4" />
                    Kirim Pendaftaran
                  </>
                )}
              </Button>
            </div>
          </form>
        )}

        <p className="mt-5 text-center text-xs text-slate-500">
          Sudah punya akun?{" "}
          <Link
            href="/sign-in"
            className="font-semibold text-teal-700 hover:underline"
          >
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Page;
