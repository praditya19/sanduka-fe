"use client";
import React, { Suspense, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@radix-ui/react-label";
import { LoaderIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import GlobalApi from "@/app/_utils/GlobalApi";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [loader, setLoader] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoader(true);
    setError("");
    setMessage("");
    try {
      if (!email.trim()) throw new Error("Email atau NPA wajib diisi.");
      await GlobalApi.resetPassword(email.trim());
      setMessage(
        "Jika email terdaftar dan aktif, token password sementara dari sistem telah dikirim ke email Anda. Silakan periksa kotak masuk (termasuk folder spam), lalu login dan ganti password Anda."
      );
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Gagal mengirim token reset. Coba lagi.");
    } finally {
      setLoader(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-8">
      <form
        onSubmit={onSubmit}
        className="flex flex-col p-8 sm:p-10 bg-white border border-slate-200/90 rounded-3xl shadow-sm w-full max-w-md sm:max-w-lg"
      >
        <h2 className="font-bold text-2xl text-slate-800 tracking-tight text-center">Reset Password</h2>
        <p className="text-slate-500 mt-2 text-center text-xs sm:text-sm">
          Masukkan email terdaftar Anda. Sistem akan mengirim token password sementara
          (kombinasi huruf, angka, dan simbol) ke email tersebut.
        </p>

        {message && (
          <p className="mt-4 text-teal-800 text-xs font-medium text-center bg-teal-50 border border-teal-200 py-2 px-3 rounded-xl">{message}</p>
        )}
        {error && (
          <p className="mt-4 text-rose-500 mb-4 text-xs font-medium text-center bg-rose-50 border border-rose-200 py-2 px-3 rounded-xl">{error}</p>
        )}

        <div className="w-full mt-6">
          <Label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
            Email / NPA Terdaftar
          </Label>
          <Input
            id="email"
            autoComplete="username"
            placeholder="user@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 p-3 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 w-full transition"
          />
        </div>

        <Button
          type="submit"
          disabled={!email || loader}
          className="w-full mt-5 py-3 bg-gradient-to-r from-teal-700 to-emerald-700 hover:from-teal-800 hover:to-emerald-800 text-white font-medium text-sm rounded-xl shadow-xs transition flex justify-center items-center cursor-pointer"
        >
          {loader ? <LoaderIcon className="animate-spin mr-2" /> : "Kirim Token ke Email"}
        </Button>

        <p className="mt-5 text-xs text-center text-slate-600">
          Sudah punya token dari email?
          <a href="/change-password" className="text-teal-700 font-semibold ml-1 hover:underline">
            Ganti Password Sekarang
          </a>
        </p>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}
