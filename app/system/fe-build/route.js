import { NextResponse } from "next/server";
import { spawn, execFile } from "child_process";
import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import crypto from "crypto";
import { Readable } from "stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const APP_DIR = "/var/www/sanduka-fe";
const ARCHIVE_DIR = path.join(APP_DIR, "storage", "downloads");
const BACKEND_URL = process.env.SANDUKA_BACKEND_URL || "https://sb.pgrikabupatenjepara.com";
const ARCHIVE_PATTERN = /^sanduka-fe-build_\d{8}_\d{6}\.tar\.gz$/;
const TICKET_TTL_MS = 15 * 60 * 1000;
const MAX_JOBS = 10;

// State disimpan di module ini saja (satu route file = satu instance modul),
// sehingga tiket dan status job konsisten antar request.
const jobs = new Map();
const tickets = new Map();
let activeJobId = null;

function json(data, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function stamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return (
    date.getFullYear() +
    pad(date.getMonth() + 1) +
    pad(date.getDate()) +
    "_" +
    pad(date.getHours()) +
    pad(date.getMinutes()) +
    pad(date.getSeconds())
  );
}

function humanSize(bytes) {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(2)} ${units[unit]}`;
}

async function ensureArchiveDir() {
  await fsp.mkdir(ARCHIVE_DIR, { recursive: true });
}

function fileStat(filePath) {
  try {
    return fs.statSync(filePath);
  } catch (err) {
    return null;
  }
}

function safeSize(filePath) {
  const stat = fileStat(filePath);
  return stat ? stat.size : 0;
}

async function requireSuperadmin(request) {
  const auth = request.headers.get("authorization") || "";
  if (!auth.toLowerCase().startsWith("bearer ")) {
    return { error: json({ message: "Token tidak ditemukan. Silakan login ulang." }, 401) };
  }

  try {
    const res = await fetch(`${BACKEND_URL}/api/system/download/me`, {
      headers: { Authorization: auth },
      cache: "no-store",
    });
    if (res.status === 401) {
      return { error: json({ message: "Sesi login sudah berakhir. Silakan login ulang." }, 401) };
    }
    if (!res.ok) {
      return { error: json({ message: "Anda tidak memiliki akses ke dashboard download." }, 403) };
    }
    const data = await res.json();
    if (!data || data.role !== "SUPERADMIN") {
      return { error: json({ message: "Hanya SUPERADMIN yang dapat mengakses dashboard download." }, 403) };
    }
    return { user: data };
  } catch (err) {
    return { error: json({ message: `Gagal memverifikasi akses: ${err.message}` }, 502) };
  }
}

function duSize(target) {
  return new Promise((resolve) => {
    execFile("du", ["-sb", target], { cwd: APP_DIR, timeout: 15000 }, (err, stdout) => {
      if (err) {
        resolve(0);
        return;
      }
      const value = parseInt(String(stdout).trim().split(/\s+/)[0], 10);
      resolve(Number.isFinite(value) ? value : 0);
    });
  });
}

async function listArchives() {
  try {
    const entries = await fsp.readdir(ARCHIVE_DIR);
    const archives = [];
    for (const name of entries) {
      if (!ARCHIVE_PATTERN.test(name)) continue;
      const stat = fileStat(path.join(ARCHIVE_DIR, name));
      if (!stat || !stat.isFile()) continue;
      archives.push({
        fileName: name,
        sizeBytes: stat.size,
        sizeText: humanSize(stat.size),
        createdAt: stat.mtime.toISOString(),
      });
    }
    archives.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return archives;
  } catch (err) {
    return [];
  }
}

function jobView(job) {
  const archivePath = path.join(ARCHIVE_DIR, job.fileName);
  const currentSize = job.status === "RUNNING" ? safeSize(archivePath) : job.sizeBytes;
  return {
    jobId: job.id,
    status: job.status,
    message: job.message,
    fileName: job.fileName,
    sizeBytes: job.sizeBytes,
    sizeText: humanSize(job.sizeBytes),
    currentSizeBytes: currentSize,
    currentSizeText: humanSize(currentSize),
    error: job.error || null,
    startedAt: job.startedAt,
    finishedAt: job.finishedAt || null,
  };
}

function pruneJobs() {
  if (jobs.size <= MAX_JOBS) return;
  const sorted = [...jobs.values()].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));
  for (let i = MAX_JOBS; i < sorted.length; i += 1) {
    jobs.delete(sorted[i].id);
  }
}

async function buildInfo() {
  const buildIdPath = path.join(APP_DIR, ".next", "BUILD_ID");
  const buildIdStat = fileStat(buildIdPath);
  let buildId = null;
  if (buildIdStat) {
    try {
      buildId = (await fsp.readFile(buildIdPath, "utf8")).trim();
    } catch (err) {
      buildId = null;
    }
  }

  const [nextSize, publicSize] = await Promise.all([
    duSize(".next"),
    duSize("public"),
  ]);

  let nextVersion = null;
  try {
    const pkg = JSON.parse(await fsp.readFile(path.join(APP_DIR, "package.json"), "utf8"));
    nextVersion = pkg?.dependencies?.next || null;
  } catch (err) {
    nextVersion = null;
  }

  return {
    buildReady: Boolean(buildIdStat),
    buildId,
    buildTime: buildIdStat ? buildIdStat.mtime.toISOString() : null,
    nextSizeBytes: nextSize,
    nextSizeText: humanSize(nextSize),
    publicSizeBytes: publicSize,
    publicSizeText: humanSize(publicSize),
    nextVersion,
    archives: await listArchives(),
    running: activeJobId ? jobView(jobs.get(activeJobId)) : null,
  };
}

function startArchiveJob() {
  if (activeJobId) {
    const running = jobs.get(activeJobId);
    if (running && running.status === "RUNNING") {
      return running;
    }
  }

  const fileName = `sanduka-fe-build_${stamp()}.tar.gz`;
  const job = {
    id: crypto.randomUUID(),
    fileName,
    status: "RUNNING",
    message: "Mengarsipkan build frontend...",
    sizeBytes: 0,
    error: null,
    startedAt: new Date().toISOString(),
    finishedAt: null,
  };
  jobs.set(job.id, job);
  activeJobId = job.id;
  pruneJobs();

  const outPath = path.join(ARCHIVE_DIR, fileName);
  const args = [
    "-czf",
    outPath,
    "--exclude=.next/cache",
    ".next",
    "public",
    "package.json",
    "package-lock.json",
    "next.config.mjs",
  ];

  ensureArchiveDir()
    .then(() => {
      const child = spawn("tar", args, { cwd: APP_DIR });
      let stderr = "";
      child.stderr.on("data", (chunk) => {
        stderr += chunk.toString();
        if (stderr.length > 4000) stderr = stderr.slice(-4000);
      });
      child.on("error", (err) => {
        job.status = "FAILED";
        job.error = `Gagal menjalankan tar: ${err.message}`;
        job.message = "Pembuatan arsip gagal.";
        job.finishedAt = new Date().toISOString();
        activeJobId = null;
      });
      child.on("close", (code) => {
        if (code === 0) {
          const size = safeSize(outPath);
          job.sizeBytes = size;
          job.status = "SUCCESS";
          job.message = "Arsip build frontend selesai.";
        } else {
          job.status = "FAILED";
          job.error = stderr.trim() || `tar keluar dengan kode ${code}`;
          job.message = "Pembuatan arsip gagal.";
        }
        job.finishedAt = new Date().toISOString();
        activeJobId = null;
      });
    })
    .catch((err) => {
      job.status = "FAILED";
      job.error = err.message;
      job.message = "Pembuatan arsip gagal.";
      job.finishedAt = new Date().toISOString();
      activeJobId = null;
    });

  return job;
}

function createTicket(fileName) {
  const resolvedName = fileName || null;
  let target = null;

  if (resolvedName) {
    if (!ARCHIVE_PATTERN.test(resolvedName)) {
      return { error: "Nama arsip tidak valid." };
    }
    target = path.join(ARCHIVE_DIR, resolvedName);
    if (!fileStat(target)) {
      return { error: "Arsip tidak ditemukan." };
    }
  } else {
    const archives = fs.existsSync(ARCHIVE_DIR)
      ? fs
          .readdirSync(ARCHIVE_DIR)
          .filter((name) => ARCHIVE_PATTERN.test(name))
          .map((name) => ({ name, stat: fileStat(path.join(ARCHIVE_DIR, name)) }))
          .filter((item) => item.stat && item.stat.isFile())
          .sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs)
      : [];
    if (archives.length === 0) {
      return { error: "Belum ada arsip build. Buat arsip terlebih dahulu." };
    }
    target = path.join(ARCHIVE_DIR, archives[0].name);
  }

  const now = Date.now();
  for (const [id, ticket] of tickets) {
    if (now > ticket.expiresAt) tickets.delete(id);
  }

  const id = crypto.randomBytes(24).toString("hex");
  const stat = fileStat(target);
  tickets.set(id, { path: target, expiresAt: now + TICKET_TTL_MS, fileName: path.basename(target) });

  return {
    ticket: id,
    fileName: path.basename(target),
    sizeBytes: stat ? stat.size : 0,
    sizeText: humanSize(stat ? stat.size : 0),
    expiresAt: new Date(now + TICKET_TTL_MS).toISOString(),
    url: `/system/fe-build?action=download&ticket=${id}`,
  };
}

function streamDownload(ticketId) {
  const ticket = tickets.get(ticketId);
  if (!ticket) {
    return json({ message: "Tiket unduhan tidak valid." }, 404);
  }
  if (Date.now() > ticket.expiresAt) {
    tickets.delete(ticketId);
    return json({ message: "Tiket unduhan sudah kedaluwarsa. Silakan ulangi." }, 410);
  }
  const stat = fileStat(ticket.path);
  if (!stat || !stat.isFile()) {
    return json({ message: "Arsip tidak ditemukan di server." }, 404);
  }

  const nodeStream = fs.createReadStream(ticket.path);
  const webStream = Readable.toWeb(nodeStream);

  return new Response(webStream, {
    status: 200,
    headers: {
      "Content-Type": "application/gzip",
      "Content-Length": String(stat.size),
      "Content-Disposition": `attachment; filename="${ticket.fileName}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "info";

  if (action === "download") {
    return streamDownload(searchParams.get("ticket"));
  }

  const auth = await requireSuperadmin(request);
  if (auth.error) return auth.error;

  if (action === "info") {
    return json(await buildInfo());
  }

  if (action === "status") {
    const jobId = searchParams.get("jobId");
    const job = jobs.get(jobId);
    if (!job) {
      return json({ message: "Proses tidak ditemukan." }, 404);
    }
    return json(jobView(job));
  }

  if (action === "archives") {
    return json({ archives: await listArchives() });
  }

  return json({ message: "Aksi tidak dikenal." }, 400);
}

export async function POST(request) {
  const auth = await requireSuperadmin(request);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action");

  if (action === "start") {
    return json(jobView(startArchiveJob()));
  }

  if (action === "ticket") {
    let body = {};
    try {
      body = await request.json();
    } catch (err) {
      body = {};
    }
    const result = createTicket(body?.fileName);
    if (result.error) {
      return json({ message: result.error }, 400);
    }
    return json(result);
  }

  return json({ message: "Aksi tidak dikenal." }, 400);
}

export async function DELETE(request) {
  const auth = await requireSuperadmin(request);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const fileName = searchParams.get("fileName");

  if (!fileName || !ARCHIVE_PATTERN.test(fileName)) {
    return json({ message: "Nama arsip tidak valid." }, 400);
  }

  const target = path.join(ARCHIVE_DIR, fileName);
  if (!fileStat(target)) {
    return json({ message: "Arsip tidak ditemukan." }, 404);
  }

  try {
    await fsp.unlink(target);
  } catch (err) {
    return json({ message: `Gagal menghapus arsip: ${err.message}` }, 500);
  }

  return json({ deleted: true, fileName });
}
