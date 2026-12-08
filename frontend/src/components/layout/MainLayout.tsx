import React, { useState } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { IdleTimer } from '../auth/IdleTimer';
import { APP_BACKGROUND_STYLE } from '../../config/background';
import { ErrorBoundary } from '../shared/ErrorBoundary';

interface MainLayoutProps {
  children: React.ReactNode;
}

export function MainLayout({
  children
}: MainLayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <IdleTimer timeoutMinutes={15}>
      <div className="flex h-[100dvh] bg-slate-50 overflow-hidden">
        <Sidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />

        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <Header onMenuClick={() => setIsSidebarOpen(true)} />

          {/* main: overflow-y-auto creates the scroll context; background-attachment:fixed
              makes the image stay put relative to the viewport even as content scrolls */}
          <main className="flex-1 overflow-y-auto [scrollbar-gutter:stable_both-edges] relative bg-[#3a0a10]">
            <div
              aria-hidden="true"
              className="fixed inset-0 z-0 pointer-events-none app-background-cover"
              style={APP_BACKGROUND_STYLE}
            />
            {/* Page content */}
            <div className="relative z-10 p-[10px] min-[1100px]:p-[14px] min-[1600px]:p-[16px]">
              <div className="w-full min-w-0 animate-in fade-in duration-300">
                <ErrorBoundary>
                  {children}
                </ErrorBoundary>
              </div>
            </div>
          </main>
        </div>
      </div>
    </IdleTimer>
  );
}
