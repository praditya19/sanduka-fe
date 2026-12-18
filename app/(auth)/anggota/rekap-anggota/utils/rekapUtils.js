// Backend mengirim waktu dalam UTC (server dan JVM memakai Etc/UTC).
// Konversi ke WIB (Asia/Jakarta, UTC+7) sebelum ditampilkan.
const BASE_TZ_IS_UTC = true;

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

const formatWibDate = (date) => {
    if (!(date instanceof Date) || isNaN(date.getTime())) return "-";
    const parts = {};
    for (const p of WIB_FORMATTER.formatToParts(date)) {
        if (p.type !== "literal") parts[p.type] = p.value;
    }
    const hh = parts.hour === "24" ? "00" : parts.hour;
    return `${parts.day}-${parts.month}-${parts.year} ${hh}:${parts.minute}:${parts.second}`;
};

const parseAsUtc = (y, m, d, hh, mm, ss, ms) =>
    new Date(Date.UTC(
        Number(y),
        Number(m) - 1,
        Number(d),
        Number(hh) || 0,
        Number(mm) || 0,
        Number(ss) || 0,
        Number(ms) || 0
    ));

const renderDateTime = (y, m, d, hh, mm, ss, ms) => {
    if (!BASE_TZ_IS_UTC) {
        const p = (v) => String(v ?? 0).padStart(2, "0");
        return `${p(d)}-${p(m)}-${String(y)} ${p(hh)}:${p(mm)}:${p(ss)}`;
    }
    return formatWibDate(parseAsUtc(y, m, d, hh, mm, ss, ms));
};

export const formatDateTime = (timestamp) => {
    if (!timestamp) return "-";
    if (Array.isArray(timestamp)) {
        if (timestamp.length < 3) return "-";
        const [year, month, day, hour = 0, min = 0, sec = 0, ms = 0] = timestamp;
        return renderDateTime(year, month, day, hour, min, sec, ms);
    }
    if (timestamp instanceof Date) {
        return formatWibDate(timestamp);
    }
    const str = String(timestamp).trim();
    if (!str || str === "-") return "-";

    // String dengan zona eksplisit (Z / +07:00) -> hormati zona aslinya.
    if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(str)) {
        const parsed = new Date(str);
        if (!isNaN(parsed.getTime())) return formatWibDate(parsed);
    }

    const ymd = /^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?(?:\.(\d{1,3}))?)?/.exec(str);
    if (ymd) {
        const [, y, m, d, hh = 0, mm = 0, ss = 0, ms = 0] = ymd;
        return renderDateTime(y, m, d, hh, mm, ss, ms);
    }
    const dmy = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?(?:\.(\d{1,3}))?)?/.exec(str);
    if (dmy) {
        const [, d, m, y, hh = 0, mm = 0, ss = 0, ms = 0] = dmy;
        return renderDateTime(y, m, d, hh, mm, ss, ms);
    }

    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) return formatWibDate(parsed);
    return str;
};

export const formatTanggal = (timestamp, format = "DMY") => {
  if (!timestamp) return "-";
  if (format === "DMY" || format === "DMY_TIME") {
    return formatDateTime(timestamp);
  }
  const date = new Date(timestamp);
  if (isNaN(date.getTime())) return "-";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();

  if (format === "YMD") {
    return `${year}-${month}-${day}`;
  }
  return `${day}-${month}-${year}`;
};

export const processApiResponse = (apiData, filterByNpa = null, useLatestDate = true) => {
  if (!apiData || !Array.isArray(apiData)) {
    return apiData;
  }

  let filteredData = apiData;
  if (filterByNpa) {
    filteredData = apiData.filter((item) => item.npaPgri === filterByNpa);
  }

  const groupedByNpa = {};

  filteredData.forEach((item) => {
    const npa = item.npaPgri;

    if (!groupedByNpa[npa]) {
      groupedByNpa[npa] = item;
    } else {
      const shouldReplace = useLatestDate
        ? new Date(item.lastUpdatedAtIuran || 0) >
          new Date(groupedByNpa[npa].lastUpdatedAtIuran || 0)
        : (item.idByNominal || 0) > (groupedByNpa[npa].idByNominal || 0);

      if (shouldReplace) {
        groupedByNpa[npa] = item;
      }
    }
  });

  return Object.values(groupedByNpa);
};

