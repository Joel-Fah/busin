import { Suspense } from "react";

import { OfflineBanner } from "@/components/student/OfflineBanner";
import { PushBinder } from "@/components/student/PushBinder";
import { SessionOwner } from "@/components/student/SessionOwner";
import { TabBar } from "@/components/student/TabBar";
import { getStudentCopy } from "@/lib/i18n/server";
import { requireStudent } from "@/lib/student/session";

// Everything here depends on who is signed in.
export const instant = false;

export default function TabsLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-bg" aria-busy="true" />}>
      <Tabs>{children}</Tabs>
    </Suspense>
  );
}

/** The four tabs of a verified student with their details in. Anyone else is sent to their gate first. */
async function Tabs({ children }: { children: React.ReactNode }) {
  const student = await requireStudent();
  const { locale, s } = await getStudentCopy();
  return (
    <>
      <SessionOwner userId={student.userId} />
      <PushBinder locale={locale} copy={s.push} />
      <OfflineBanner text={s.offline.banner} />
      {/* Its own boundary: a tab tapped while the page is still loading must not hide the tab bar with it. */}
      <Suspense fallback={<main className="min-h-dvh bg-bg" aria-busy="true" />}>{children}</Suspense>
      <TabBar copy={s.nav} userId={student.userId} />
    </>
  );
}
