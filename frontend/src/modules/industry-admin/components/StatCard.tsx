import type { ComponentType } from "react";
import { ArrowRight } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  icon: ComponentType<{ className?: string; size?: number }>;
  colorClass?: string;
  bgClass?: string;
  onClick?: () => void;
}

export default function StatCard({
  label,
  value,
  subtitle,
  icon: Icon,
  colorClass = "text-primary-400",
  bgClass = "bg-primary-500/10",
  onClick,
}: StatCardProps) {
  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === "Enter" || e.key === " ") && onClick() : undefined}
      className={`stat-card border border-white/10 transition-all duration-200 ${
        onClick
          ? "cursor-pointer group hover:border-white/25 hover:-translate-y-0.5 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
          : "hover:border-white/20"
      }`}
    >
      <div className="flex items-center justify-between">
        <div className={`w-10 h-10 rounded-xl ${bgClass} border border-white/10 flex items-center justify-center transition-transform duration-200 group-hover:scale-105`}>
          <Icon className={colorClass} size={20} />
        </div>
        {onClick && (
          <ArrowRight size={15} className="text-white/25 group-hover:text-primary-400 group-hover:translate-x-0.5 transition-all" />
        )}
      </div>
      <p className="text-2xl font-extrabold text-white mt-2.5 tabular-nums tracking-tight">{value}</p>
      <p className="text-xs font-semibold text-white/85">{label}</p>
      {subtitle && <p className="text-[11px] text-white/50">{subtitle}</p>}
    </div>
  );
}
