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
      onKeyDown={onClick ? (e) => e.key === "Enter" && onClick() : undefined}
      className={`stat-card ${onClick ? "cursor-pointer group" : ""}`}
    >
      <div className="flex items-center justify-between">
        <div className={`w-10 h-10 rounded-xl ${bgClass} flex items-center justify-center`}>
          <Icon className={colorClass} size={20} />
        </div>
        {onClick && (
          <ArrowRight size={15} className="text-white/25 group-hover:text-primary-400 transition" />
        )}
      </div>
      <p className="text-2xl font-extrabold text-white mt-2">{value}</p>
      <p className="text-xs font-semibold text-white/80">{label}</p>
      {subtitle && <p className="text-[11px] text-white/45">{subtitle}</p>}
    </div>
  );
}
