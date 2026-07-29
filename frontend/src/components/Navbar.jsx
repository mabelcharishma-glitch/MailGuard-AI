import { NavLink, Link } from "react-router-dom";
import { Shield, Sun, Moon, ChartLineUp, UploadSimple, ClockCounterClockwise, Brain, EnvelopeSimple } from "@phosphor-icons/react";
import { useTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";

const links = [
  { to: "/", label: "Detector", icon: EnvelopeSimple, testId: "nav-detector" },
  { to: "/batch", label: "Batch", icon: UploadSimple, testId: "nav-batch" },
  { to: "/dashboard", label: "Dashboard", icon: ChartLineUp, testId: "nav-dashboard" },
  { to: "/history", label: "History", icon: ClockCounterClockwise, testId: "nav-history" },
  { to: "/insights", label: "Model Insights", icon: Brain, testId: "nav-insights" },
];

export default function Navbar() {
  const { theme, toggle } = useTheme();
  return (
    <header className="sticky top-0 z-50 backdrop-blur-xl bg-background/70 border-b border-border">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link to="/" data-testid="nav-logo" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 bg-foreground text-background flex items-center justify-center rounded-sm">
            <Shield weight="fill" size={18} />
          </div>
          <div className="flex flex-col leading-none">
            <span className="font-display font-black tracking-tight text-lg">MailGuard</span>
            <span className="font-mono text-[9px] uppercase text-muted-foreground tracking-widest mt-0.5">v1.0 · Enron corpus</span>
          </div>
        </Link>
        <nav className="hidden md:flex items-center gap-1">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === "/"}
              data-testid={l.testId}
              className={({ isActive }) =>
                `flex items-center gap-2 px-3.5 py-2 text-sm rounded-sm transition-colors ${
                  isActive
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent"
                }`
              }
            >
              <l.icon size={15} weight="regular" />
              {l.label}
            </NavLink>
          ))}
        </nav>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggle}
          data-testid="theme-toggle"
          className="rounded-sm"
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </Button>
      </div>
    </header>
  );
}
