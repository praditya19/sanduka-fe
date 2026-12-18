"use client";
import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  FaPlus,
  FaFileInvoiceDollar,
  FaPrint,
  FaChartLine,
  FaBook,
  FaUniversity,
  FaTags,
  FaReceipt
} from "react-icons/fa";
import Link from "next/link";

const QuickActions = () => {
  const [role, setRole] = useState(null);

  useEffect(() => {
    setRole(sessionStorage.getItem("role"));
  }, []);

  const baseActions = [
    {
      title: "Data Keuangan",
      subtitle: "Update besaran & target",
      icon: <FaPlus />,
      color: "bg-emerald-500",
      href: "/keuangan-new/input",
    },
    {
      title: "Tagihan",
      subtitle: "Input Keuangan Cabang",
      icon: <FaTags />,
      color: "bg-violet-500",
      href: "/keuangan-new/tagihan",
    },
  ];

  const superAdminActions = [
    {
      title: "Data Keuangan",
      subtitle: "Update besaran & target",
      icon: <FaPlus />,
      color: "bg-emerald-500",
      href: "/keuangan-new/input",
    },
    {
      title: "Kas Sanduka",
      subtitle: "Buku Kas Sanduka",
      icon: <FaBook />,
      color: "bg-emerald-500",
      href: "/keuangan-new/sanduka",
    },
    {
      title: "Kas Organisasi",
      subtitle: "Buku Kas Umum",
      icon: <FaUniversity />,
      color: "bg-blue-500",
      href: "/keuangan-new/organisasi",
    },
    {
      title: "Tagihan",
      subtitle: "Input Keuangan Cabang",
      icon: <FaTags />,
      color: "bg-violet-500",
      href: "/keuangan-new/tagihan",
    },
    {
      title: "Kwitansi",
      subtitle: "Cetak Tanda Terima",
      icon: <FaReceipt />,
      color: "bg-rose-500",
      href: "/keuangan-new/kwitansi",
    },
    {
      title: "Laporan Keuangan Sanduka",
      subtitle: "Cetak & Export PDF",
      icon: <FaPrint />,
      color: "bg-purple-500",
      href: "/keuangan-new/laporan",
    },
    {
      title: "Laporan Keuangan Organisasi",
      subtitle: "Laporan keuangan organisasi",
      icon: <FaFileInvoiceDollar />,
      color: "bg-indigo-500",
      href: "/keuangan-new/laporan-organisasi",
    },
    {
      title: "Analisis Tren",
      subtitle: "Statistik mendalam",
      icon: <FaChartLine />,
      color: "bg-orange-500",
      href: "/keuangan-new/analisis-tren",
    },
  ];

  const isAdminOrSuperAdmin = role === "SUPERADMIN" || role === "ADMIN";
  const actions = role === "SUPERADMIN" ? superAdminActions : isAdminOrSuperAdmin ? baseActions : [];

  if (!isAdminOrSuperAdmin) return null;

  return (
    <div className="mb-6 md:mb-8">
      <h2 className="text-xs sm:text-sm font-bold text-slate-700 mb-3 sm:mb-4 tracking-wider uppercase">Akses Cepat</h2>
      <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${role === "SUPERADMIN" ? "sm:grid-cols-3 lg:grid-cols-4" : "max-w-md"}`}>
        {actions.map((action, index) => (
          <Link href={action.href} key={index} className="h-full">
            <motion.div
              whileHover={{ y: -5 }}
              whileTap={{ scale: 0.95 }}
              className="p-3 sm:p-4 bg-white rounded-2xl sm:rounded-3xl shadow-sm border border-slate-200 flex flex-col items-center text-center group transition-all hover:shadow-xl hover:border-slate-300 h-full"
            >
              <div className={`p-3 sm:p-4 ${action.color} text-white rounded-2xl mb-2.5 sm:mb-3 text-base sm:text-lg shadow-lg shadow-slate-200 group-hover:scale-110 transition-transform`}>
                {action.icon}
              </div>
              <h3 className="font-bold text-slate-900 text-xs sm:text-sm leading-snug">{action.title}</h3>
              <p className="text-xs text-slate-600 mt-1 font-medium leading-snug">{action.subtitle}</p>
            </motion.div>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default QuickActions;
