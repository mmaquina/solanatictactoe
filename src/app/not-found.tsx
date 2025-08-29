import React from "react";

export default function NotFound() {
  return (
    <main className="min-h-[60dvh] grid place-items-center px-6">
      <section
        className="rounded-xl border border-gray-100 bg-white/80 shadow-sm p-6 text-center max-w-lg"
        role="alert"
        aria-live="assertive"
      >
        <h1 className="text-2xl font-semibold text-gray-900">404 – Page Not Found</h1>
        <p className="mt-2 text-gray-600">
          The page you’re looking for doesn’t exist.
        </p>
      </section>
    </main>
  );
}
