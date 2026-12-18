"use client";
import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBoxArchive,
  faServer,
  faDatabase,
  faDownload,
  faRotate,
  faTrash,
  faCircleNotch,
  faShieldHalved,
  faClockRotateLeft,
} from "@fortawesome/free-solid-svg-icons";
import HeaderMenu from "@/app/_components/HeaderMenu";
import HeaderMobile from "@/app/_components/HeaderMobile";
import Sidebar from "@/app/_components/Sidebar";
import { BASE_URL } from "@/app/_utils/GlobalApi";
import { Button } from "@/components/ui/button";
import toast, { Toaster } from "react-hot-toast";

const formatDateTime = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const authHeaders = () => {
  if (typeof window === "undefined") return {};
  const token = sessionStorage.getItem("authToken");
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const feRequest = async (action, options = {}) => {
  const response = await fetch(`/system/fe-build?action=${action}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
      ...(options.headers || {}),
    },
    cache: "no-store",
  });

  let data = null;
  try {
    data = await response.json();
  } catch (err) {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.message || `Permintaan gagal (${response.status})`);
  }
  return data;
};

const beRequest = async (path, options = {}) => {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
      ...(options.headers || {}),
    },
    cache: "no-store",
  });

  let data = null;
  try {
    data = await response.json();
  } catch (err) {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.message || `Permintaan gagal (${response.status})`);
  }
  return data;
};

const openDownload = (url) => {
  const link = document.createElement("a");
  link.href = url;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
};

const Card = ({ icon, title, subtitle, children }) => (
  <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 md:p-6">
    <div className="flex items-start gap-3 mb-4">
      <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
        <FontAwesomeIcon icon={icon} />
      </div>
      <div>
        <h3 className="text-base md:text-lg font-bold text-slate-800">{title}</h3>
        {subtitle && <p className="text-xs md:text-sm text-slate-500">{subtitle}</p>}
      </div>
    </div>
    {children}
  </section>
);

const InfoRow = ({ label, value }) => (
  <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 py-1.5 border-b border-slate-100 last:border-0">
    <span className="text-xs uppercase tracking-wide text-slate-400 sm:w-40">{label}</span>
    <span className="text-sm text-slate-700 break-all">{value || "-"}</span>
  </div>
);

const ProgressBox = ({ job }) => {
  if (!job) return null;
  const running = job.status === "RUNNING";
  const success = job.status === "SUCCESS";
  const failed = job.status === "FAILED";

  return (
    <div
      className={`mt-4 rounded-lg border p-3 text-sm ${
        failed
          ? "border-red-200 bg-red-50 text-red-700"
          : success
            ? "border-green-200 bg-green-50 text-green-700"
            : "border-amber-200 bg-amber-50 text-amber-700"
      }`}
    >
      <div className="flex items-center gap-2 font-semibold">
        {running && <FontAwesomeIcon icon={faCircleNotch} spin />}
        <span>{job.message || (running ? "Sedang diproses..." : "Selesai")}</span>
      </div>
      <div className="mt-1 text-xs space-y-0.5">
        <p>File: {job.fileName}</p>
        {running ? (
          <p>Ukuran sementara: {job.currentSizeText || "0 B"}</p>
        ) : (
          <p>Ukuran akhir: {job.sizeText || "0 B"}</p>
        )}
        <p>Mulai: {formatDateTime(job.startedAt)}</p>
        {job.finishedAt && <p>Selesai: {formatDateTime(job.finishedAt)}</p>}
        {job.sha256 && <p className="break-all">SHA-256: {job.sha256}</p>}
        {job.error && <p className="break-all font-medium">Error: {job.error}</p>}
      </div>
    </div>
  );
};

const Page = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [role, setRole] = useState(null);
  const [roleChecked, setRoleChecked] = useState(false);

  const [feInfo, setFeInfo] = useState(null);
  const [feJob, setFeJob] = useState(null);
  const [feBusy, setFeBusy] = useState(false);

  const [beInfo, setBeInfo] = useState(null);
  const [beBusy, setBeBusy] = useState(false);

  const [dbHistory, setDbHistory] = useState([]);
  const [dbJob, setDbJob] = useState(null);
  const [dbBusy, setDbBusy] = useState(false);

  const toggleSidebar = () => {
    setIsSidebarOpen((prev) => !prev);
  };

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    setRole(sessionStorage.getItem("role"));
    setRoleChecked(true);
  }, []);

  const isSuperadmin = role === "SUPERADMIN";

  const loadFeInfo = useCallback(async () => {
    try {
      const data = await feRequest("info");
      setFeInfo(data);
      if (data?.running && data.running.status === "RUNNING") {
        setFeJob(data.running);
      }
    } catch (error) {
      toast.error(error.message || "Gagal memuat info build frontend.");
    }
  }, []);

  const loadBeInfo = useCallback(async () => {
    try {
      const data = await beRequest("/api/system/download/be/info");
      setBeInfo(data);
    } catch (error) {
      toast.error(error.message || "Gagal memuat info build backend.");
    }
  }, []);

  const loadDbHistory = useCallback(async () => {
    try {
      const data = await beRequest("/api/system/download/db/backups");
      setDbHistory(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error(error.message || "Gagal memuat riwayat backup database.");
    }
  }, []);

  useEffect(() => {
    if (!roleChecked || !isSuperadmin) return;
    loadFeInfo();
    loadBeInfo();
    loadDbHistory();
  }, [roleChecked, isSuperadmin, loadFeInfo, loadBeInfo, loadDbHistory]);

  // Polling status arsip FE
  useEffect(() => {
    if (!feJob || feJob.status !== "RUNNING") return;
    const jobId = feJob.jobId;
    const timer = setInterval(async () => {
      try {
        const data = await feRequest(`status&jobId=${encodeURIComponent(jobId)}`);
        setFeJob(data);
        if (data.status !== "RUNNING") {
          clearInterval(timer);
          setFeBusy(false);
          if (data.status === "SUCCESS") {
            toast.success("Arsip build frontend selesai dibuat.");
          } else {
            toast.error(data.error || "Pembuatan arsip build gagal.");
          }
          loadFeInfo();
        }
      } catch (error) {
        clearInterval(timer);
        setFeBusy(false);
        toast.error(error.message || "Gagal memeriksa status arsip.");
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [feJob?.jobId, feJob?.status, loadFeInfo]);

  // Polling status backup database
  useEffect(() => {
    if (!dbJob || dbJob.status !== "RUNNING") return;
    const jobId = dbJob.jobId;
    const timer = setInterval(async () => {
      try {
        const data = await beRequest(`/api/system/download/db/jobs/${encodeURIComponent(jobId)}`);
        setDbJob(data);
        if (data.status !== "RUNNING") {
          clearInterval(timer);
          setDbBusy(false);
          if (data.status === "SUCCESS") {
            toast.success("Backup database selesai.");
          } else {
            toast.error(data.error || "Backup database gagal.");
          }
          loadDbHistory();
        }
      } catch (error) {
        clearInterval(timer);
        setDbBusy(false);
        toast.error(error.message || "Gagal memeriksa status backup.");
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [dbJob?.jobId, dbJob?.status, loadDbHistory]);

  const handleStartFeArchive = async () => {
    setFeBusy(true);
    try {
      const data = await feRequest("start", { method: "POST" });
      setFeJob(data);
      toast.success("Pembuatan arsip build dimulai.");
    } catch (error) {
      setFeBusy(false);
      toast.error(error.message || "Gagal memulai pembuatan arsip.");
    }
  };

  const handleDownloadFe = async (fileName) => {
    try {
      const data = await feRequest("ticket", {
        method: "POST",
        body: JSON.stringify({ fileName: fileName || null }),
      });
      openDownload(data.url);
    } catch (error) {
      toast.error(error.message || "Gagal menyiapkan unduhan arsip.");
    }
  };

  const handleDeleteFe = async (fileName) => {
    if (!window.confirm(`Hapus arsip ${fileName}?`)) return;
    try {
      await feRequest(`delete&fileName=${encodeURIComponent(fileName)}`, { method: "DELETE" });
      toast.success("Arsip dihapus.");
      loadFeInfo();
    } catch (error) {
      toast.error(error.message || "Gagal menghapus arsip.");
    }
  };

  const handleDownloadBe = async () => {
    setBeBusy(true);
    try {
      const data = await beRequest("/api/system/download/be/ticket", { method: "POST" });
      openDownload(`${BASE_URL}${data.url}`);
    } catch (error) {
      toast.error(error.message || "Gagal menyiapkan unduhan .jar.");
    } finally {
      setBeBusy(false);
    }
  };

  const handleStartDbBackup = async () => {
    setDbBusy(true);
    try {
      const data = await beRequest("/api/system/download/db/jobs", { method: "POST" });
      setDbJob(data);
      toast.success("Backup database dimulai. Proses berjalan di server.");
    } catch (error) {
      setDbBusy(false);
      toast.error(error.message || "Gagal memulai backup database.");
    }
  };

  const handleDownloadDb = async (fileName) => {
    try {
      const data = await beRequest("/api/system/download/db/backups/ticket", {
        method: "POST",
        body: JSON.stringify({ fileName }),
      });
      openDownload(`${BASE_URL}${data.url}`);
    } catch (error) {
      toast.error(error.message || "Gagal menyiapkan unduhan backup.");
    }
  };

  const handleDeleteDb = async (fileName) => {
    if (!window.confirm(`Hapus backup ${fileName}? Tindakan ini permanen.`)) return;
    try {
      await beRequest(`/api/system/download/db/backups/${encodeURIComponent(fileName)}`, {
        method: "DELETE",
      });
      toast.success("Backup database dihapus.");
      loadDbHistory();
    } catch (error) {
      toast.error(error.message || "Gagal menghapus backup database.");
    }
  };

  if (!roleChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <FontAwesomeIcon icon={faCircleNotch} spin className="text-3xl text-teal-600" />
      </div>
    );
  }

  if (!isSuperadmin) {
    return (
      <div className="min-h-screen flex flex-col bg-gray-100">
        {isMobile ? <HeaderMobile /> : <HeaderMenu />}
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8 max-w-md text-center">
            <FontAwesomeIcon icon={faShieldHalved} className="text-4xl text-red-500 mb-4" />
            <h2 className="text-lg font-bold text-slate-800 mb-2">Akses Ditolak</h2>
            <p className="text-sm text-slate-600 mb-4">
              Halaman ini hanya dapat diakses oleh SUPERADMIN.
            </p>
            <Link href="/home" className="text-teal-700 font-semibold text-sm hover:underline">
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const feRunning = feBusy || (feJob && feJob.status === "RUNNING");
  const dbRunning = dbBusy || (dbJob && dbJob.status === "RUNNING");

  return (
    <div className="min-h-screen flex flex-col bg-gray-100">
      <Toaster position="top-right" />
      {isMobile ? <HeaderMobile /> : <HeaderMenu />}
      <div>
        <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} />
        <div
          className={`flex-1 transition-all duration-300 ease-in-out ${
            isSidebarOpen ? "ml-64" : "ml-0"
          }`}
        >
          <div className="min-h-screen bg-gray-50 p-4 md:p-6">
            <nav className="ml-6 mt-12">
              <ul className="flex flex-wrap gap-x-4 gap-y-2 md:gap-x-6">
                {sessionStorage.getItem("role") === "SUPERADMIN" && (
                  <li>
                    <Link href="/pengaturan/user" className="text-gray-700 hover:text-teal-600">
                      User
                    </Link>
                  </li>
                )}
                {sessionStorage.getItem("role") === "SUPERADMIN" && (
                  <li>
                    <Link href="/pengaturan/tambah" className="text-gray-700 hover:text-teal-600">
                      Tambah Cabang
                    </Link>
                  </li>
                )}
                <li>
                  <Link href="/pengaturan/unit-kerja" className="text-gray-700 hover:text-teal-600">
                    Unit Kerja
                  </Link>
                </li>
                <li>
                  <Link
                    href="/pengaturan/backup-data"
                    className="text-gray-700 hover:text-teal-600"
                  >
                    Backup Data
                  </Link>
                </li>
                <li>
                  <Link
                    href="/pengaturan/create-editor"
                    className="text-gray-700 hover:text-teal-600"
                  >
                    Tambah Editor
                  </Link>
                </li>
                <li>
                  <Link href="/pengaturan/download" className="text-teal-700 font-bold">
                    Download
                  </Link>
                </li>
              </ul>
            </nav>

            <main className="container mx-auto p-4 md:p-6 mt-4">
              <div className="mb-5">
                <h2 className="text-lg md:text-xl font-bold text-slate-800 flex items-center gap-2">
                  <FontAwesomeIcon icon={faBoxArchive} className="text-teal-600" />
                  Dashboard Download
                </h2>
                <p className="text-xs md:text-sm text-slate-500 mt-1">
                  Unduh build frontend, build backend, dan backup database. Khusus SUPERADMIN.
                </p>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 md:gap-6">
                {/* FRONTEND */}
                <Card
                  icon={faBoxArchive}
                  title="Build Frontend"
                  subtitle="Arsip .next + public + konfigurasi, siap dijalankan di server."
                >
                  <div className="mb-3">
                    <InfoRow label="Build ID" value={feInfo?.buildId || "Belum ada build"} />
                    <InfoRow label="Waktu build" value={formatDateTime(feInfo?.buildTime)} />
                    <InfoRow
                      label="Ukuran .next"
                      value={feInfo ? `${feInfo.nextSizeText} (tanpa .next/cache saat diarsipkan)` : "-"}
                    />
                    <InfoRow label="Ukuran public" value={feInfo?.publicSizeText} />
                    <InfoRow label="Versi Next.js" value={feInfo?.nextVersion} />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      className="bg-teal-600 hover:bg-teal-700 text-white text-xs md:text-sm px-4 py-2 rounded flex items-center gap-2"
                      onClick={handleStartFeArchive}
                      disabled={feRunning}
                    >
                      {feRunning ? (
                        <>
                          <FontAwesomeIcon icon={faCircleNotch} spin /> Memproses...
                        </>
                      ) : (
                        <>
                          <FontAwesomeIcon icon={faRotate} /> Buat Arsip Build
                        </>
                      )}
                    </Button>
                    <Button
                      className="bg-slate-700 hover:bg-slate-800 text-white text-xs md:text-sm px-4 py-2 rounded flex items-center gap-2"
                      onClick={() => loadFeInfo()}
                      disabled={feRunning}
                    >
                      <FontAwesomeIcon icon={faRotate} /> Muat Ulang Info
                    </Button>
                  </div>

                  <ProgressBox job={feJob} />

                  <div className="mt-5">
                    <h4 className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                      <FontAwesomeIcon icon={faClockRotateLeft} className="text-slate-400" />
                      Riwayat Arsip
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="min-w-full text-xs md:text-sm">
                        <thead>
                          <tr className="text-left text-slate-500 border-b border-slate-200">
                            <th className="py-2 pr-3">Nama File</th>
                            <th className="py-2 pr-3">Ukuran</th>
                            <th className="py-2 pr-3">Dibuat</th>
                            <th className="py-2">Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {feInfo?.archives?.length ? (
                            feInfo.archives.map((item) => (
                              <tr key={item.fileName} className="border-b border-slate-100">
                                <td className="py-2 pr-3 break-all">{item.fileName}</td>
                                <td className="py-2 pr-3 whitespace-nowrap">{item.sizeText}</td>
                                <td className="py-2 pr-3 whitespace-nowrap">
                                  {formatDateTime(item.createdAt)}
                                </td>
                                <td className="py-2">
                                  <div className="flex items-center gap-3">
                                    <button
                                      type="button"
                                      className="text-teal-700 hover:text-teal-900 font-semibold flex items-center gap-1"
                                      onClick={() => handleDownloadFe(item.fileName)}
                                    >
                                      <FontAwesomeIcon icon={faDownload} /> Unduh
                                    </button>
                                    <button
                                      type="button"
                                      className="text-red-600 hover:text-red-800 font-semibold flex items-center gap-1"
                                      onClick={() => handleDeleteFe(item.fileName)}
                                    >
                                      <FontAwesomeIcon icon={faTrash} /> Hapus
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={4} className="py-3 text-slate-500">
                                Belum ada arsip build.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </Card>

                {/* BACKEND */}
                <Card
                  icon={faServer}
                  title="Build Backend"
                  subtitle="File .jar Spring Boot yang sedang dipakai server."
                >
                  <div className="mb-3">
                    <InfoRow label="Nama file" value={beInfo?.fileName} />
                    <InfoRow label="Ukuran" value={beInfo?.sizeText} />
                    <InfoRow label="Terakhir dibuild" value={formatDateTime(beInfo?.lastModified)} />
                    <InfoRow label="Lokasi" value={beInfo?.path} />
                  </div>

                  <Button
                    className="bg-teal-600 hover:bg-teal-700 text-white text-xs md:text-sm px-4 py-2 rounded flex items-center gap-2"
                    onClick={handleDownloadBe}
                    disabled={beBusy || !beInfo?.available}
                  >
                    {beBusy ? (
                      <>
                        <FontAwesomeIcon icon={faCircleNotch} spin /> Menyiapkan...
                      </>
                    ) : (
                      <>
                        <FontAwesomeIcon icon={faDownload} /> Unduh .jar
                      </>
                    )}
                  </Button>

                  {!beInfo?.available && (
                    <p className="mt-3 text-xs text-amber-600">
                      File .jar belum tersedia di server. Build backend terlebih dahulu.
                    </p>
                  )}

                  <div className="mt-4 rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
                    <p className="font-semibold text-slate-700 mb-1">Cara menjalankan di server</p>
                    <pre className="whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed">
{`# letakkan di /opt/springboot/sanduka-be/target
systemctl restart sanduka-be
systemctl status sanduka-be`}
                    </pre>
                  </div>
                </Card>

                {/* DATABASE */}
                <Card
                  icon={faDatabase}
                  title="Backup Database"
                  subtitle="Setiap klik membuat dump baru (mysqldump + gzip) dan menyimpan riwayatnya."
                >
                  <div className="flex flex-wrap gap-2">
                    <Button
                      className="bg-teal-600 hover:bg-teal-700 text-white text-xs md:text-sm px-4 py-2 rounded flex items-center gap-2"
                      onClick={handleStartDbBackup}
                      disabled={dbRunning}
                    >
                      {dbRunning ? (
                        <>
                          <FontAwesomeIcon icon={faCircleNotch} spin /> Memproses...
                        </>
                      ) : (
                        <>
                          <FontAwesomeIcon icon={faDatabase} /> Buat Backup Baru
                        </>
                      )}
                    </Button>
                    <Button
                      className="bg-slate-700 hover:bg-slate-800 text-white text-xs md:text-sm px-4 py-2 rounded flex items-center gap-2"
                      onClick={() => loadDbHistory()}
                      disabled={dbRunning}
                    >
                      <FontAwesomeIcon icon={faRotate} /> Muat Ulang Riwayat
                    </Button>
                  </div>

                  <p className="mt-3 text-xs text-slate-500">
                    Proses berjalan di server (bukan di browser). Ukuran database ±2,3 GB, jadi dump
                    bisa memakan waktu beberapa menit.
                  </p>

                  <ProgressBox job={dbJob} />

                  <div className="mt-5">
                    <h4 className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                      <FontAwesomeIcon icon={faClockRotateLeft} className="text-slate-400" />
                      Riwayat Backup
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="min-w-full text-xs md:text-sm">
                        <thead>
                          <tr className="text-left text-slate-500 border-b border-slate-200">
                            <th className="py-2 pr-3">Nama File</th>
                            <th className="py-2 pr-3">Ukuran</th>
                            <th className="py-2 pr-3">Dibuat</th>
                            <th className="py-2">Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dbHistory.length ? (
                            dbHistory.map((item) => (
                              <tr key={item.fileName} className="border-b border-slate-100">
                                <td className="py-2 pr-3">
                                  <div className="break-all">{item.fileName}</div>
                                  {item.sha256 && (
                                    <div className="text-[10px] text-slate-400 font-mono break-all">
                                      {item.sha256.slice(0, 24)}...
                                    </div>
                                  )}
                                </td>
                                <td className="py-2 pr-3 whitespace-nowrap">{item.sizeText}</td>
                                <td className="py-2 pr-3 whitespace-nowrap">
                                  {formatDateTime(item.createdAt)}
                                </td>
                                <td className="py-2">
                                  <div className="flex items-center gap-3">
                                    <button
                                      type="button"
                                      className="text-teal-700 hover:text-teal-900 font-semibold flex items-center gap-1"
                                      onClick={() => handleDownloadDb(item.fileName)}
                                    >
                                      <FontAwesomeIcon icon={faDownload} /> Unduh
                                    </button>
                                    <button
                                      type="button"
                                      className="text-red-600 hover:text-red-800 font-semibold flex items-center gap-1"
                                      onClick={() => handleDeleteDb(item.fileName)}
                                    >
                                      <FontAwesomeIcon icon={faTrash} /> Hapus
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={4} className="py-3 text-slate-500">
                                Belum ada backup database.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </Card>

                {/* PETUNJUK */}
                <Card
                  icon={faShieldHalved}
                  title="Catatan Keamanan"
                  subtitle="Halaman ini membuka akses ke kode build dan seluruh isi database."
                >
                  <ul className="text-sm text-slate-600 space-y-2 list-disc pl-5">
                    <li>
                      Setiap permintaan diverifikasi ulang ke backend menggunakan token login dan
                      wajib ber-role <span className="font-semibold">SUPERADMIN</span>.
                    </li>
                    <li>
                      Tautan unduhan memakai tiket acak berumur 15 menit, sehingga URL file tidak
                      bisa ditebak atau dibagikan permanen.
                    </li>
                    <li>
                      File backup database berisi data pribadi anggota. Simpan di tempat aman dan
                      hapus dari server bila tidak diperlukan lagi.
                    </li>
                    <li>
                      Menu ini tidak muncul untuk role lain di sidebar, dan akses langsung ke URL
                      tetap ditolak oleh server.
                    </li>
                  </ul>
                </Card>
              </div>
            </main>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Page;
