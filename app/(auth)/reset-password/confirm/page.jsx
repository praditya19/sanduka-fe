"use client";
import React, { Suspense, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@radix-ui/react-label";
import { LoaderIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import GlobalApi from "@/app/_utils/GlobalApi";

// Halaman target link reset di email: /reset-password/confirm?token=...&email=...
function ConfirmResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [email] = useState(searchParams.get("email") || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loader, setLoader] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const passwordValid = (p) =>
    p.length >= 12 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p) && /[^A-Za-z0-9\s]/.test(p) && !/\s/.test(p);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!passwordValid(newPassword)) {
      return setError("Password baru minimal 12 karakter dan harus kombinasi huruf besar, huruf kecil, angka, dan simbol (tanpa spasi).");
    }
    if (newPassword !== confirmPassword) return setError("Konfirmasi password tidak sama.");
    setLoader(true);
    try {
      await GlobalApi.confirmResetPassword({
        token: searchParams.get("token") || "",
        email,
        newPassword,
      });
      setSuccess("Password berhasil diubah. Silakan login dengan password baru Anda.");
      setTimeout(() => router.push("/sign-in"), 1500);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Link reset tidak valid atau sudah kedaluwarsa.");
    } finally {
      setLoader(false);
    }
  };

  const field =
    "mt-1.5 p-3 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 w-full transition";
  const labelCls = "block text-xs font-semibold uppercase tracking-wider text-slate-700";

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-8">
      <form onSubmit={onSubmit}
        className="flex flex-col p-8 sm:p-10 bg-white border border-slate-200/90 rounded-3xl shadow-sm w-full max-w-md sm:max-w-lg">
        <h2 className="font-bold text-2xl text-slate-800 tracking-tight text-center">Atur Ulang Password</h2>
        {email && <p className="text-slate-500 mt-2 text-center text-xs sm:text-sm">Akun: {email}</p>}
        {success && (
          <p className="mt-4 text-teal-800 text-xs font-medium text-center bg-teal-50 border border-teal-200 py-2 px-3 rounded-xl">{success}</p>
        )}
        {error && (
          <p className="mt-4 text-rose-500 text-xs font-medium text-center bg-rose-50 border border-rose-200 py-2 px-3 rounded-xl">{error}</p>
        )}
        <div className="w-full mt-6 space-y-5">
          <div>
            <Label htmlFor="newPassword" className={labelCls}>Password Baru (min. 12 karakter, kombinasi huruf+angka+simbol)</Label>
            <Input id="newPassword" type="password" autoComplete="new-password" placeholder="********"
              value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={field} />
          </div>
          <div>
            <Label htmlFor="confirmPassword" className={labelCls}>Konfirmasi Password Baru</Label>
            <Input id="confirmPassword" type="password" autoComplete="new-password" placeholder="********"
              value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={field} />
          </div>
        </div>
        <Button type="submit" disabled={loader}
          className="w-full mt-6 py-3 bg-gradient-to-r from-teal-700 to-emerald-700 hover:from-teal-800 hover:to-emerald-800 text-white font-medium text-sm rounded-xl shadow-xs transition flex justify-center items-center cursor-pointer">
          {loader ? <LoaderIcon className="animate-spin mr-2" /> : "Simpan Password Baru"}
        </Button>
      </form>
    </div>
  );
}

export default function ConfirmResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ConfirmResetPasswordForm />
    </Suspense>
  );
}
