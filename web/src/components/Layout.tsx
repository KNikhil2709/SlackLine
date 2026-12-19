import { Menu, Moon, Sun, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useI18n } from "../i18n";
import { Logo } from "./Logo";

function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">(() => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"));
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("slackline.theme", theme);
    } catch {
      /* ignore */
    }
  }, [theme]);
  return { theme, toggle: () => setTheme((x) => (x === "light" ? "dark" : "light")) };
}

const link = "rounded px-3 py-2 text-[0.98rem] font-medium no-underline hover:bg-fog";
const active = "underline decoration-[var(--amber)] decoration-[3px] underline-offset-[10px]";

export function Layout() {
  const { t, toggle: toggleLang } = useI18n();
  const { theme, toggle: toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  const nav = (
    <>
      <NavLink to="/how" className={({ isActive }) => `${link} ${isActive ? active : ""}`}>{t("nav.how")}</NavLink>
      <NavLink to="/demo" className={({ isActive }) => `${link} ${isActive ? active : ""}`}>{t("nav.demo")}</NavLink>
      <NavLink to="/trips" className={({ isActive }) => `${link} ${isActive ? active : ""}`}>{t("nav.trips")}</NavLink>
    </>
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-board focus:px-4 focus:py-2 focus:text-board-ink">Skip to content</a>
      <header className="border-b border-line">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-4 px-5">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">{nav}</nav>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={toggleLang} className="code h-11 rounded px-3 text-sm font-medium hover:bg-fog" lang={t("lang.toggle") === "English" ? "en" : "hi"}>
              {t("lang.toggle")}
            </button>
            <button type="button" onClick={toggleTheme} aria-label={t("theme.toggle")} className="grid h-11 w-11 place-items-center rounded hover:bg-fog">
              {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <Link to="/plan" className="btn btn-primary btn-small ml-1 hidden lg:inline-flex">{t("nav.cta")}</Link>
            <button type="button" className="grid h-11 w-11 place-items-center rounded hover:bg-fog md:hidden" aria-expanded={open} aria-controls="mobile-nav" aria-label={t("nav.menu")} onClick={() => setOpen((v) => !v)}>
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
        {open && (
          <nav id="mobile-nav" className="border-t border-line px-5 pb-5 pt-3 md:hidden" aria-label="Main">
            <div className="flex flex-col gap-1 text-lg [&_a]:py-3">{nav}</div>
            <Link to="/plan" className="btn btn-primary mt-3 w-full">{t("nav.cta")}</Link>
          </nav>
        )}
      </header>

      <main id="main" className="flex-1 page-in" key={loc.pathname}>
        <Outlet />
      </main>

      <footer className="mt-24 border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 md:grid-cols-[1.2fr_1fr] md:items-end">
          <div>
            <Logo />
            <p className="mt-4 max-w-[38rem] text-sm text-muted">{t("footer.note")}</p>
          </div>
          <p className="code text-xs text-muted md:text-right">{t("footer.built")}</p>
        </div>
      </footer>
    </div>
  );
}
