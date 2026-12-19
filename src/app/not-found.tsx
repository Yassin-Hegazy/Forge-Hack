import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center">
      <span className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 font-mono text-xs text-zinc-400">
        404 • Room Not Found
      </span>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-50">
        This practice room doesn&apos;t exist.
      </h1>
      <p className="mt-2 text-sm text-zinc-400">
        Pick one of the 5 real-life situations from the ActAKT gym lobby to
        start a new session.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to ActAKT Lobby
      </Link>
    </main>
  );
}
