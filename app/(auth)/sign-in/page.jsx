"use client";
import React, { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import Link from "next/link";
import { LoaderIcon } from "lucide-react";
import GlobalApi from "@/app/_utils/GlobalApi";
import { Label } from "@radix-ui/react-label";
import ReCAPTCHA from "react-google-recaptcha";
import { useRouter } from "next/navigation";
import { useAuth } from "@/app/AuthContext";
import { AiOutlineEye, AiOutlineEyeInvisible } from "react-icons/ai";
import {
  FaTimesCircle,
  FaCheckCircle,
  FaExclamationCircle,
} from "react-icons/fa";
import ServerDown from "@/app/_components/ServerDown";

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
        className={`relative ${getBgColor()} rounded-lg p-6 sm:p-8 shadow-xl z-10 w-[90vw] max-w-sm text-center transform transition-all duration-300 ease-in-out`}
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

function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loader, setLoader] = useState(false);
  const [error, setError] = useState("");
  const [isVerified, setIsVerified] = useState(false);
  const [notification, setNotification] = useState(null);
  const [isServerDown, setIsServerDown] = useState(false);
  const [recaptchaToken, setRecaptchaToken] = useState("");
  const [isLocked, setIsLocked] = useState(false);
  const router = useRouter();
  const { setToken, setUserId } = useAuth();

  const onSignIn = async () => {
    setLoader(true);
    setError("");
    setIsLocked(false);
    try {
      if (!email || !password) {
        throw new Error("NPA/Email dan Tanggal Lahir/Password wajib diisi.");
      }

      let response;

      if (/^\d{10,11}$/.test(email)) {
        const dateRegex = /^\d{2}\d{2}\d{4}$/;
        if (!dateRegex.test(password)) {
          throw new Error("Tanggal lahir harus dalam format DDMMYYYY.");
        }

        const loginData = {
          npaPgri: email,
          tanggalLahir: password,
          recaptchaToken,
        };
        response = await GlobalApi.login(loginData);
      } else {
        if (password.length < 6) {
          throw new Error("Password harus minimal 6 karakter.");
        }

        const loginData = { email, password, recaptchaToken };
        response = await GlobalApi.loginAdmin(loginData);
      }

      // Login berhasil dengan token password sementara dari sistem:
      // jangan masuk ke dashboard - paksa ganti password terlebih dahulu.
      if (response.mustChangePassword) {
        sessionStorage.setItem("pendingResetEmail", response.email || email);
        setNotification({
          type: "success",
          message:
            "Anda login dengan token password sementara. Demi keamanan, silakan ganti password Anda terlebih dahulu.",
        });
        setTimeout(() => {
          router.push("/change-password");
        }, 1500);
        return;
      }

      setToken(response.token);
      sessionStorage.setItem("userId", response.id);
      sessionStorage.setItem("cabang", response.cabang);
      sessionStorage.setItem("nama", response.namaLengkap);
      sessionStorage.setItem("role", response.role);
      sessionStorage.setItem("email", response.email);
      sessionStorage.setItem("npa", response.npaPgri || "Tidak diketahui");
      sessionStorage.setItem(
        "unitKerja",
        response.unitKerja || "Tidak diketahui",
      );

      setNotification({
        type: "success",
        message: (
          <>
            Selamat Datang Di Sanduka, <br />
            <span className="font-bold">{response.namaLengkap}</span>
            <br />
            <span className="text-sm">Cabang: {response.cabang}</span>
          </>
        ),
      });

      setTimeout(() => {
        router.push("/home");
      }, 600);
    } catch (error) {
      console.error("Error:", error);

      if (
        error.statusCode === 524 ||
        error.response?.status === 524 ||
        error.status === 524
      ) {
        setIsServerDown(true);
        return;
      }

      const status = error.statusCode || error.response?.status;
      const msg = error.message || "";
      if (status === 423 || /terkunci|wajib reset/i.test(msg)) {
        setIsLocked(true);
      }
      setNotification({
        type: "error",
        message: isLocked || status === 423 || /terkunci|wajib reset/i.test(msg)
          ? msg
          : `Terjadi kesalahan saat login: ${
              msg || "Periksa kredensial Anda dan coba lagi"
            }`,
      });
    } finally {
      setLoader(false);
    }
  };

  function onChange(value) {
    setIsVerified(!!value);
    setRecaptchaToken(value || "");
  }

  const isNumericInput = /^[0-9]+$/.test(email);
  const isEmail = email.includes("@gmail.com");
  const isNPA = /^\d{10,11}$/.test(email);

  if (isServerDown) {
    return <ServerDown />;
  }

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-8">
      {notification && (
        <NotificationPopup
          type={notification.type}
          message={notification.message}
          onClose={() => setNotification(null)}
        />
      )}

      <div className="flex flex-col items-center justify-center p-5 sm:p-8 md:p-10 bg-white border border-slate-200/90 rounded-3xl shadow-sm w-full max-w-md sm:max-w-lg">
        <div className="p-2.5 sm:p-3 bg-teal-50/80 rounded-2xl border border-teal-100 mb-3 sm:mb-4 shadow-2xs">
          <Image src="/sanduka.png" width={80} height={80} alt="logo" className="object-contain w-16 h-16 sm:w-20 sm:h-20" />
        </div>
        <h2 className="font-bold text-xl sm:text-2xl text-slate-800 tracking-tight">Masuk ke Akun</h2>
        <h4 className="text-slate-500 mt-1.5 text-center text-xs sm:text-sm">
          Masukkan Email/NPA dan Password/Tanggal Lahir Anda untuk Masuk
        </h4>

        <div className="w-full mt-4 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs text-slate-700">
          <p className="font-semibold text-teal-800 mb-1">Informasi Login</p>
          <ul className="list-disc pl-4 space-y-0.5">
            <li>
              <span className="font-semibold">Admin:</span> gunakan Email dan
              Password.
            </li>
            <li>
              <span className="font-semibold">Anggota:</span> gunakan NPA dan
              Password, atau NPA dan Tanggal Lahir dengan format DDMMYYYY
              (contoh: 01011982).
            </li>
          </ul>
        </div>

        <div className="w-full mt-6">
          {error && <p className="text-rose-500 mb-4 text-xs font-medium text-center bg-rose-50 border border-rose-200 py-2 px-3 rounded-xl">{error}</p>}

          <div>
            <div className="mb-5">
              <Label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
                User / NPA / Email
              </Label>
              <Input
                id="email"
                autoComplete="username"
                placeholder="user@example.com atau 3320"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 p-3 text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 w-full transition"
              />
            </div>

            <div className="mb-5">
              <Label htmlFor="password" className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
                {isNumericInput ? "Tanggal Lahir" : "Password"}
              </Label>
              <div className="relative mt-1.5">
                <Input
                  id="password"
                  autoComplete={isNumericInput ? "off" : "current-password"}
                  placeholder={isNumericInput ? "01011982" : "********"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  type={
                    isNumericInput ? "text" : showPassword ? "text" : "password"
                  }
                  className="p-3 pr-11 text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 w-full transition"
                />
                {!isNumericInput && (
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center focus:outline-none"
                  >
                    {showPassword ? (
                      <AiOutlineEyeInvisible className="h-5 w-5 text-slate-500 hover:text-slate-700" />
                    ) : (
                      <AiOutlineEye className="h-5 w-5 text-slate-500 hover:text-slate-700" />
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="my-4 sm:my-5 flex justify-center w-full overflow-hidden">
            <div className="origin-top scale-[0.8] sm:scale-100">
              <ReCAPTCHA
                sitekey="6Lfcxy4qAAAAACy6hmLpVgTejZFZG3xGjn0xOVmd"
                onChange={onChange}
              />
            </div>
          </div>

          <Button
            onClick={onSignIn}
            disabled={!email || !password || loader || !isVerified}
            className="w-full mt-2 min-h-[48px] px-4 py-3 bg-gradient-to-r from-teal-700 to-emerald-700 hover:from-teal-800 hover:to-emerald-800 text-white font-medium text-base sm:text-sm rounded-xl shadow-xs transition flex justify-center items-center cursor-pointer"
          >
            {loader ? <LoaderIcon className="animate-spin mr-2" /> : "Masuk"}
          </Button>

          {isLocked && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 text-center">
              Akun terkunci karena 5x percobaan gagal. Reset password melalui email terdaftar
              atau hubungi admin/superadmin cabang Anda.
            </div>
          )}

          <p className="mt-4 text-xs text-center text-slate-600">
            Lupa password / akun terkunci?
            <Link
              href={`/reset-password${email && email.includes("@") ? `?email=${encodeURIComponent(email)}` : ""}`}
              className="text-teal-700 font-semibold ml-1 hover:underline"
            >
              Reset via Email
            </Link>
          </p>

          <p className="mt-5 text-xs text-center text-slate-600">
            Belum teregistrasi?
            <Link
              href={"/create-account/syarat-ketentuan"}
              className="text-teal-700 font-semibold ml-1 hover:underline"
            >
              Daftar Anggota Baru
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default SignIn;
// "use client";
// import React from "react";
// import Image from "next/image";
// import { FaTools } from "react-icons/fa";

// export default function MaintenancePage() {
//   return (
//     <div className="min-h-screen flex flex-col items-center justify-center bg-gray-100 text-center p-6">
//       <div className="bg-white shadow-lg rounded-2xl p-10 max-w-md w-full">
//         <div className="flex justify-center mb-6 animate-bounce">
//           <FaTools className="text-6xl text-yellow-500" />
//         </div>
//         <h1 className="text-2xl font-bold text-gray-800 mb-4">
//           Situs Sedang Dalam Perbaikan
//         </h1>
//         <p className="text-gray-600 mb-6">
//           Kami sedang melakukan perawatan sistem untuk meningkatkan layanan.
//           <br />
//           Silakan kembali lagi nanti.
//         </p>
//       </div>
//       <p className="mt-8 text-gray-500 text-sm">
//         &copy; {new Date().getFullYear()} Sanduka. Semua Hak Dilindungi.
//       </p>
//     </div>
//   );
// }
