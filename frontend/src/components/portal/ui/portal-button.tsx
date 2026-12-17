"use client";

import { cn } from "@/lib/utils";
import { motion, HTMLMotionProps } from "framer-motion";
import { Loader2 } from "lucide-react";
import { usePatientPortalSurface } from "../portal-frame";

interface PortalButtonProps extends HTMLMotionProps<"button"> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "calm";
  size?: "sm" | "md" | "lg" | "icon";
  isLoading?: boolean;
}

export function PortalButton({
  children,
  className,
  variant = "primary",
  size = "md",
  isLoading = false,
  disabled,
  ...props
}: PortalButtonProps) {
  const isPatientPortal = usePatientPortalSurface();
  // رنگ‌های `medical-*` فقط در پوستهٔ پرتال (portal.css) تعریف شده‌اند. در داشبورد
  // این کلاس‌ها وجود ندارند و پس‌زمینهٔ دکمه خالی می‌ماند و متن سفید نامرئی می‌شود؛
  // بنابراین برای محیط داشبورد از پالت teal استفاده می‌کنیم.
  const portalVariants = {
    primary: "bg-gradient-to-r from-medical-500 to-medical-600 text-white hover:from-medical-600 hover:to-medical-700 shadow-lg shadow-medical-500/30 border-none",
    secondary: "bg-white text-medical-700 hover:bg-medical-50 border border-medical-100 shadow-soft-sm",
    outline: "bg-transparent border-2 border-medical-200 text-medical-600 hover:border-medical-300 hover:bg-medical-50/50",
    ghost: "bg-transparent text-medical-600 hover:bg-medical-50",
    danger: "bg-red-50 text-red-600 hover:bg-red-100 border border-red-100",
    calm: "bg-calm-green-100 text-calm-green-600 hover:bg-calm-green-200 border border-calm-green-200",
  };
  const dashboardVariants = {
    primary: "bg-gradient-to-r from-teal-500 to-teal-600 text-white hover:from-teal-600 hover:to-teal-700 shadow-lg shadow-teal-500/30 border-none",
    secondary: "bg-white text-teal-700 hover:bg-teal-50 border border-teal-100 shadow-sm",
    outline: "bg-transparent border-2 border-teal-200 text-teal-700 hover:border-teal-300 hover:bg-teal-50/50",
    ghost: "bg-transparent text-teal-700 hover:bg-teal-50",
    danger: "bg-red-50 text-red-600 hover:bg-red-100 border border-red-100",
    calm: "bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200",
  };
  const variants = isPatientPortal ? portalVariants : dashboardVariants;

  const sizes = {
    sm: "h-10 px-4 text-sm rounded-xl",
    md: "h-12 px-6 text-base rounded-2xl", // Min 48px touch target
    lg: "h-14 px-8 text-lg rounded-3xl w-full",
    icon: "h-12 w-12 rounded-2xl flex items-center justify-center p-0",
  };

  return (
    <motion.button
      whileTap={isPatientPortal ? undefined : { scale: 0.97 }}
      whileHover={isPatientPortal ? undefined : { scale: 1.02, y: -1 }}
      data-portal-variant={variant}
      aria-busy={isLoading || undefined}
      disabled={disabled || isLoading}
      className={cn(
        "portal-button font-medium flex items-center justify-center gap-2 transition-all duration-300 relative overflow-hidden",
        "focus:outline-none focus:ring-4", // Softer focus ring
        isPatientPortal ? "focus:ring-medical-200/50" : "focus:ring-teal-200/50",
        "disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-y-0",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : children}
    </motion.button>
  );
}
