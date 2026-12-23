"use client";

import { useState } from "react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  Input,
  Stack,
} from "@beckharrisdesign/mvds";
import { trackSignUp, trackAdsSignUp } from "@/lib/analytics";

interface AuthFormProps {
  onSuccess: () => void;
  /** `h3` under a section heading, `h2` right under the page title. */
  headingLevel?: "h2" | "h3";
}

/**
 * Unified auth form: one experience for new and returning users.
 * Enter email + password → we try sign in first, then sign up if new.
 * No magic links (avoids email cap). No sign up vs sign in choice.
 *
 * @figma Vqr6VBy0O2D30LnymVIIC9:28:381
 */
export function AuthForm({
  onSuccess,
  headingLevel: Heading = "h2",
}: AuthFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      const { supabase } = await import("@/lib/supabase");
      if (!supabase)
        throw new Error(
          "I'm having trouble connecting right now. Try reloading the page.",
        );

      // Try sign in first (returning user)
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (!signInError) {
        onSuccess();
        return;
      }

      // Sign in failed - try sign up (new user)
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
      });
      if (signUpError) {
        // "User already registered" = returning user with wrong password
        if (signUpError.message.toLowerCase().includes("already registered")) {
          setError("Invalid email or password");
        } else {
          setError(
            "I couldn't create your account. Check your details and try again.",
          );
        }
        return;
      }

      // Sign up succeeded — fire conversion before checking session state
      trackSignUp();
      trackAdsSignUp();

      // Check if we have a session (or need email confirmation)
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session) {
        onSuccess();
      } else {
        setMessage("Check your email to confirm your account, then sign in.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Heading>Continue with email</Heading>
        </CardTitle>
        <CardDescription>
          Enter your email and password. New users are added automatically.
        </CardDescription>
      </CardHeader>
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
            <Field label="Password">
              <Input
                type="password"
                size="lg"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                autoComplete="current-password"
                placeholder="e.g. 8+ characters"
              />
            </Field>
            <Button asChild variant="link" className="w-fit px-0">
              <a href="/forgot-password">Forgot password?</a>
            </Button>
            {error && (
              <p role="alert" className="text-small text-destructive">
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="text-small">
                {message}
              </p>
            )}
            <Button type="submit" size="lg" disabled={loading}>
              {loading ? "Continuing..." : "Continue"}
            </Button>
          </Stack>
        </form>
      </CardContent>
    </Card>
  );
}