export const processData = (rawData) => {
  const uniqueMap = new Map();

  rawData.forEach((item) => {
    const key = `${item.namaAnggota}-${item.npaPgri}`;
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, item);
    }
  });

  const filteredData = Array.from(uniqueMap.values());

  const grouped = filteredData.reduce((acc, item) => {
    const unitKey = item.unitKerja || "Tidak Ada Unit Kerja";
    const cabangKey = item.cabang || "Tidak Ada Cabang";

    if (!acc[unitKey]) {
      acc[unitKey] = {
        unitKerja: unitKey,
        cabang: cabangKey,
        members: [],
        jumlah: 0,
        pgri: 0,
        sanduka: 0,
        daspen: 0,
        derap: 0,
        kalender: 0,
        sumbangan: 0,
        totalIuran: 0,
        nomorRekening: 0,
        lastUpdatedAtIuran: "",
        sumbanganDetail: {
          "Cetak Kartu Biasa": 25000,
          [`IURAN HUT ${new Date().getFullYear() - 1945} PGRI`]: 30000,
        },
      };
    }

    acc[unitKey].members.push({
      namaAnggota: item.namaAnggota,
      npaPgri: item.npaPgri,
      nomorRekening: item.nomorRekening,
      nip: item.nip,
      statusPegawai: item.statusPegawai,
      idByNominal: item.idByNominal,
      statusPotongan: item.statusPotongan,
      potongan: item.potongan,
      pgri: parseFloat(item.pgri) || 0,
      sanduka: parseFloat(item.sanduka) || 0,
      daspen: parseFloat(item.daspen) || 0,
      derap: parseFloat(item.derap) || 0,
      kalender: parseFloat(item.kalender) || 0,
      sumbangan: parseFloat(item.lainLain) || 0,
      totalIuran: parseFloat(item.totalIuran) || 0,
      lastUpdatedAtIuran:
        item.lastUpdatedAtIuran ||
        item.lastUpdateIuran ||
        item.lastUpdatedAtIuranAnggota ||
        item.updatedAt ||
        item.updated_at ||
        item.createdAt ||
        "",
      detailSumbangan: (() => {
        try {
          if (typeof item.detailSumbangan === "string") {
            const parsed = JSON.parse(item.detailSumbangan);
            return Array.isArray(parsed) ? parsed : [];
          }
          return Array.isArray(item.detailSumbangan)
            ? item.detailSumbangan
            : [];
        } catch (error) {
          console.warn(
            `⚠️ Gagal parse detailSumbangan untuk ${item.namaAnggota}:`,
            error,
          );
          return [];
        }
      })(),
    });

    acc[unitKey].jumlah += 1;
    acc[unitKey].pgri += parseFloat(item.pgri) || 0;
    acc[unitKey].sanduka += parseFloat(item.sanduka) || 0;
    acc[unitKey].daspen += parseFloat(item.daspen) || 0;
    acc[unitKey].derap += parseFloat(item.derap) || 0;
    acc[unitKey].kalender += parseFloat(item.kalender) || 0;
    acc[unitKey].sumbangan += parseFloat(item.lainLain) || 0;
    acc[unitKey].totalIuran += parseFloat(item.totalIuran) || 0;

    if (Array.isArray(item.iuranSumbanganList)) {
      item.iuranSumbanganList.forEach((s) => {
        let jenisKey = s.jenis || s.namaSumbangan || "";
        if (/HUT/i.test(jenisKey)) {
          jenisKey = `IURAN HUT ${new Date().getFullYear() - 1945} PGRI`;
        }
        if (!acc[unitKey].sumbanganDetail[jenisKey]) {
          acc[unitKey].sumbanganDetail[jenisKey] = 0;
        }
        acc[unitKey].sumbanganDetail[jenisKey] += s.jumlah;
      });
    }

    return acc;
  }, {});

  return Object.values(grouped);
};

export const getTotalSumbangan = (item) => {
  let details = item.detailSumbangan;
  if (!details) return parseInt(item.lainLain || 0);
  if (typeof details === "string") {
    try {
      details = JSON.parse(details);
    } catch {
      return parseInt(item.lainLain || 0);
    }
  }
  if (Array.isArray(details)) {
    return details.reduce((sum, d) => sum + parseInt(d.jumlah || 0), 0);
  }
  return parseInt(item.lainLain || 0);
};
