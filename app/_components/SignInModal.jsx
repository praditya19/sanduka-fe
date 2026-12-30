"use client";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import Link from "next/link";
import { LoaderIcon, X } from "lucide-react";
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
import { motion, AnimatePresence } from "framer-motion";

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
        <div className="fixed inset-0 flex items-center justify-center z-[60]">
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

export default function SignInModal({ open, onClose }) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loader, setLoader] = useState(false);
    const [error, setError] = useState("");
    const [isVerified, setIsVerified] = useState(false);
    const [notification, setNotification] = useState(null);
    const router = useRouter();
    const { setToken } = useAuth();
    const redirectTimer = useRef(null);

    // Reset form when modal closes
    useEffect(() => {
        if (!open) {
            setEmail("");
            setPassword("");
            setShowPassword(false);
            setError("");
            setIsVerified(false);
            setNotification(null);
            if (redirectTimer.current) {
                clearTimeout(redirectTimer.current);
                redirectTimer.current = null;
            }
        }
    }, [open]);

    useEffect(() => {
        return () => {
            if (redirectTimer.current) clearTimeout(redirectTimer.current);
        };
    }, []);

    // Close on Escape key
    useEffect(() => {
        const handleEsc = (e) => {
            if (e.key === "Escape") onClose();
        };
        if (open) {
            document.addEventListener("keydown", handleEsc);
            document.body.style.overflow = "hidden";
        }
        return () => {
            document.removeEventListener("keydown", handleEsc);
            document.body.style.overflow = "";
        };
    }, [open, onClose]);

    const onSignIn = async () => {
        setLoader(true);
        setError("");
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
                const loginData = { npaPgri: email, tanggalLahir: password };
                response = await GlobalApi.login(loginData);
            } else {
                if (password.length < 6) {
                    throw new Error("Password harus minimal 6 karakter.");
                }
                const loginData = { email, password };
                response = await GlobalApi.loginAdmin(loginData);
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
                response.unitKerja || "Tidak diketahui"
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

            redirectTimer.current = setTimeout(() => {
                onClose();
                router.push("/home");
            }, 600);
        } catch (error) {
            console.error("Error:", error);
            setNotification({
                type: "error",
                message: `Terjadi kesalahan saat login: ${error.message || "Periksa kredensial Anda dan coba lagi"
                    }`,
            });
        } finally {
            setLoader(false);
        }
    };

    function onChange(value) {
        setIsVerified(!!value);
    }

    const isNumericInput = /^[0-9]+$/.test(email);

    return (
        <AnimatePresence>
            {open && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                        onClick={onClose}
                    />

                    {/* Modal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 30 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 30 }}
                        transition={{ type: "spring", damping: 25, stiffness: 300 }}
                        className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-2xl max-h-[90dvh] overflow-y-auto overscroll-contain"
                    >
                        {/* Close button */}
                        <button
                            onClick={onClose}
                            className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 p-1.5 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                            aria-label="Tutup"
                        >
                            <X className="h-5 w-5" />
                        </button>

                        {/* Content */}
                        <div className="p-4 sm:p-8">
                            {notification && (
                                <NotificationPopup
                                    type={notification.type}
                                    message={notification.message}
                                    onClose={() => setNotification(null)}
                                />
                            )}

                            <div className="flex flex-col items-center">
                                <Image
                                    src="/sanduka.png"
                                    width={80}
                                    height={80}
                                    alt="logo"
                                    className="object-contain w-16 h-16 sm:w-20 sm:h-20"
                                />
                                <h2 className="font-bold text-lg sm:text-2xl mt-2 sm:mt-3">
                                    Masuk ke Akun
                                </h2>
                                <p className="text-gray-500 mt-1 text-center text-sm">
                                    Masukkan Email/NPA dan Password/Tanggal Lahir Anda untuk Masuk
                                </p>
                            </div>

                            <div className="mt-3 sm:mt-4 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2.5 sm:px-4 sm:py-3 text-xs text-gray-700">
                                <p className="font-semibold text-teal-800 mb-1">
                                    Informasi Login
                                </p>
                                <ul className="list-disc pl-4 space-y-0.5">
                                    <li>
                                        <span className="font-semibold">Admin:</span>{" "}
                                        gunakan Email dan Password.
                                    </li>
                                    <li>
                                        <span className="font-semibold">Anggota:</span>{" "}
                                        gunakan NPA dan Password, atau NPA dan
                                        Tanggal Lahir dengan format DDMMYYYY
                                        (contoh: 01011982).
                                    </li>
                                </ul>
                            </div>

                            <div className="mt-6 space-y-5">
                                {error && (
                                    <p className="text-red-500 text-center text-sm">{error}</p>
                                )}

                                <div>
                                    <Label htmlFor="modal-email" className="block text-sm">
                                        User
                                    </Label>
                                    <Input
                                        id="modal-email"
                                        placeholder="user@example.com atau 3320"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className="mt-1.5 sm:mt-2 p-3 text-base sm:text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500 w-full"
                                    />
                                </div>

                                <div>
                                    <Label htmlFor="modal-password" className="block text-sm">
                                        {isNumericInput ? "Tanggal Lahir" : "Password"}
                                    </Label>
                                    <div className="relative mt-1.5 sm:mt-2">
                                        <Input
                                            id="modal-password"
                                            placeholder={isNumericInput ? "01011982" : "********"}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            type={
                                                isNumericInput
                                                    ? "text"
                                                    : showPassword
                                                        ? "text"
                                                        : "password"
                                            }
                                            className="p-3 pr-11 text-base sm:text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500 w-full"
                                        />
                                        {!isNumericInput && (
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword(!showPassword)}
                                                aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center focus:outline-none"
                                            >
                                                {showPassword ? (
                                                    <AiOutlineEyeInvisible className="h-5 w-5 text-gray-500" />
                                                ) : (
                                                    <AiOutlineEye className="h-5 w-5 text-gray-500" />
                                                )}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="flex justify-center w-full overflow-hidden">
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
                                    className="w-full min-h-[48px] px-4 flex justify-center items-center bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-base sm:text-sm rounded-lg py-2.5 transition-all duration-200"
                                >
                                    {loader ? (
                                        <LoaderIcon className="animate-spin mr-2" />
                                    ) : (
                                        "Masuk"
                                    )}
                                </Button>

                                <p className="text-sm text-center text-gray-600">
                                    Belum teregistrasi?
                                    <Link
                                        href="/create-account/syarat-ketentuan"
                                        className="text-teal-600 ml-1 hover:underline font-medium"
                                        onClick={onClose}
                                    >
                                        Klik di sini untuk mendaftar Anggota
                                    </Link>
                                </p>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
