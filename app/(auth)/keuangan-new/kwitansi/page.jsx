"use client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import HeaderHome from "@/app/_components/HeaderHome";
import HeaderMobile from "@/app/_components/HeaderMobile";
import Sidebar from "@/app/_components/Sidebar";
import { useAuth } from "@/app/AuthContext";
import { Toaster } from "react-hot-toast";
import KwitansiForm from "./sections/KwitansiForm";

export default function KwitansiPage() {
  const [isMobile, setIsMobile] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { token } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!token) {
      router.push("/sign-in");
    }
  }, [token, router]);

  useEffect(() => {
    const sidebarState = localStorage.getItem("isSidebarOpen") === "true";
    setIsSidebarOpen(sidebarState);

    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleSidebar = () => {
    const newState = !isSidebarOpen;
    setIsSidebarOpen(newState);
    localStorage.setItem("isSidebarOpen", newState);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50/70 text-slate-800 pt-14">
      <Toaster position="top-right" />
      {isMobile ? (
        <HeaderMobile showBack={false} />
      ) : (
        <HeaderHome showBack={false} />
      )}

      <div className="flex-1">
        <Sidebar
          isSidebarOpen={isSidebarOpen}
          toggleSidebar={toggleSidebar}
        />

        <main
          className={`transition-all duration-300 ease-in-out ${
            isSidebarOpen ? "ml-64" : "ml-0"
          }`}
        >
          <div className="px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1536px] py-6 md:py-8">
            <KwitansiForm />
          </div>
        </main>
      </div>
    </div>
  );
}
