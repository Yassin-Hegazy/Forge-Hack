import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center">
      <span className="rounded-full border border-ink bg-white px-3 py-1 font-mono text-xs text-muted">
        404 • Room Not Found
      </span>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-ink">
        This practice room doesn&apos;t exist.
      </h1>
      <p className="mt-2 text-sm text-muted">
        Pick one of the 5 real-life situations from the ActAKT gym lobby to
        start a new session.
      </p>
      <Link
        href="/"
        className="pop-btn pop-btn-primary mt-6 px-5 py-2.5 text-sm"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to ActAKT Lobby
      </Link>
    </main>
  );
}
