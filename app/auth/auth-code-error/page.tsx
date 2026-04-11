"use client";

import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function AuthCodeErrorPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <Card className="max-w-md w-full rounded-2xl bg-white border border-gray-100 shadow-xl p-8 space-y-6">
        <div className="text-center space-y-3">
          <div className="flex justify-center mb-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50">
              <AlertTriangle className="h-6 w-6 text-red-500" />
            </div>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Authentication Error
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Something went wrong during sign-in. This can happen if the
            authentication link expired or was already used. Please try signing
            in again.
          </p>
        </div>

        <div className="space-y-3">
          <Button
            onClick={() => router.push("/login")}
            className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-500/20 transition-all duration-200"
          >
            Back to Sign In
          </Button>
        </div>

        <div className="text-center pt-2">
          <p className="text-xs text-gray-400">
            If this problem persists, please clear your browser cookies and try again.
          </p>
        </div>
      </Card>
    </div>
  );
}
