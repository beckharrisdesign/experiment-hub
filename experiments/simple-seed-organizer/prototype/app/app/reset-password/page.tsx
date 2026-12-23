"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Card,
  CardContent,
  Field,
  Input,
  Stack,
} from "@beckharrisdesign/mvds";
import { NarrowPage } from "@/components/NarrowPage";
import { updatePassword } from "@/lib/auth-actions";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirm) {
      setError("Those passwords don't match. Try again.");
      return;
    }

    setLoading(true);
    try {
      const { supabase } = await import("@/lib/supabase");
      if (!supabase)
        throw new Error(
          "I'm having trouble connecting right now. Try reloading the page.",
        );

      const { error: updateError } = await updatePassword(password, supabase);
      if (updateError) {
        setError(updateError);
        return;
      }
      setDone(true);
      setTimeout(() => router.replace("/"), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <NarrowPage
      title="Choose a new password"
      intro={
        done
          ? "Password updated! Redirecting you..."
          : "Enter your new password below."
      }
    >
      {!done && (
        <Card>
          <CardContent>
            <form onSubmit={handleSubmit}>
              <Stack gap={16}>
                <Field label="New password">
                  <Input
                    type="password"
                    size="lg"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                  />
                </Field>
                <Field label="Confirm password">
                  <Input
                    type="password"
                    size="lg"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Repeat your password"
                  />
                </Field>
                {error && (
                  <p role="alert" className="text-small text-destructive">
                    {error}
                  </p>
                )}
                <Button type="submit" size="lg" disabled={loading}>
                  {loading ? "Updating..." : "Update password"}
                </Button>
              </Stack>
            </form>
          </CardContent>
        </Card>
      )}
    </NarrowPage>
  );
}
