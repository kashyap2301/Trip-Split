"use client";

import { Button, Card } from "../components";

type GlobalErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  return (
    <html lang="en">
      <body className="bg-bg text-ink">
        <main className="min-h-screen bg-bg px-6 py-12 text-ink">
          <Card className="mx-auto max-w-md text-center">
            <h1 className="text-xl font-semibold">Something went wrong</h1>
            <p className="mt-2 break-words text-sm text-ink/65">{error.message || "Please try again."}</p>
            <Button className="mt-6 w-full" onClick={reset}>
              Try again
            </Button>
          </Card>
        </main>
      </body>
    </html>
  );
}
