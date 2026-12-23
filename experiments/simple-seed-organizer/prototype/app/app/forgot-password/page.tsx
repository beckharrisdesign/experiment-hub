"use client";

import { useState } from "react";
import {
  Button,
  Card,
  CardContent,
  Field,
  Input,
  Stack,
} from "@beckharrisdesign/mvds";
import { NarrowPage } from "@/components/NarrowPage";
import { requestPasswordReset } from "@/lib/auth-actions";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { supabase } = await import("@/lib/supabase");
      if (!supabase)
        throw new Error(
          "I'm having trouble connecting right now. Try reloading the page.",
        );

      const { error: resetError } = await requestPasswordReset(email, supabase);
      if (resetError) {
        setError(resetError);
        return;
      }
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <NarrowPage
      title="Reset your password"
      intro={
        submitted
          ? "Check your email for a reset link."
          : "Enter your email and we'll send you a link."
      }
    >
      {!submitted && (
        <Card>
          <CardContent>
            <form onSubmit={handleSubmit}>
              <Stack gap={16}>
                <Field label="Email">
                  <Input
                    type="email"
                    size="lg"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                  />
                </Field>
                {error && (
                  <p role="alert" className="text-small text-destructive">
                    {error}
                  </p>
                )}
                <Button type="submit" size="lg" disabled={loading}>
                  {loading ? "Sending..." : "Send reset link"}
                </Button>
              </Stack>
            </form>
          </CardContent>
        </Card>
      )}
      <Button asChild variant="link" className="w-fit px-0">
        <a href="/login">Back to sign in</a>
      </Button>
    </NarrowPage>
  );
}
