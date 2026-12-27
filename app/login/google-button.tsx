"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function GoogleButton({ next }: { next: string }) {
  const [pending, setPending] = useState(false);
  async function signIn() {
    setPending(true);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        queryParams: { prompt: "select_account" },
      },
    });
    if (error) {
      setPending(false);
      toast.error("Tidak bisa membuka halaman login Google. Coba lagi.");
    }
  }
  return (
    <Button variant="outline" size="lg" className="mt-8 w-full" pending={pending} onClick={signIn}>
      {!pending && (
        <svg viewBox="0 0 24 24" aria-hidden className="!size-5">
          <path fill="#4285F4" d="M23.500 12.270c0-.79-.07-1.540-.19-2.270H12v4.510h6.470c-.29 1.480-1.140 2.730-2.400 3.580v3h3.860c2.260-2.090 3.570-5.170 3.570-8.820z" />
          <path fill="#34A853" d="M12 24c3.240 0 5.950-1.080 7.930-2.910l-3.860-3c-1.080.72-2.450 1.160-4.070 1.160-3.130 0-5.780-2.110-6.730-4.960H1.290v3.090C3.260 21.300 7.310 24 12 24z" />
          <path fill="#FBBC05" d="M5.270 14.290a7.200 7.200 0 0 1 0-4.580V6.620H1.290a12 12 0 0 0 0 10.760l3.980-3.090z" />
          <path fill="#EA4335" d="M12 4.750c1.770 0 3.350.61 4.600 1.800l3.420-3.420C17.950 1.190 15.240 0 12 0 7.310 0 3.260 2.700 1.290 6.620l3.980 3.090C6.220 6.860 8.870 4.750 12 4.750z" />
        </svg>
      )}
      Lanjutkan dengan Google
    </Button>
  );
}
