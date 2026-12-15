"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bus01Icon, QrCodeIcon, Ticket03Icon, UserIcon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";

import { Icon } from "@/components/ui/Icon";
import { useSlidingIndicator } from "@/components/ui/useSlidingIndicator";
import type { StudentCopy } from "@/lib/i18n/student";
import { BUS_SEEN_EVENT, TRIP_STARTED_EVENT, hasNews, seenTrips } from "@/lib/student/bus-news";
import { SUBSCRIPTION_NEWS_EVENT, hasSubscriptionNews, markSubscriptionSeen, seenMark, subscriptionMark } from "@/lib/student/subscription-news";
import { browserClient } from "@/lib/supabase/browser";

type Tab = { href: string; label: string; name?: string; icon: IconSvgElement };

/**
 * Whether a trip runs that the student has not looked at on My bus, as the app's dot (bus_news.dart). Read when the app
 * opens, each time it comes back to the front and when a "trip started" notification arrives: one small read of the
 * running trips, only for a student who may follow buses.
 */
function useBusNews(): boolean {
  const [news, setNews] = useState(false);
  const running = useRef<string[]>([]);

  useEffect(() => {
    let stopped = false;
    const look = () => setNews(hasNews(running.current, seenTrips()));
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const supabase = browserClient();
        const { data: allowed } = await supabase.rpc("can_follow_buses");
        if (allowed !== true) {
          running.current = [];
        } else {
          const { data } = await supabase.from("trips").select("id").eq("status", "active").limit(20);
          running.current = (data ?? []).map((trip) => trip.id);
        }
      } catch {
        // Offline: no dot, and nothing to say about it.
        return;
      }
      if (!stopped) look();
    };
    void check();
    const onVisible = () => void check();
    const onStarted = () => void check();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(TRIP_STARTED_EVENT, onStarted);
    window.addEventListener(BUS_SEEN_EVENT, look);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(TRIP_STARTED_EVENT, onStarted);
      window.removeEventListener(BUS_SEEN_EVENT, look);
    };
  }, []);

  return news;
}

/**
 * Whether something about the student's subscriptions or installments changed since they last opened that tab, as the
 * app's dot. Followed live (Realtime, this student's rows only, RLS applies) while the page is in front and another tab is
 * open; read again when it comes back to the front and when a notification arrives. While the Subscription tab itself is
 * open everything counts as seen, and what changed there is seen too once they leave it.
 */
function useSubscriptionNews(userId: string, onTab: boolean): boolean {
  const [news, setNews] = useState(false);
  const left = useRef(false);

  useEffect(() => {
    const supabase = browserClient();
    let stopped = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const check = async () => {
      if (document.visibilityState !== "visible") return;
      const { data, error } = await supabase.from("subscriptions").select("id, status, parts:subscription_installments(seq, status)").eq("student_id", userId).order("created_at", { ascending: false }).limit(20);
      // Offline: the dot stays as it was.
      if (stopped || error || !data) return;
      const now = subscriptionMark(data);
      const seen = seenMark(userId);
      if (onTab || left.current || seen === null) markSubscriptionSeen(userId, now);
      setNews(!onTab && !left.current && hasSubscriptionNews(seen, now));
      left.current = false;
    };
    const open = async () => {
      if (onTab || channel) return;
      // The channel must carry the student's token, or RLS shows it nothing (see LiveSubscriptions).
      const { data } = await supabase.auth.getSession();
      if (stopped || channel || !data.session) return;
      await supabase.realtime.setAuth(data.session.access_token);
      if (stopped || channel || document.visibilityState !== "visible") return;
      channel = supabase
        .channel(`subscription-news:${userId}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "subscriptions", filter: `student_id=eq.${userId}` }, () => void check())
        .subscribe();
    };
    const close = () => {
      if (channel) void supabase.removeChannel(channel);
      channel = null;
    };
    const start = () => {
      void check();
      void open();
    };
    const onVisible = () => (document.visibilityState === "visible" ? start() : close());
    const onNews = () => void check();

    start();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(SUBSCRIPTION_NEWS_EVENT, onNews);
    return () => {
      stopped = true;
      if (onTab) left.current = true;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(SUBSCRIPTION_NEWS_EVENT, onNews);
      close();
    };
  }, [userId, onTab]);

  return news && !onTab;
}

/**
 * The student app's four tabs, as on the phone (Subscription, Code, My bus, Profile): a floating glass bar at the bottom,
 * the short label under each icon and the full name for screen readers. Pages opened from a tab (history, settings) keep
 * that tab lit.
 */
export function TabBar({ copy, userId }: { copy: StudentCopy["nav"]; userId: string }) {
  const pathname = usePathname();
  const tabs: Tab[] = [
    { href: "/app/subscription", label: copy.subscription, icon: Ticket03Icon },
    { href: "/app/code", label: copy.code, name: copy.codeFull, icon: QrCodeIcon },
    { href: "/app/bus", label: copy.bus, icon: Bus01Icon },
    { href: "/app/profile", label: copy.profile, icon: UserIcon },
  ];
  const active = tabs.find((tab) => pathname === tab.href || pathname.startsWith(`${tab.href}/`))?.href ?? (["/app/history", "/app/settings", "/app/streaks", "/app/legal"].some((page) => pathname.startsWith(page)) ? "/app/profile" : null);
  const { rowRef, indicatorRef } = useSlidingIndicator('[data-tab][aria-current="page"]', active);
  const busNews = useBusNews() && active !== "/app/bus";
  const subscriptionNews = useSubscriptionNews(userId, active === "/app/subscription");
  // What a lit tab says to a screen reader, beside its name.
  const newsOf: Record<string, { text: string; testId: string } | undefined> = {
    "/app/bus": busNews ? { text: copy.busNews, testId: "bus-news" } : undefined,
    "/app/subscription": subscriptionNews ? { text: copy.subscriptionNews, testId: "subscription-news" } : undefined,
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-3">
      <nav aria-label={copy.label} className="pointer-events-auto relative w-full max-w-md rounded-lg bg-glass shadow-float backdrop-blur-[18px]">
        <div ref={rowRef} className="relative grid grid-cols-4 gap-1 p-2">
          <span ref={indicatorRef} aria-hidden className="pointer-events-none absolute top-0 left-0 rounded-sm bg-[color-mix(in_srgb,var(--fg)_9%,transparent)] opacity-0" />
          {tabs.map((tab) => {
            const on = tab.href === active;
            const news = newsOf[tab.href];
            return (
              <Link
                key={tab.href}
                href={tab.href}
                data-tab
                aria-current={on ? "page" : undefined}
                aria-label={news ? `${tab.name ?? tab.label}, ${news.text}` : tab.name}
                className={
                  "relative flex flex-col items-center gap-1 rounded-sm px-2 py-2 text-xs font-semibold no-underline transition-colors duration-(--dur-fast) ease-soft focus-visible:outline-3 focus-visible:outline-focus " +
                  (on ? "text-fg" : "text-muted hover:text-fg")
                }
              >
                <span className="relative">
                  <Icon icon={tab.icon} size={22} />
                  {news ? <span aria-hidden data-testid={news.testId} className="absolute -top-0.5 -right-1 size-2.5 rounded-full bg-accent ring-2 ring-surface" /> : null}
                </span>
                <span aria-hidden={tab.name ? true : undefined}>{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
