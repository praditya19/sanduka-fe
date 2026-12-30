"use client";
import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  FaTimes,
  FaSearch,
  FaFilePdf,
  FaFileImage,
  FaCheck,
  FaPrint,
} from "react-icons/fa";
import GlobalApi from "@/app/_utils/GlobalApi";
import toast from "react-hot-toast";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

const BULAN_NAMES = [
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

const bulanList = BULAN_NAMES.map((namaBulan, i) => ({
  id: String(i + 1).padStart(2, "0"),
  namaBulan,
}));

const startYear = 2020;
const currentYear = new Date().getFullYear();
const years = Array.from(
  { length: Math.max(0, currentYear - startYear) + 1 },
  (_, i) => startYear + i,
);

// Ukuran kertas dalam mm (orientasi dasar portrait).
const PAPER_SIZES = {
  A4: { label: "A4 (210 × 297 mm)", width: 210, height: 297 },
  F4: { label: "F4 / Folio (215 × 330 mm)", width: 215, height: 330 },
  LEGAL: { label: "Legal (216 × 356 mm)", width: 216, height: 356 },
  LETTER: { label: "Letter (216 × 279 mm)", width: 216, height: 279 },
  CUSTOM: { label: "Kustom (atur lebar & tinggi)", width: 0, height: 0 },
};

const MAX_PER_PAGE = 3;

/* ============================ Helper tanggal ============================ */

const parseDateValue = (val) => {
  if (Array.isArray(val) && val.length >= 3) {
    const [y, m, d] = val.map(Number);
    if (y && m && d) return new Date(y, m - 1, d);
  }
  if (typeof val === "string" && val.trim()) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(val.trim());
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  return null;
};

const formatTanggalPanjang = (val) => {
  const d = parseDateValue(val);
  if (!d) return "-";
  return `${d.getDate()} ${BULAN_NAMES[d.getMonth()]} ${d.getFullYear()}`;
};

const formatTanggalPendek = (val) => {
  const d = parseDateValue(val);
  if (!d) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
};

const tanggalHariIniISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const buatNomorKwitansi = () => {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `KW-${ymd}-${rand}`;
};

const hitungUmur = (tanggalLahir, acuan) => {
  const lahir = parseDateValue(tanggalLahir);
  if (!lahir) return null;
  const ref = parseDateValue(acuan) || new Date();
  let umur = ref.getFullYear() - lahir.getFullYear();
  const selisihBulan = ref.getMonth() - lahir.getMonth();
  if (
    selisihBulan < 0 ||
    (selisihBulan === 0 && ref.getDate() < lahir.getDate())
  ) {
    umur -= 1;
  }
  return umur >= 0 && umur <= 150 ? umur : null;
};

/* ============================ Terbilang ============================ */

const ANGKA_DASAR = [
  "",
  "satu",
  "dua",
  "tiga",
  "empat",
  "lima",
  "enam",
  "tujuh",
  "delapan",
  "sembilan",
  "sepuluh",
  "sebelas",
];

const angkaKeKata = (n) => {
  if (n < 12) return ANGKA_DASAR[n] || "";
  if (n < 20) return `${angkaKeKata(n - 10)} belas`;
  if (n < 100)
    return `${angkaKeKata(Math.floor(n / 10))} puluh ${angkaKeKata(n % 10)}`;
  if (n < 200) return `seratus ${angkaKeKata(n - 100)}`;
  if (n < 1000)
    return `${angkaKeKata(Math.floor(n / 100))} ratus ${angkaKeKata(n % 100)}`;
  if (n < 2000) return `seribu ${angkaKeKata(n - 1000)}`;
  if (n < 1000000)
    return `${angkaKeKata(Math.floor(n / 1000))} ribu ${angkaKeKata(n % 1000)}`;
  if (n < 1000000000)
    return `${angkaKeKata(Math.floor(n / 1000000))} juta ${angkaKeKata(n % 1000000)}`;
  if (n < 1000000000000)
    return `${angkaKeKata(Math.floor(n / 1000000000))} miliar ${angkaKeKata(n % 1000000000)}`;
  if (n < 1000000000000000)
    return `${angkaKeKata(Math.floor(n / 1000000000000))} triliun ${angkaKeKata(n % 1000000000000)}`;
  return "";
};

const terbilang = (num) => {
  const n = Math.floor(Number(num) || 0);
  if (n <= 0) return "";
  if (n >= 1000000000000000) return "Jumlah terlalu besar";
  const kata = angkaKeKata(n).replace(/\s+/g, " ").trim();
  return `${kata.charAt(0).toUpperCase()}${kata.slice(1)} Rupiah`;
};

/* ============================ Helper kertas ============================ */

const getPaperDimensions = (form) => {
  let width;
  let height;
  if (form.paperSize === "CUSTOM") {
    width = Number(form.customWidth);
    height = Number(form.customHeight);
    if (
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width < 100 ||
      height < 100 ||
      width > 600 ||
      height > 600
    ) {
      return null;
    }
  } else {
    const paper = PAPER_SIZES[form.paperSize] || PAPER_SIZES.A4;
    width = paper.width;
    height = paper.height;
  }
  return form.orientation === "landscape"
    ? { width: height, height: width }
    : { width, height };
};

const maxPerPageFor = (dims) => {
  if (!dims) return 1;
  return Math.max(
    1,
    Math.min(MAX_PER_PAGE, Math.floor((dims.height - 10) / 86)),
  );
};

const resolvePerPage = (dims, perPage) => {
  if (!dims) return 1;
  const max = maxPerPageFor(dims);
  if (perPage === "auto") return max;
  return Math.max(1, Math.min(max, Number(perPage) || 1));
};

/* ============================ Helper HTML ============================ */

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const sanitizeFilename = (value) =>
  String(value || "")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "kwitansi";

let cachedLogoDataUrl = null;
const loadLogoDataUrl = async () => {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  const logoPath = "/SANDUKA%20LOGO.png";
  try {
    const res = await fetch(logoPath);
    if (!res.ok) throw new Error("Gagal memuat logo");
    const blob = await res.blob();
    cachedLogoDataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (err) {
    console.error("Logo kwitansi gagal dimuat:", err);
    cachedLogoDataUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${logoPath}`
        : logoPath;
  }
  return cachedLogoDataUrl;
};

const generateKwitansiHTML = (
  dataList,
  { widthMm, heightMm, perPage, logoUrl },
) => {
  const pages = [];
  for (let i = 0; i < dataList.length; i += perPage) {
    pages.push(dataList.slice(i, i + perPage));
  }

  const renderKwitansi = (data) => `
    <div class="kwitansi">
      <div class="k-head">
        <div class="k-brand">
          ${logoUrl ? `<img class="k-logo" src="${escapeHtml(logoUrl)}" alt="Logo Sanduka" />` : ""}
          <div>
            <div class="k-title">TANDA TERIMA SANTUNAN DUKA</div>
            <div class="k-subtitle">PGRI Kabupaten Jepara</div>
          </div>
        </div>
        <div class="k-meta">
          <div><span>No.</span> <b>${escapeHtml(data.noKwitansi)}</b></div>
          <div><span>Tanggal:</span> ${escapeHtml(data.tanggalKwitansi)}</div>
          <div><span>Pos:</span> ${escapeHtml(data.posPengeluaran)}</div>
        </div>
      </div>

      <div class="k-data">
        <div class="k-col">
          <div class="k-col-head">DATA MENINGGAL</div>
          <div class="k-col-body">
            <div class="k-row"><b>Nama:</b> <span class="k-strong">${escapeHtml(data.nama)}</span></div>
            <div class="k-row"><b>NPA:</b> ${escapeHtml(data.npa)}</div>
            <div class="k-row"><b>TTL:</b> ${escapeHtml(data.ttl)}</div>
            <div class="k-row"><b>Umur:</b> ${escapeHtml(data.umur)}</div>
            <div class="k-row"><b>No. HP:</b> ${escapeHtml(data.nomorHp)}</div>
          </div>
        </div>
        <div class="k-col">
          <div class="k-col-head">DATA DUKUNG</div>
          <div class="k-col-body">
            <div class="k-row"><b>Unit Kerja:</b> <span class="k-strong">${escapeHtml(data.unitKerja)}</span></div>
            <div class="k-row"><b>Jabatan:</b> ${escapeHtml(data.jabatan)}</div>
            <div class="k-row"><b>Cabang:</b> ${escapeHtml(data.cabang)}</div>
            <div class="k-row"><b>Sejak Anggota:</b> ${escapeHtml(data.sejakAnggota)}</div>
          </div>
        </div>
        <div class="k-col">
          <div class="k-col-head">DATA PELAPORAN</div>
          <div class="k-col-body">
            <div class="k-row"><b>Tgl. Meninggal:</b> <span class="k-strong">${escapeHtml(data.tanggalMeninggal)}</span></div>
            <div class="k-row"><b>Tgl. Lapor:</b> ${escapeHtml(data.tanggalPelaporan)}</div>
            <div class="k-row"><b>Pelapor:</b> ${escapeHtml(data.namaPelapor)}</div>
            <div class="k-row"><b>HP Pelapor:</b> ${escapeHtml(data.nomorHpPelapor)}</div>
            <div class="k-row"><b>Ket. Lapor:</b> ${escapeHtml(data.keteranganTerlapor)}</div>
          </div>
        </div>
        <div class="k-address"><b>Alamat:</b> ${escapeHtml(data.alamat)}</div>
      </div>

      <div class="k-amount">
        <div class="k-terbilang"><b>Terbilang:</b> <span class="k-strong">${escapeHtml(data.terbilang || "-")}</span></div>
        <div class="k-nominal"><b>Nominal:</b> <span class="k-strong">Rp ${escapeHtml(data.nominal)}</span></div>
      </div>

      ${data.keterangan ? `<div class="k-ket"><b>Keterangan:</b> ${escapeHtml(data.keterangan)}</div>` : ""}

      <div class="k-sign">
        <div class="k-sign-col">
          <div>Jepara, ${escapeHtml(data.tanggalKwitansi)}</div>
          <div>Yang Menyerahkan,</div>
          <div class="k-sign-space"></div>
          <div class="k-sign-name">${escapeHtml(data.menyerahkan)}</div>
        </div>
        <div class="k-sign-col">
          <div>&nbsp;</div>
          <div>Penerima,</div>
          <div class="k-sign-space"></div>
          <div class="k-sign-name">${escapeHtml(data.penerima)}</div>
        </div>
      </div>

      <div class="k-footer">
        Sekretariat PGRI Kabupaten Jepara · Jl. Bata Putih VI, Kel. Demaan, Kec. Jepara, Kab. Jepara, Jawa Tengah · Telp/Fax 0291 592479 · pgrijepara@gmail.com
      </div>
    </div>`;

  const pagesHtml = pages
    .map(
      (items, idx) => `
    <div class="page-shell">
      <section class="page ${items.length === 1 ? "single-item" : ""}" data-page="${idx + 1}">
        ${items.map(renderKwitansi).join("")}
      </section>
    </div>`,
    )
    .join("\n");

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Kwitansi Santunan Duka</title>
  <style>
    @page { size: ${widthMm}mm ${heightMm}mm; margin: 0; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body {
      background: #e8edf3;
      color: #0f172a;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 12px;
      line-height: 1.28;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page-shell {
      width: ${widthMm}mm;
      margin: 14px auto;
      background: #ffffff;
      box-shadow: 0 8px 26px rgba(15, 23, 42, 0.18);
    }
    .page {
      width: ${widthMm}mm;
      height: ${heightMm}mm;
      padding: 5mm 7mm;
      display: flex;
      flex-direction: column;
      background: #ffffff;
      overflow: hidden;
      page-break-after: always;
      break-after: page;
    }
    .page.single-item .kwitansi { flex: 0 0 auto; }
    .kwitansi {
      flex: 1 1 0;
      min-height: 0;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 4px;
      padding: 5px 0;
      border-bottom: 1px dashed #94a3b8;
      font-size: 12px;
      line-height: 1.28;
      color: #0f172a;
    }
    .page .kwitansi:first-child { padding-top: 0; }
    .page .kwitansi:last-child { border-bottom: none; padding-bottom: 0; }
    .k-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 3px;
    }
    .k-brand { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1 1 auto; }
    .k-logo { width: 34px; height: 34px; object-fit: contain; flex: 0 0 34px; }
    .k-title { font-size: 15px; font-weight: 800; letter-spacing: 0.3px; line-height: 1.15; }
    .k-subtitle { font-size: 12px; font-weight: 600; color: #334155; line-height: 1.2; }
    .k-meta { flex: 0 0 auto; max-width: 48%; text-align: right; font-size: 12px; line-height: 1.28; }
    .k-data { display: grid; grid-template-columns: 1.1fr 1fr 1.1fr; border: 1px solid #0f172a; }
    .k-col { min-width: 0; }
    .k-col:not(:first-child) { border-left: 1px solid #0f172a; }
    .k-col-head {
      text-align: center;
      font-weight: 700;
      padding: 1px 4px;
      background: #e2e8f0;
      border-bottom: 1px solid #0f172a;
      letter-spacing: 0.2px;
    }
    .k-col-body { padding: 2px 6px; }
    .k-row { line-height: 1.28; overflow-wrap: anywhere; }
    .k-strong { font-weight: 700; }
    .k-address {
      grid-column: 1 / -1;
      border-top: 1px solid #0f172a;
      padding: 2px 6px;
      overflow-wrap: anywhere;
    }
    .k-amount { display: flex; border: 1px solid #0f172a; }
    .k-amount > div { padding: 2px 6px; line-height: 1.3; }
    .k-terbilang {
      flex: 1 1 auto;
      min-width: 0;
      border-right: 1px solid #0f172a;
      overflow-wrap: anywhere;
      font-style: italic;
    }
    .k-nominal { flex: 0 0 auto; white-space: nowrap; }
    .k-ket { line-height: 1.28; overflow-wrap: anywhere; }
    .k-sign {
      display: flex;
      justify-content: space-around;
      gap: 16px;
      text-align: center;
      padding: 0 4mm;
    }
    .k-sign-col { flex: 1 1 0; max-width: 46%; min-width: 0; }
    .k-sign-space { height: 24px; }
    .k-sign-name { font-weight: 700; overflow-wrap: anywhere; }
    .k-footer {
      border-top: 1px solid #0f172a;
      padding-top: 2px;
      text-align: center;
      font-size: 12px;
      line-height: 1.25;
    }
    @media print {
      body { background: #ffffff; }
      .page-shell { margin: 0; box-shadow: none; }
    }
  </style>
</head>
<body>
${pagesHtml}
</body>
</html>`;
};

/* ============================ Komponen ============================ */

const inputClass =
  "w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl outline-none font-medium text-sm text-slate-700 transition focus:border-violet-400 focus:ring-2 focus:ring-violet-100 disabled:opacity-50 disabled:cursor-not-allowed";
const labelClass =
  "text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5 block px-0.5";

export default function KwitansiForm() {
  const [posPengeluaranList, setPosPengeluaranList] = useState([]);
  const [form, setForm] = useState({
    noKwitansi: "",
    tanggal: "",
    posPengeluaran: "",
    tahun: String(currentYear),
    bulan: String(new Date().getMonth() + 1).padStart(2, "0"),
    namaPenerima: "",
    nominal: "",
    terbilang: "",
    keterangan: "",
    paperSize: "A4",
    orientation: "portrait",
    customWidth: "210",
    customHeight: "297",
    perPage: "auto",
  });
  const [deceasedList, setDeceasedList] = useState([]);
  const [loadingDeceased, setLoadingDeceased] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(null);
  const [preview, setPreview] = useState(null);
  const iframeRef = useRef(null);

  // Isi nomor & tanggal default di client agar tidak terjadi hydration mismatch.
  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      noKwitansi: prev.noKwitansi || buatNomorKwitansi(),
      tanggal: prev.tanggal || tanggalHariIniISO(),
    }));
  }, []);

  useEffect(() => {
    GlobalApi.getPosPengeluaranSanduka()
      .then((data) => {
        setPosPengeluaranList(
          (Array.isArray(data) ? data : []).sort((a, b) =>
            String(a.namaPosPengeluaran || "").localeCompare(
              String(b.namaPosPengeluaran || ""),
            ),
          ),
        );
      })
      .catch((err) => {
        console.error("Gagal memuat pos pengeluaran:", err);
        toast.error("Gagal memuat data pos pengeluaran");
      });
  }, []);

  // Muat data anggota meninggal sesuai tahun & bulan lapor.
  useEffect(() => {
    const year = Number(form.tahun);
    const month = Number(form.bulan);
    if (!year || !month) return;
    let aktif = true;
    setLoadingDeceased(true);
    GlobalApi.getNamaKwitansi(year, month)
      .then((data) => {
        if (!aktif) return;
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.data)
            ? data.data
            : Array.isArray(data?.content)
              ? data.content
              : [];
        setDeceasedList(list);
        setSelectedIds((prev) =>
          prev.filter((id) => list.some((d) => String(d.id) === String(id))),
        );
        setSearchQuery("");
      })
      .catch((err) => {
        if (!aktif) return;
        console.error("Gagal memuat data anggota meninggal:", err);
        setDeceasedList([]);
        setSelectedIds([]);
        toast.error("Gagal memuat data anggota meninggal");
      })
      .finally(() => {
        if (aktif) setLoadingDeceased(false);
      });
    return () => {
      aktif = false;
    };
  }, [form.tahun, form.bulan]);

  // Batasi jumlah kwitansi per halaman bila ukuran/orientasi kertas berubah.
  useEffect(() => {
    if (form.perPage === "auto") return;
    const dims = getPaperDimensions(form);
    if (!dims) return;
    const max = maxPerPageFor(dims);
    if (Number(form.perPage) > max) {
      setForm((prev) => ({ ...prev, perPage: String(max) }));
    }
  }, [
    form.paperSize,
    form.orientation,
    form.customWidth,
    form.customHeight,
    form.perPage,
  ]);

  const selectedItems = useMemo(
    () =>
      selectedIds
        .map((id) => deceasedList.find((d) => String(d.id) === id))
        .filter(Boolean),
    [selectedIds, deceasedList],
  );

  const filteredDeceased = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return deceasedList;
    return deceasedList.filter((d) =>
      [d.namaLengkap, d.npaPgri, d.unitKerja, d.cabang].some((val) =>
        String(val || "").toLowerCase().includes(q),
      ),
    );
  }, [deceasedList, searchQuery]);

  const dims = getPaperDimensions(form);
  const maxPerPage = maxPerPageFor(dims);
  const effectivePerPage = resolvePerPage(dims, form.perPage);
  const estimatedPages =
    selectedItems.length > 0
      ? Math.ceil(selectedItems.length / effectivePerPage)
      : 0;
  const allFilteredSelected =
    filteredDeceased.length > 0 &&
    filteredDeceased.every((d) => selectedIds.includes(String(d.id)));

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "nominal") {
      const digits = value
        .replace(/\D/g, "")
        .replace(/^0+(?=\d)/, "")
        .slice(0, 15);
      setForm((prev) => ({
        ...prev,
        nominal: digits,
        terbilang: digits ? terbilang(Number(digits)) : "",
      }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const toggleDeceased = (item) => {
    const id = String(item.id);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      const filteredIds = new Set(filteredDeceased.map((d) => String(d.id)));
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.has(id)));
    } else {
      setSelectedIds((prev) => {
        const next = [...prev];
        filteredDeceased.forEach((d) => {
          const id = String(d.id);
          if (!next.includes(id)) next.push(id);
        });
        return next;
      });
    }
  };

  const handleGenerate = async () => {
    const paperDims = getPaperDimensions(form);
    if (!paperDims) {
      toast.error("Ukuran kertas kustom tidak valid (100–600 mm)");
      return;
    }
    if (!form.posPengeluaran) {
      toast.error("Pilih pos pengeluaran terlebih dahulu");
      return;
    }
    if (selectedItems.length === 0) {
      toast.error("Pilih minimal satu anggota meninggal");
      return;
    }
    if (!form.nominal || Number(form.nominal) <= 0) {
      toast.error("Isi nominal santunan terlebih dahulu");
      return;
    }
    if (!form.terbilang.trim()) {
      toast.error("Terbilang belum terisi");
      return;
    }

    setGenerating(true);
    try {
      const noKwitansi = form.noKwitansi.trim() || buatNomorKwitansi();
      const tanggalKwitansi = formatTanggalPanjang(
        form.tanggal || tanggalHariIniISO(),
      );
      const nominalFormatted = Number(form.nominal).toLocaleString("id-ID");
      const menyerahkan = "";
      const penerima = form.namaPenerima.trim();
      const keterangan = form.keterangan.trim();
      const posPengeluaran = form.posPengeluaran;

      // Ambil detail lengkap tiap anggota (pelapor, tanggal lapor, HP, dll).
      const results = await Promise.all(
        selectedItems.map(async (item) => {
          let detail = null;
          try {
            const res = await GlobalApi.searchUsersByName(
              String(item.namaLengkap || "").trim(),
            );
            const users = res?.data?.users || res?.users || [];
            detail =
              users.find((u) => String(u.id) === String(item.id)) ||
              users.find(
                (u) =>
                  String(u.namaLengkap || "")
                    .trim()
                    .toLowerCase() ===
                  String(item.namaLengkap || "")
                    .trim()
                    .toLowerCase(),
              ) ||
              null;
          } catch (err) {
            console.error(
              "Gagal mengambil detail anggota:",
              item?.namaLengkap,
              err,
            );
          }

          const merged = { ...item };
          if (detail) {
            Object.entries(detail).forEach(([key, val]) => {
              if (val !== null && val !== undefined && val !== "") {
                merged[key] = val;
              }
            });
          }

          const tanggalMeninggalArr = merged.waktuMeninggalTerlapor;
          const umur = hitungUmur(merged.tanggalLahir, tanggalMeninggalArr);
          const tempatLahir = String(merged.tempatLahir || "").trim();
          const tanggalLahirPendek = formatTanggalPendek(merged.tanggalLahir);

          return {
            noKwitansi,
            tanggalKwitansi,
            posPengeluaran,
            nama: String(
              merged.namaLengkap || item.namaLengkap || "-",
            ).trim(),
            npa: merged.npaPgri || "-",
            ttl: `${tempatLahir ? `${tempatLahir}, ` : ""}${tanggalLahirPendek}`,
            umur: umur != null ? `${umur} Tahun` : "-",
            nomorHp: merged.nomorHp || "-",
            unitKerja: merged.unitKerja || "-",
            jabatan: merged.jabatan || "-",
            cabang: merged.cabang || "-",
            sejakAnggota: formatTanggalPendek(merged.mulaiJadiAnggotaPgri),
            tanggalMeninggal: formatTanggalPanjang(tanggalMeninggalArr),
            tanggalPelaporan: formatTanggalPanjang(
              merged.tanggalPelaporan || tanggalMeninggalArr,
            ),
            namaPelapor: merged.namaPelapor || "-",
            nomorHpPelapor: merged.nomorHpPelapor || "-",
            keteranganTerlapor: merged.keteranganTerlapor || "-",
            alamat: merged.alamat || "-",
            terbilang: form.terbilang.trim(),
            nominal: nominalFormatted,
            menyerahkan,
            penerima,
            keterangan,
          };
        }),
      );

      const logoUrl = await loadLogoDataUrl();
      const perPage = resolvePerPage(paperDims, form.perPage);
      const html = generateKwitansiHTML(results, {
        widthMm: paperDims.width,
        heightMm: paperDims.height,
        perPage,
        logoUrl,
      });
      const pageCount = Math.ceil(results.length / perPage);
      const fileBase = sanitizeFilename(
        `${noKwitansi}-${form.tanggal || tanggalHariIniISO()}`,
      );

      setPreview({
        html,
        meta: {
          count: results.length,
          pageCount,
          perPage,
          widthMm: paperDims.width,
          heightMm: paperDims.height,
          fileBase,
        },
      });
      toast.success(
        `${results.length} kwitansi siap dicetak (${pageCount} halaman)`,
      );
      requestAnimationFrame(() => {
        document
          .getElementById("kwitansi-preview")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } catch (err) {
      console.error("Gagal membuat kwitansi:", err);
      toast.error("Gagal membuat kwitansi");
    } finally {
      setGenerating(false);
    }
  };

  const capturePages = async (pageIndexes = null) => {
    const iframe = iframeRef.current;
    const doc = iframe?.contentDocument;
    if (!doc) throw new Error("Pratinjau belum siap");
    const images = Array.from(doc.images || []);
    await Promise.all(
      images.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((resolve) => {
              img.onload = resolve;
              img.onerror = resolve;
            }),
      ),
    );
    const allPages = Array.from(doc.querySelectorAll(".page"));
    if (allPages.length === 0) throw new Error("Halaman kwitansi tidak ditemukan");
    const pageEls = Array.isArray(pageIndexes)
      ? pageIndexes.map((idx) => allPages[idx]).filter(Boolean)
      : allPages;
    if (pageEls.length === 0) throw new Error("Halaman kwitansi tidak ditemukan");
    const canvases = [];
    for (const pageEl of pageEls) {
      const rect = pageEl.getBoundingClientRect();
      const canvas = await html2canvas(pageEl, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false,
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        windowWidth: doc.documentElement.scrollWidth,
        windowHeight: doc.documentElement.scrollHeight,
      });
      canvases.push(canvas);
    }
    return canvases;
  };

  const downloadPDF = async () => {
    if (!preview || exporting) return;
    setExporting("pdf");
    try {
      const canvases = await capturePages();
      const { widthMm, heightMm, fileBase } = preview.meta;
      const orientation = widthMm > heightMm ? "landscape" : "portrait";
      const pdf = new jsPDF({
        orientation,
        unit: "mm",
        format: [widthMm, heightMm],
      });
      canvases.forEach((canvas, idx) => {
        if (idx > 0) pdf.addPage([widthMm, heightMm], orientation);
        pdf.addImage(
          canvas.toDataURL("image/jpeg", 0.96),
          "JPEG",
          0,
          0,
          widthMm,
          heightMm,
          undefined,
          "FAST",
        );
      });
      pdf.save(`kwitansi-${fileBase}.pdf`);
      toast.success(`PDF ${canvases.length} halaman berhasil diunduh`);
    } catch (err) {
      console.error("Gagal mengunduh PDF:", err);
      toast.error("Gagal mengunduh PDF");
    } finally {
      setExporting(null);
    }
  };

  const downloadJPEG = async (pageIndex = 0) => {
    if (!preview || exporting) return;
    const exportingKey = `jpeg-${pageIndex}`;
    setExporting(exportingKey);
    try {
      const [canvas] = await capturePages([pageIndex]);
      if (!canvas) throw new Error("Halaman kwitansi tidak ditemukan");
      const { fileBase, pageCount } = preview.meta;
      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/jpeg", 0.95);
      link.download =
        pageCount === 1
          ? `kwitansi-${fileBase}.jpg`
          : `kwitansi-${fileBase}-hal-${pageIndex + 1}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success(
        pageCount === 1
          ? "JPEG berhasil diunduh"
          : `JPEG halaman ${pageIndex + 1} berhasil diunduh`,
      );
    } catch (err) {
      console.error("Gagal mengunduh JPEG:", err);
      toast.error("Gagal mengunduh JPEG");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-5 md:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-extrabold text-slate-800 tracking-tight">
              Kwitansi Santunan Duka
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Buat tanda terima santunan berdasarkan data anggota meninggal,
              lalu cetak sebagai PDF atau JPEG.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1.5 rounded-full bg-violet-50 text-violet-700 border border-violet-100 text-[11px] font-bold whitespace-nowrap">
            <FaPrint size={11} /> {selectedItems.length} kwitansi dipilih
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* KOLOM KIRI: informasi kwitansi & data anggota meninggal */}
          <div className="lg:col-span-7 space-y-5">
            <div>
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">
                Informasi Kwitansi
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Nomor Kwitansi</label>
                  <input
                    type="text"
                    name="noKwitansi"
                    value={form.noKwitansi}
                    onChange={handleChange}
                    placeholder="Otomatis jika kosong"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Tanggal Kwitansi</label>
                  <input
                    type="date"
                    name="tanggal"
                    value={form.tanggal}
                    onChange={handleChange}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>
                    Pos Pengeluaran <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="posPengeluaran"
                    value={form.posPengeluaran}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    <option value="">Pilih pos pengeluaran</option>
                    {posPengeluaranList.map((p) => (
                      <option
                        key={p.id ?? p.namaPosPengeluaran}
                        value={p.namaPosPengeluaran}
                      >
                        {p.namaPosPengeluaran}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  Data Anggota Meninggal
                </h3>
                {loadingDeceased && (
                  <span className="text-[11px] font-semibold text-violet-600 animate-pulse">
                    Memuat data...
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Tahun Lapor</label>
                  <select
                    name="tahun"
                    value={form.tahun}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Bulan Lapor</label>
                  <select
                    name="bulan"
                    value={form.bulan}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    {bulanList.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.namaBulan}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-3">
                <div className="flex items-center gap-2 mb-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                      <FaSearch size={11} />
                    </span>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nama, NPA, atau unit kerja..."
                      className={`${inputClass} pl-8`}
                    />
                  </div>
                  {filteredDeceased.length > 0 && (
                    <button
                      type="button"
                      onClick={toggleSelectAll}
                      className="shrink-0 px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition cursor-pointer"
                    >
                      {allFilteredSelected ? "Batal pilih" : "Pilih semua"}
                    </button>
                  )}
                </div>

                {loadingDeceased ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs font-medium text-slate-500">
                    Memuat data anggota meninggal...
                  </div>
                ) : deceasedList.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                    <p className="text-xs font-bold text-slate-600">
                      Tidak ada data anggota meninggal
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Pilih tahun dan bulan lapor lain.
                    </p>
                  </div>
                ) : filteredDeceased.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs text-slate-500">
                    Tidak ada nama yang cocok dengan pencarian.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {filteredDeceased.map((item) => {
                      const id = String(item.id);
                      const checked = selectedIds.includes(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleDeceased(item)}
                          className={`w-full text-left flex items-start gap-3 p-3 rounded-xl border transition cursor-pointer ${
                            checked
                              ? "border-violet-400 bg-violet-50"
                              : "border-slate-200 bg-white hover:border-violet-200 hover:bg-slate-50"
                          }`}
                        >
                          <span
                            className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                              checked
                                ? "bg-violet-600 border-violet-600 text-white"
                                : "bg-white border-slate-300 text-transparent"
                            }`}
                          >
                            <FaCheck size={10} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-bold text-slate-800 leading-snug break-words">
                              {String(item.namaLengkap || "").trim()}
                            </span>
                            <span className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-slate-500 font-medium">
                              <span>NPA {item.npaPgri || "-"}</span>
                              <span>• {item.unitKerja || "-"}</span>
                              <span>
                                • Meninggal{" "}
                                {formatTanggalPanjang(
                                  item.waktuMeninggalTerlapor,
                                )}
                              </span>
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedItems.length > 0 && (
                  <div className="mt-3 rounded-xl border border-violet-100 bg-violet-50/60 p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-violet-700">
                        Urutan kwitansi ({selectedItems.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedIds([])}
                        className="text-[10px] font-bold text-rose-500 hover:text-rose-700 cursor-pointer"
                      >
                        Kosongkan
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedItems.map((item, idx) => (
                        <span
                          key={String(item.id)}
                          className="inline-flex items-center gap-1.5 pl-1.5 pr-1 py-1 bg-white border border-violet-200 rounded-lg text-[11px] font-semibold text-slate-700"
                        >
                          <span className="w-4 h-4 rounded-full bg-violet-600 text-white text-[9px] font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="max-w-[180px] truncate">
                            {String(item.namaLengkap || "").trim()}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleDeceased(item)}
                            className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                            aria-label={`Hapus ${item.namaLengkap}`}
                          >
                            <FaTimes size={10} />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* KOLOM KANAN: penerima, nominal, pengaturan cetak */}
          <div className="lg:col-span-5 space-y-5">
            <div>
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">
                Penerima & Nominal
              </h3>
              <div className="space-y-3">
                <div>
                  <label className={labelClass}>
                    Nama Penerima <span className="text-slate-400 normal-case tracking-normal">(opsional)</span>
                  </label>
                  <input
                    type="text"
                    name="namaPenerima"
                    value={form.namaPenerima}
                    onChange={handleChange}
                    placeholder="Kosongkan jika belum diisi"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>
                    Nominal <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      name="nominal"
                      value={
                        form.nominal
                          ? Number(form.nominal).toLocaleString("id-ID")
                          : ""
                      }
                      onChange={handleChange}
                      placeholder="0"
                      className={`${inputClass} pl-9 font-bold text-violet-700`}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Terbilang</label>
                  <textarea
                    name="terbilang"
                    value={form.terbilang}
                    onChange={handleChange}
                    placeholder="Terisi otomatis dari nominal"
                    rows={2}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Keterangan</label>
                  <textarea
                    name="keterangan"
                    value={form.keterangan}
                    onChange={handleChange}
                    placeholder="Catatan tambahan (opsional)"
                    rows={2}
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">
                Pengaturan Cetak
              </h3>
              <div className="space-y-3">
                <div>
                  <label className={labelClass}>Ukuran Kertas</label>
                  <select
                    name="paperSize"
                    value={form.paperSize}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    {Object.entries(PAPER_SIZES).map(([key, paper]) => (
                      <option key={key} value={key}>
                        {paper.label}
                      </option>
                    ))}
                  </select>
                </div>
                {form.paperSize === "CUSTOM" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>Lebar (mm)</label>
                      <input
                        type="number"
                        min="100"
                        max="600"
                        name="customWidth"
                        value={form.customWidth}
                        onChange={handleChange}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Tinggi (mm)</label>
                      <input
                        type="number"
                        min="100"
                        max="600"
                        name="customHeight"
                        value={form.customHeight}
                        onChange={handleChange}
                        className={inputClass}
                      />
                    </div>
                  </div>
                )}
                <div>
                  <label className={labelClass}>Orientasi</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { value: "portrait", label: "Portrait" },
                      { value: "landscape", label: "Landscape" },
                    ].map((o) => (
                      <button
                        key={o.value}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            orientation: o.value,
                          }))
                        }
                        className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          form.orientation === o.value
                            ? "bg-violet-600 text-white border-violet-600 shadow-sm"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Kwitansi per Halaman</label>
                  <select
                    name="perPage"
                    value={form.perPage}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    <option value="auto">
                      Otomatis ({maxPerPage} per halaman)
                    </option>
                    {Array.from({ length: maxPerPage }, (_, i) => i + 1).map(
                      (n) => (
                        <option key={n} value={String(n)}>
                          {n} kwitansi per halaman
                        </option>
                      ),
                    )}
                  </select>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 text-[11px] leading-relaxed text-slate-600 font-medium space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span>Ukuran halaman</span>
                    <span className="font-bold text-slate-800">
                      {dims ? `${dims.width} × ${dims.height} mm` : "Tidak valid"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Font kwitansi</span>
                    <span className="font-bold text-slate-800">12 px</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Estimasi hasil</span>
                    <span className="font-bold text-slate-800">
                      {selectedItems.length > 0
                        ? `${selectedItems.length} kwitansi • ${estimatedPages} halaman`
                        : "Belum ada data dipilih"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-violet-600 text-white rounded-xl text-sm font-bold hover:bg-violet-700 active:scale-[0.99] transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm shadow-violet-200 cursor-pointer"
            >
              {generating ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  <span>Memproses data...</span>
                </>
              ) : (
                <>
                  <FaPrint size={13} />
                  <span>
                    Buat Kwitansi
                    {selectedItems.length > 0
                      ? ` (${selectedItems.length})`
                      : ""}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {preview && (
        <div
          id="kwitansi-preview"
          className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-5 md:p-6"
        >
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-extrabold text-slate-800">
                Pratinjau Kwitansi
              </h3>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                {preview.meta.widthMm} × {preview.meta.heightMm} mm •{" "}
                {preview.meta.perPage} kwitansi/halaman • {preview.meta.count}{" "}
                kwitansi • {preview.meta.pageCount} halaman
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={downloadPDF}
                disabled={!!exporting}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-100 text-emerald-700 rounded-xl text-[11px] font-bold hover:bg-emerald-200 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <FaFilePdf size={12} />{" "}
                {exporting === "pdf" ? "Menyiapkan PDF..." : "Unduh PDF"}
              </button>
              {preview.meta.pageCount === 1 ? (
                <button
                  type="button"
                  onClick={() => downloadJPEG(0)}
                  disabled={!!exporting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-100 text-blue-700 rounded-xl text-[11px] font-bold hover:bg-blue-200 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <FaFileImage size={12} />{" "}
                  {exporting === "jpeg-0"
                    ? "Menyiapkan JPEG..."
                    : "Unduh JPEG"}
                </button>
              ) : (
                Array.from({ length: preview.meta.pageCount }, (_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => downloadJPEG(idx)}
                    disabled={!!exporting}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-100 text-blue-700 rounded-xl text-[11px] font-bold hover:bg-blue-200 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <FaFileImage size={12} />{" "}
                    {exporting === `jpeg-${idx}`
                      ? `Menyiapkan Hal. ${idx + 1}...`
                      : `JPEG Hal. ${idx + 1}`}
                  </button>
                ))
              )}
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-100 text-rose-600 rounded-xl text-[11px] font-bold hover:bg-rose-200 transition cursor-pointer"
              >
                <FaTimes size={12} /> Tutup
              </button>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-100 overflow-hidden">
            <iframe
              ref={iframeRef}
              title="Pratinjau Kwitansi"
              srcDoc={preview.html}
              className="w-full h-[72vh] min-h-[480px] bg-slate-100"
            />
          </div>
          <p className="mt-2 text-[11px] text-slate-500 font-medium">
            PDF berisi seluruh halaman sesuai ukuran kertas. JPEG diunduh per
            halaman agar kualitas tetap maksimal — pilih halaman yang ingin
            diunduh.
          </p>
        </div>
      )}
    </div>
  );
}
