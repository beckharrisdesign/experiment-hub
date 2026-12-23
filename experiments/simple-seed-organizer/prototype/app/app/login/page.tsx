"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@beckharrisdesign/mvds";
import { AuthForm } from "@/components/AuthForm";
import { NarrowPage } from "@/components/NarrowPage";
import { PageSpinner } from "@/components/PageSpinner";
import { useAuth } from "@/lib/auth-context";
import { useEffect } from "react";

export default function LoginPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user) {
      router.replace("/");
    }
  }, [user, loading, router]);

  if (loading) {
    return <PageSpinner />;
  }

  if (user) {
    return null;
  }

  return (
    <NarrowPage
      title="Sign in"
      intro="Enter your email and password to continue."
    >
      <AuthForm onSuccess={() => router.push("/")} />
      <Button asChild variant="link" className="w-fit px-0">
        <Link href="/">← Back to home</Link>
      </Button>
    </NarrowPage>
  );
}
