import React from 'react';
import { User } from 'firebase/auth';
import {
  Activity,
  HardDrive,
  ExternalLink,
  LogOut,
  Menu,
  Layers,
  RefreshCw,
  Smartphone,
  Monitor,
  Database,
  CheckCircle2,
} from 'lucide-react';

interface TopGlobalHeaderProps {
  user: User | null;
  isAuthenticated: boolean;
  isLoggingIn: boolean;
  onLogin: () => void;
  onLogout: () => void;
  isAdminModeActive?: boolean;
  onToggleAdminViewMode?: () => void;
  onToggleSidebar?: () => void;
  isSidebarCollapsed?: boolean;
  onRefreshPublicData?: () => Promise<void> | void;
  isRefreshingPublicData?: boolean;
  refreshProgress?: number;
  refreshStatusText?: string;
  viewDeviceMode?: 'desktop' | 'mobile';
  onChangeViewDeviceMode?: (mode: 'desktop' | 'mobile') => void;
}

export const TopGlobalHeader: React.FC<TopGlobalHeaderProps> = ({
  user,
  isAuthenticated,
  isLoggingIn,
  onLogin,
  onLogout,
  isAdminModeActive = false,
  onToggleAdminViewMode,
  onToggleSidebar,
  isSidebarCollapsed = false,
  onRefreshPublicData,
  isRefreshingPublicData = false,
  refreshProgress = 0,
  refreshStatusText = '',
  viewDeviceMode = 'desktop',
  onChangeViewDeviceMode,
}) => {
  const isMobileView = viewDeviceMode === 'mobile';
  const clampedPct = Math.min(100, Math.max(0, Math.round(refreshProgress)));
  const currentFolderStep =
    clampedPct < 20
      ? '1/5'
      : clampedPct < 42
        ? '2/5'
        : clampedPct < 64
          ? '3/5'
          : clampedPct < 84
            ? '4/5'
            : '5/5';

  return (
    <header className={`sticky top-0 z-30 w-full max-w-full overflow-x-clip bg-slate-950/90 backdrop-blur-xl border-b border-cyan-500/20 shadow-[0_4px_25px_rgba(6,182,212,0.06)] transition-colors ${isMobileView ? 'px-2 py-2' : 'px-3 sm:px-5 py-2.5'}`}>
      <div
        className={`max-w-[1920px] mx-auto ${
          isMobileView
            ? 'flex flex-col gap-1.5'
            : 'flex flex-wrap sm:flex-nowrap items-center justify-between gap-3'
        }`}
      >
        <div
          className={`flex items-center justify-between gap-1.5 ${
            isMobileView ? 'w-full flex-wrap' : 'contents'
          }`}
        >
          {/* Left Section: Sidebar Toggle & Quick Identity Emblem */}
          <div className={`flex items-center shrink-0 min-w-0 ${isMobileView ? 'gap-1.5' : 'gap-2.5'}`}>
            {onToggleSidebar && (
              <button
                type="button"
                onClick={onToggleSidebar}
                title={isSidebarCollapsed ? 'Expand sidebar' : 'Minimize sidebar'}
                className={`${isMobileView ? 'p-1 rounded-lg' : 'p-1.5 rounded-xl'} text-slate-400 hover:text-cyan-300 hover:bg-slate-900 border border-slate-800 hover:border-cyan-500/40 transition-all cursor-pointer`}
              >
                <Menu className={isMobileView ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
              </button>
            )}

            <div className="flex items-center gap-1.5 min-w-0">
              <div className={`${isMobileView ? 'w-6 h-6 rounded-lg' : 'w-8 h-8 rounded-xl'} bg-gradient-to-br from-cyan-500 to-blue-600 text-white flex items-center justify-center font-black text-xs shadow-[0_0_15px_rgba(6,182,212,0.4)] border border-cyan-400/30 shrink-0`}>
                <Activity className={isMobileView ? 'w-3.5 h-3.5 text-cyan-100' : 'w-4 h-4 text-cyan-100'} />
              </div>
              <div className={isMobileView ? 'hidden min-[420px]:block min-w-0' : 'hidden md:block'}>
                <div className={`${isMobileView ? 'text-[10px]' : 'text-[11px]'} font-black tracking-wider text-cyan-400 flex items-center gap-1 font-mono truncate`}>
                  <span>PEA-Submarine</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                </div>
                <div className={`${isMobileView ? 'text-[9px]' : 'text-[10px]'} font-bold text-slate-300 leading-tight tracking-wide truncate`}>
                  Khanom – Samui
                </div>
              </div>
            </div>
          </div>

          {/* Center Section: Global Header Title (Strictly Top Center on Desktop, Full Row below on Mobile) */}
          {!isMobileView && (
            <div className="text-center px-2 flex-1 min-w-0">
              <h1 className="text-xs sm:text-sm md:text-base font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-slate-100 via-cyan-100 to-slate-200 tracking-tight leading-tight truncate">
                Koh Samui DTS &amp; Power Monitoring Dashboard
              </h1>
              <p className="text-[10px] sm:text-[11px] font-medium text-cyan-400/80 leading-tight truncate font-mono">
                115 kV Submarine Cable Transmission Corridor (CK1 – CK4)
              </p>
            </div>
          )}

          {/* Right Section: Mobile/Desktop View Selector, Data Refresh, Auth & New Tab Controls */}
          <div className={`flex items-center flex-wrap justify-end max-w-full ${isMobileView ? 'gap-1 ml-auto' : 'gap-1.5 sm:gap-2 shrink-0'}`}>
            {/* Mobile View / Desktop View Selector Button (Top Right) */}
            {onChangeViewDeviceMode && (
              <div
                className={`inline-flex items-center bg-slate-900/95 p-0.5 rounded-lg sm:rounded-xl border border-cyan-500/30 shadow-[0_0_12px_rgba(6,182,212,0.15)] font-mono ${isMobileView ? 'text-[9px]' : 'text-[11px]'}`}
                title="Switch display arrangement between Desktop View and Mobile View"
              >
                <button
                  type="button"
                  onClick={() => onChangeViewDeviceMode('desktop')}
                  className={`inline-flex items-center gap-1 ${isMobileView ? 'px-1.5 py-0.5 rounded-md' : 'px-2 py-1 rounded-lg'} font-bold transition-all cursor-pointer ${
                    viewDeviceMode === 'desktop'
                      ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50 shadow-[0_0_10px_rgba(6,182,212,0.3)]'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                  title="Desktop View arrangement"
                >
                  <Monitor className={isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
                  <span>{isMobileView ? 'Desk' : 'Desktop'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeViewDeviceMode('mobile')}
                  className={`inline-flex items-center gap-1 ${isMobileView ? 'px-1.5 py-0.5 rounded-md' : 'px-2 py-1 rounded-lg'} font-bold transition-all cursor-pointer ${
                    viewDeviceMode === 'mobile'
                      ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50 shadow-[0_0_10px_rgba(6,182,212,0.3)]'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                  title="Mobile View arrangement"
                >
                  <Smartphone className={isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
                  <span>{isMobileView ? 'Mob' : 'Mobile'}</span>
                </button>
              </div>
            )}

            {/* Enhanced 5-Folder Public Data Refresh Button with 0-100% Progress & Folder Step Badge */}
            {onRefreshPublicData && (
              <button
                id="header-refresh-data-btn"
                type="button"
                onClick={onRefreshPublicData}
                disabled={isRefreshingPublicData}
                title="Fetch latest files from all 5 Shared Google Drive folders, save each database, and synchronize across Public Panels (2.1–2.6)"
                className={`relative overflow-hidden inline-flex items-center justify-center ${
                  isMobileView ? 'gap-1 px-2 py-1 rounded-lg text-[9px]' : 'gap-1.5 px-2.5 sm:px-3.5 py-1.5 min-w-[135px] sm:min-w-[175px] rounded-xl text-xs'
                } font-bold font-mono text-emerald-100 bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 active:from-emerald-700 active:to-cyan-700 disabled:opacity-95 shadow-[0_0_18px_rgba(16,185,129,0.35)] border border-emerald-400/50 transition-all cursor-pointer`}
              >
                {/* SVG progress fill tracking 0 - 100% */}
                {isRefreshingPublicData && (
                  <svg
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                  >
                    <rect
                      x="0"
                      y="0"
                      width={clampedPct}
                      height="100"
                      className="fill-white/25 transition-all duration-200 ease-out"
                    />
                  </svg>
                )}
                <RefreshCw
                  className={`relative z-10 ${isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-emerald-100 shrink-0 ${
                    isRefreshingPublicData ? 'animate-spin' : ''
                  }`}
                />
                {!isMobileView ? (
                  <>
                    <span className="relative z-10 hidden sm:inline">
                      {isRefreshingPublicData
                        ? `SAVE & SYNC ${currentFolderStep} · ${clampedPct}%`
                        : 'REFRESH 5 DB FOLDERS'}
                    </span>
                    <span className="relative z-10 sm:hidden">
                      {isRefreshingPublicData ? `${currentFolderStep} ${clampedPct}%` : 'REFRESH DB'}
                    </span>
                  </>
                ) : (
                  <span className="relative z-10 text-[9px] whitespace-nowrap">
                    {isRefreshingPublicData ? `${currentFolderStep}·${clampedPct}%` : 'REFRESH DB'}
                  </span>
                )}
              </button>
            )}

            {/* Authenticated Admin Controls */}
            {isAuthenticated ? (
              <div className={`flex items-center ${isMobileView ? 'gap-1' : 'gap-1.5 sm:gap-2'}`}>
                {/* Admin Suite / Public Preview Toggle for Authenticated Admin */}
                {onToggleAdminViewMode && (
                  <button
                    type="button"
                    onClick={onToggleAdminViewMode}
                    className={`${
                      isMobileView ? 'inline-flex px-1.5 py-1 text-[9px] rounded-lg' : 'hidden sm:inline-flex px-2.5 py-1.5 text-xs rounded-xl'
                    } items-center gap-1 font-bold font-mono transition-all cursor-pointer border ${
                      isAdminModeActive
                        ? 'bg-cyan-950/70 text-cyan-300 border-cyan-500/40 shadow-[0_0_12px_rgba(6,182,212,0.25)] hover:bg-cyan-900/50'
                        : 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40 shadow-[0_0_12px_rgba(16,185,129,0.25)] hover:bg-emerald-900/50'
                    }`}
                    title="Switch between Admin Suite (Pages 1-9) and Public View"
                  >
                    <Layers className={isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
                    <span>{isMobileView ? (isAdminModeActive ? 'SUITE' : 'PUBLIC') : (isAdminModeActive ? 'ENGINEERING SUITE' : 'PUBLIC TELEMETRY')}</span>
                  </button>
                )}

                {/* Admin Profile Chip */}
                <div className={`flex items-center gap-1 bg-slate-900/90 border border-slate-800 ${isMobileView ? 'px-1.5 py-0.5 rounded-lg' : 'px-2 py-1 rounded-xl'}`}>
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Admin'}
                      className={`${isMobileView ? 'w-4 h-4' : 'w-5 h-5'} rounded-full ring-1 ring-cyan-500/50 shrink-0`}
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className={`${isMobileView ? 'w-4 h-4 text-[8px]' : 'w-5 h-5 text-[10px]'} rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 text-white flex items-center justify-center font-bold shrink-0`}>
                      {(user?.displayName || user?.email || 'A')[0].toUpperCase()}
                    </div>
                  )}
                  {!isMobileView && (
                    <span className="text-[11px] font-semibold text-slate-200 max-w-[100px] truncate hidden sm:inline-block">
                      {user?.displayName || 'Admin'}
                    </span>
                  )}
                  <span className={`${isMobileView ? 'px-1 py-0.5 text-[8px]' : 'px-1.5 py-0.5 text-[9px]'} rounded font-mono font-bold bg-cyan-950 text-cyan-400 border border-cyan-500/30 uppercase`}>
                    {isMobileView ? 'ADM' : 'OPS ADMIN'}
                  </span>
                </div>

                {/* Logout Button */}
                <button
                  type="button"
                  onClick={onLogout}
                  title="Sign out from Admin Session"
                  className={`${isMobileView ? 'p-1 rounded-lg' : 'p-1.5 rounded-xl'} text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 border border-slate-800 hover:border-rose-500/40 transition-colors cursor-pointer`}
                >
                  <LogOut className={isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
                </button>
              </div>
            ) : (
              /* Reduced Size Compact Login Button with Neon Cyan/Blue Gradient */
              <button
                id="header-login-btn"
                type="button"
                onClick={onLogin}
                disabled={isLoggingIn}
                title="Sign in with authorized Google Account to access Internal Suite (Pages 1–9)"
                className={`inline-flex items-center gap-1 ${
                  isMobileView ? 'px-2 py-1 text-[9px] rounded-lg' : 'px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs rounded-xl'
                } font-bold font-mono text-cyan-100 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 active:from-cyan-700 active:to-blue-700 disabled:opacity-50 shadow-[0_0_15px_rgba(6,182,212,0.3)] border border-cyan-400/40 transition-all cursor-pointer`}
              >
                <HardDrive className={isMobileView ? 'w-3 h-3 text-cyan-200' : 'w-3.5 h-3.5 text-cyan-200'} />
                <span>{isLoggingIn ? 'AUTH...' : isMobileView ? 'ADMIN' : 'ADMIN ACCESS'}</span>
              </button>
            )}

            {/* Reduced Size Open in New Tab Button */}
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              title="Open application in a fresh new browser tab"
              className={`${isMobileView ? 'p-1 rounded-lg' : 'p-1.5 rounded-xl'} text-slate-400 hover:text-cyan-300 hover:bg-slate-900 border border-slate-800 hover:border-cyan-500/40 transition-all cursor-pointer flex items-center justify-center shadow-xs`}
            >
              <ExternalLink className={isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
            </a>
          </div>
        </div>

        {/* Mobile View Title Banner */}
        {isMobileView && (
          <div className="text-center pt-1 border-t border-slate-800/80 px-1">
            <h1 className="text-[11px] font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-slate-100 via-cyan-100 to-slate-200 tracking-tight leading-tight truncate">
              Koh Samui DTS &amp; Power Monitoring Dashboard
            </h1>
            <p className="text-[9px] font-medium text-cyan-400/80 leading-tight font-mono mt-0.5 truncate">
              115 kV Submarine Cable Corridor (CK1 – CK4)
            </p>
          </div>
        )}
      </div>

      {/* Live 5-Folder Database Update Progress Strip (Appears while refreshing public databases) */}
      {isRefreshingPublicData && (
        <div className="max-w-[1920px] w-full mx-auto mt-2 pt-2 border-t border-emerald-500/30 animate-in fade-in duration-150">
          <div className={`flex flex-wrap items-center justify-between gap-1.5 font-mono mb-1.5 ${isMobileView ? 'text-[9px]' : 'text-[11px] gap-2'}`}>
            <div className="flex items-center gap-1.5 text-emerald-300 font-bold min-w-0 flex-1">
              <Database className="w-3.5 h-3.5 text-emerald-400 animate-pulse shrink-0" />
              <span className="shrink-0">
                {isMobileView ? `SYNC (${currentFolderStep}):` : `5-FOLDER SAVE & SYNCHRONIZE (${currentFolderStep}):`}
              </span>
              <span className="text-cyan-200 font-semibold truncate min-w-0 flex-1">
                {refreshStatusText || 'Fetching, parsing, and synchronizing all 5 Shared Google Drive folders across Panels 2.1–2.6...'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className={`${isMobileView ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5'} rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold tabular-nums`}>
                {clampedPct}%{isMobileView ? '' : ' COMPLETE'}
              </span>
            </div>
          </div>

          {/* 5-Folder Segmented Progress Bar */}
          <div className={`grid grid-cols-5 ${isMobileView ? 'gap-1' : 'gap-1.5'}`}>
            {[
              { id: 1, label: 'Folder 1: Peak Temp', shortLabel: 'F1', threshold: 20 },
              { id: 2, label: 'Folder 2: 4-Ckt Power', shortLabel: 'F2', threshold: 40 },
              { id: 3, label: 'Folder 3: 24-Hr Profile', shortLabel: 'F3', threshold: 60 },
              { id: 4, label: 'Folder 4: Op Condition', shortLabel: 'F4', threshold: 80 },
              { id: 5, label: 'Folder 5: Load Curve', shortLabel: 'F5', threshold: 100 },
            ].map((step) => {
              const prevThreshold = step.threshold - 20;
              const segPct =
                clampedPct >= step.threshold
                  ? 100
                  : clampedPct <= prevThreshold
                    ? 0
                    : Math.round(((clampedPct - prevThreshold) / 20) * 100);
              return (
                <div key={step.id} className={`bg-slate-900/90 border border-slate-800 rounded-lg ${isMobileView ? 'p-1' : 'p-1.5'}`}>
                  <div className={`flex items-center justify-between font-mono text-slate-300 mb-1 ${isMobileView ? 'text-[8px]' : 'text-[9px]'}`}>
                    <span className="truncate">{isMobileView ? step.shortLabel : step.label}</span>
                    <span className="text-emerald-400 font-bold flex items-center gap-0.5 shrink-0">
                      {segPct >= 100 && <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />}
                      {segPct}%
                    </span>
                  </div>
                  <svg
                    className="h-1 w-full rounded-full overflow-hidden bg-slate-800"
                    viewBox="0 0 100 4"
                    preserveAspectRatio="none"
                  >
                    <rect
                      x="0"
                      y="0"
                      width={segPct}
                      height="4"
                      className="fill-emerald-400 transition-all duration-150"
                    />
                  </svg>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
};
