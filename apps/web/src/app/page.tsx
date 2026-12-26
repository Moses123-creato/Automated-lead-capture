"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getToken } from "@/lib/auth";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    router.replace(getToken() ? "/dashboard" : "/login");
  }, [router]);

  return (
    <main
      aria-busy="true"
      aria-label="Redirecting"
      className="min-h-dvh bg-[#04060B]"
    />
  );
}
