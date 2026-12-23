"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { takeRememberedPage } from "@/lib/afterLogin";

// Once someone has logged in (or signed up), take them back to the page that asked them to
export default function AfterLoginReturn() {
  const { user } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!user || pathname === "/login" || pathname === "/signup") return;
    const back = takeRememberedPage();
    if (back && back !== pathname) router.replace(back);
  }, [user, pathname, router]);

  return null;
}