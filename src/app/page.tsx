import { headers } from "next/headers";
import { CalendarDays, Globe2, Infinity as Loop, Mail } from "lucide-react";
import { getAuth } from "@/auth";
import { formatAccountDate } from "@/time-zone";
import { AuthForm, SignOut } from "./auth-form";
import { Landscape } from "./landscape";

async function getSession() {
  const requestHeaders = await headers();
  return getAuth().api.getSession({ headers: requestHeaders });
}

function Account({ user }: { user: NonNullable<Awaited<ReturnType<typeof getSession>>>["user"] }) {
  return (
    <section className="content">
      <h1>Your account</h1>
      <dl>
        <dt><Mail />Email</dt><dd>{user.email}</dd>
        <dt><Globe2 />Account time zone</dt><dd>{user.timeZone}</dd>
        <dt><CalendarDays />Today</dt><dd>{formatAccountDate(new Date(), user.timeZone)}</dd>
      </dl>
      <SignOut />
    </section>
  );
}

export default async function Home() {
  const session = await getSession();
  return (
    <main>
      <div className="panel">
        <header>
          <div className="brand"><Loop aria-hidden="true" /> EnLoop</div>
          <p>Plan once.<br />Practice daily.</p>
          <Landscape />
        </header>
        {session ? <Account user={session.user} /> : <AuthForm />}
      </div>
    </main>
  );
}
