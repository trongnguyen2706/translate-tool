"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useEffect, useRef, useState } from "react";
import { BookOpen, BookOpenCheck, Languages, LoaderCircle, Menu, PanelLeft, Plus, Settings, LogOut, X, Clock3, Layers3, Moon, Sun } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { PendingLinkIndicator } from "@/components/pending-link-indicator";
import { usePreferences } from "@/components/preferences-provider";

export type Translation = { id: string; source_text: string; translated_text: string; direction: "en-vi" | "vi-en" | "en-en"; created_at: string };
export const TranslationHistory = createContext<Translation[]>([]);

type Props = { children: React.ReactNode; email: string };

export function AppShell({ children, email }: Props) {
  const pathname = usePathname();
  const { t, theme, setTheme } = usePreferences();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [history, setHistory] = useState<Translation[]>([]);

  useEffect(() => {
    let request = 0;
    async function loadHistory() {
      const current = ++request;
      try {
        const response = await fetch("/api/translations", { cache: "no-store" });
        if (response.ok) {
          const { items } = await response.json();
          if (current === request) setHistory(items ?? []);
        }
      } catch { /* The main page still works when history cannot load. */ }
    }
    loadHistory();
    window.addEventListener("translations-updated", loadHistory);
    return () => window.removeEventListener("translations-updated", loadHistory);
  }, []);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await createSupabaseBrowserClient().auth.signOut();
      router.replace("/login");
      router.refresh();
    } catch { setSigningOut(false); }
  }

  const nav = [
    { href: "/", label: t("Dịch", "Translate"), icon: Plus },
    { href: "/library", label: t("Kho từ", "Library"), icon: BookOpen },
    { href: "/daily-words", label: t("Từ vựng hôm nay", "Today's words"), icon: BookOpenCheck },
    { href: "/flashcards", label: "Flashcards", icon: Layers3 },
    { href: "/settings", label: t("Cài đặt", "Settings"), icon: Settings }
  ];
  return <div className="app-layout midnight">
    <header className="site-header">
      <Link className="wordmark" href="/" onClick={() => window.dispatchEvent(new Event("new-chat"))}>Phrasebook</Link>
      <nav aria-label={t("Điều hướng chính", "Main navigation")}>
        {nav.slice(0, 4).map(({ href, label }) => <Link key={href} href={href}
          aria-current={pathname === href ? "page" : undefined}
          onClick={() => { if (href === "/") window.dispatchEvent(new Event("new-chat")); }}>
          {label}<PendingLinkIndicator />
        </Link>)}
      </nav>
      <div className="header-tools">
        <Link href="/settings" aria-label={t("Cài đặt", "Settings")}><Settings size={21} /></Link>
        <button onClick={() => drawer.current?.showModal()} aria-label={t("Menu và lịch sử", "Menu and history")}><Menu size={22} /></button>
      </div>
    </header>
    <dialog ref={drawer} className="workspace-drawer" data-collapsed={collapsed}
      aria-label={t("Menu và lịch sử", "Menu and history")}
      onClick={event => { if (event.target === drawer.current) drawer.current.close(); }}>
      <aside className="sidebar sidebar-open">
      <div className="brand-row">
        <Link href="/" className="brand" onClick={() => drawer.current?.close()}>
          <span className="brand-mark"><Languages size={20} strokeWidth={2.1} /></span>
          <span>Phrasebook</span><PendingLinkIndicator />
        </Link>
        <button className="icon-button sidebar-toggle" onClick={() => setCollapsed(!collapsed)}
          aria-expanded={!collapsed} aria-label={collapsed ? t("Mở rộng menu", "Expand sidebar") : t("Thu gọn menu", "Collapse sidebar")}>
          <PanelLeft size={18} />
        </button>
        <button className="icon-button" onClick={() => drawer.current?.close()} aria-label={t("Đóng menu", "Close menu")}><X size={20} /></button>
      </div>
      <div className="sidebar-section-title">{t("Không gian học", "Workspace")}</div>
      <nav className="side-nav" aria-label={t("Điều hướng chính", "Main navigation")}>
        {nav.map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-label={label} title={label} aria-current={pathname === href ? "page" : undefined} onClick={() => { drawer.current?.close(); if (href === "/") window.dispatchEvent(new Event("new-chat")); }} className={`nav-link ${pathname === href ? "active" : ""}`}>
          <Icon size={18} strokeWidth={1.8} /><span>{label}</span><PendingLinkIndicator />
        </Link>)}
      </nav>
      <div className="history-nav">
        <div className="section-label"><Clock3 size={15} /> {t("Lịch sử đã lưu", "Saved history")}</div>
        {history.length ? history.slice(0, 30).map((item) => <Link key={item.id} href={`/?history=${item.id}`} className="history-link" onClick={() => drawer.current?.close()} title={item.source_text}><span>{item.source_text}</span><PendingLinkIndicator /></Link>) : <p className="history-empty">{t("Chưa có bản dịch đã lưu.", "No saved translations yet.")}</p>}
      </div>
      <div className="sidebar-bottom">
        <button className="nav-link theme-toggle" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={theme === "dark" ? t("Chuyển sang giao diện sáng", "Switch to light appearance") : t("Chuyển sang giao diện tối", "Switch to dark appearance")}>
          {theme === "dark" ? <Sun size={18} strokeWidth={1.8} /> : <Moon size={18} strokeWidth={1.8} />}
          <span>{theme === "dark" ? t("Giao diện sáng", "Light appearance") : t("Giao diện tối", "Dark appearance")}</span>
        </button>
        <div className="account-line" title={email}><span className="avatar">{email.slice(0, 1).toUpperCase()}</span><span className="account-email">{email}</span></div>
        <button className="nav-link signout" aria-label={t("Đăng xuất", "Sign out")} onClick={signOut} disabled={signingOut}>{signingOut ? <LoaderCircle size={18} className="spin" /> : <LogOut size={18} strokeWidth={1.8} />}<span>{signingOut ? t("Đang đăng xuất…", "Signing out…") : t("Đăng xuất", "Sign out")}</span></button>
      </div>
      </aside>
    </dialog>
    <TranslationHistory.Provider value={history}>
      <div className="main-column">{children}</div>
    </TranslationHistory.Provider>
  </div>;
}
