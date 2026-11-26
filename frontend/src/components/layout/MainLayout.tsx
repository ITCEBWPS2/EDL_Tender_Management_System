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
          <main className="flex-1 overflow-y-auto relative app-background-cover" style={APP_BACKGROUND_STYLE}>
            {/* Page content */}
            <div className="relative px-3 sm:px-5 lg:px-[28px] py-2.5 sm:py-3.5 lg:py-[20px] min-h-full">
              <div className="w-full max-w-[1370px] mx-auto animate-in fade-in duration-300">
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
