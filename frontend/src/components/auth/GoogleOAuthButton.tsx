'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { authApi } from '@/lib/api/auth.api';
import { useAuthStore } from '@/lib/stores/auth.store';
import { toast } from '@/lib/stores/toast.store';
import { Button } from '@/components/ui/button';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void;
          prompt: () => void;
        };
      };
    };
  }
}

export function GoogleOAuthButton() {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const [isLoading, setIsLoading] = useState(false);
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_ENABLE_GOOGLE_AUTH || !clientId) {
      return;
    }

    if (document.querySelector('script[data-google-gsi]')) {
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.googleGsi = 'true';
    document.head.appendChild(script);
  }, [clientId]);

  const handleGoogleLogin = async () => {
    if (!clientId) {
      toast.warning('Google OAuth is not configured for this environment.');
      return;
    }

    if (!window.google?.accounts?.id) {
      toast.warning('Google Identity Services is not available yet. Try again in a moment.');
      return;
    }

    setIsLoading(true);

    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: async ({ credential }) => {
        try {
          const result = await authApi.loginWithGoogle(credential);
          if (!result?.user || !result?.accessToken) {
            throw new Error('Google auth payload is incomplete');
          }
          setSession(result.user, result.accessToken);
          toast.success('Signed in with Google.');
          router.push('/dashboard');
        } catch {
          toast.error('Google sign-in is not available yet for this backend.');
        } finally {
          setIsLoading(false);
        }
      },
    });

    window.google.accounts.id.prompt();
  };

  return (
    <Button type="button" variant="outline" fullWidth onClick={() => void handleGoogleLogin()} loading={isLoading}>
      Continue with Google
    </Button>
  );
}
