import {
  BarChart3,
  Brain,
  CircuitBoard,
  Cloud,
  Code2,
  Compass,
  Cpu,
  Database,
  Globe,
  Megaphone,
  Palette,
  PieChart,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  Wifi,
} from "lucide-react";

const ICON_MAP = {
  BarChart3,
  Globe,
  Brain,
  Code2,
  Database,
  ShieldCheck,
  Wifi,
  Compass,
  Megaphone,
  TrendingUp,
  PieChart,
  Smartphone,
  Palette,
  Cpu,
  CircuitBoard,
  Cloud,
};

export function DomainIcon({
  name,
  className = "h-6 w-6",
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name as keyof typeof ICON_MAP] || Globe;
  return <Icon className={className} />;
}
