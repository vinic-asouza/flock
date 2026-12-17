'use client';

import { ReactNode, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/main/Sidebar';
import { MobileShellBar } from '@/components/main/MobileShellBar';
import { AppAlertStrip } from '@/components/main/AppAlertStrip';
import { Footer } from '@/components/main/Footer';
import { useAuth } from '@/context/AuthContext';
import { ChurchSelectionGate } from '@/components/auth/ChurchSelectionGate';
import { SessionInitError } from '@/components/auth/SessionInitError';
import { PageLoadingState } from '@/components/ui/PageLoadingState';
import { NavigationFeedbackProvider } from '@/context/NavigationFeedbackContext';
import { MemberLimitProvider } from '@/context/MemberLimitContext';
import { PendingRegistrationsProvider } from '@/context/PendingRegistrationsContext';

interface MainLayoutProps {
  children: ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  const { isLoading, isAuthenticated, churchSelectionRequired, authInitFailed, retryAuth } = useAuth();
  const router = useRouter();

  // ACHADO 16: redirecionar para /login se o usuário não estiver autenticado.
  useEffect(() => {
    if (!isLoading && !isAuthenticated && !churchSelectionRequired && !authInitFailed) {
      router.push('/login');
    }
  }, [isLoading, isAuthenticated, churchSelectionRequired, authInitFailed, router]);

  if (authInitFailed && !isLoading) {
    return (
      <SessionInitError
        variant="session"
        isAuthenticated={isAuthenticated}
        onRetry={() => {
          void retryAuth();
        }}
      />
    );
  }

  if (isLoading) {
    return <PageLoadingState variant="fullScreen" />;
  }

  if (!isAuthenticated && !churchSelectionRequired) {
    return null;
  }

  if (churchSelectionRequired) {
    return <ChurchSelectionGate>{null}</ChurchSelectionGate>;
  }

  return (
    <ChurchSelectionGate>
      <MemberLimitProvider>
        <PendingRegistrationsProvider>
        <div className="h-screen h-dvh bg-app flex flex-col overflow-hidden">
          <MobileShellBar />
          <div className="flex flex-1 min-h-0">
            <Sidebar />
            <main className="flex-1 overflow-y-auto overflow-x-hidden pb-[env(safe-area-inset-bottom)]">
              <div className="min-h-full flex flex-col">
                <AppAlertStrip />
                <div className="flex-1 p-4 sm:p-6 md:p-10">
                  <NavigationFeedbackProvider>{children}</NavigationFeedbackProvider>
                </div>
                <Footer />
              </div>
            </main>
          </div>
        </div>
        </PendingRegistrationsProvider>
      </MemberLimitProvider>
    </ChurchSelectionGate>
  );
}
