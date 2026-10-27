import {
  Home, Stethoscope, BookOpen, Wrench, MapPin, Phone, Users, HeartPulse, Brain,
  Calculator, CheckSquare, ShieldCheck, Activity, Pill, TrendingUp, Dices,
  FileText, Layers, Tag, GraduationCap, Sparkles, Zap, Clock, UserRound,
  Building2, Coins, Headphones, Info, HelpCircle, Star, Gift, Calendar,
  ShoppingBag, ClipboardList, FlaskConical, HandHeart, Car, Utensils, BedDouble,
} from 'lucide-react';
import type { ComponentType } from 'react';

/**
 * مجموعه آیکون‌های مجاز برای آیتم‌های منو.
 * نام هر آیکون در دیتابیس به‌صورت رشته ذخیره می‌شود و در فرانت‌اند با همین نگاشت به
 * کامپوننت واقعی lucide تبدیل می‌گردد؛ بنابراین ذخیره‌ی نام نامعتبر باعث خطا نمی‌شود.
 */
export const MENU_ICON_MAP: Record<string, ComponentType<{ size?: number | string; className?: string; strokeWidth?: number }>> = {
  Home, Stethoscope, BookOpen, Wrench, MapPin, Phone, Users, HeartPulse, Brain,
  Calculator, CheckSquare, ShieldCheck, Activity, Pill, TrendingUp, Dices,
  FileText, Layers, Tag, GraduationCap, Sparkles, Zap, Clock, UserRound,
  Building2, Coins, Headphones, Info, HelpCircle, Star, Gift, Calendar,
  ShoppingBag, ClipboardList, FlaskConical, HandHeart, Car, Utensils, BedDouble,
};

export const MENU_ICON_NAMES = Object.keys(MENU_ICON_MAP);

/** تبدیل نام آیکون ذخیره‌شده به کامپوننت؛ در صورت نامعتبر بودن، null برمی‌گرداند. */
export function resolveMenuIcon(name?: string | null) {
  if (!name) return null;
  return MENU_ICON_MAP[name] ?? null;
}
