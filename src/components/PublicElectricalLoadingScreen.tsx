import React, { useState, useEffect, useRef } from 'react';
import {
  Zap,
  Thermometer,
  CheckCircle2,
  Database,
  Layers,
  ArrowRight,
  Radio,
  Clock,
  Loader2,
  Activity,
  FileSpreadsheet,
} from 'lucide-react';
import {
  getPanel1SourceInfo,
  getPanel2SourceInfo,
  getPanel3SourceInfo,
  getPanel4SourceInfo,
  getPanel5SourceInfo,
  subscribeToOrgDatabase,
  type DataPanelSourceInfo,
} from '../services/orgDatabaseStorage';

export interface PublicElectricalLoadingScreenProps {
  syncProgress: number; // 0..100 reported by syncAllPublicSharedTargetFolders across all 5 Shared Drive folders
  syncStatusText: string;
  isSyncComplete: boolean;
  onComplete: () => void;
}

export const PublicElectricalLoadingScreen: React.FC<PublicElectricalLoadingScreenProps> = ({
  syncProgress,
  syncStatusText,
  isSyncComplete,
  onComplete,
}) => {
  const [displayProgress, setDisplayProgress] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);
  const [, setDbTick] = useState<number>(0);
  const startTimeRef = useRef<number>(Date.now());
  const hasTriggeredCompleteRef = useRef<boolean>(false);
  const syncProgressRef = useRef<number>(syncProgress);
  const isSyncCompleteRef = useRef<boolean>(isSyncComplete);

  useEffect(() => {
    syncProgressRef.current = syncProgress;
  }, [syncProgress]);

  useEffect(() => {
    isSyncCompleteRef.current = isSyncComplete;
  }, [isSyncComplete]);

  useEffect(() => {
    return subscribeToOrgDatabase(() => {
      setDbTick((prev) => prev + 1);
    });
  }, []);

  const p1Info = getPanel1SourceInfo();
  const p2Info = getPanel2SourceInfo();
  const p3Info = getPanel3SourceInfo();
  const p4Info = getPanel4SourceInfo();
  const p5Info = getPanel5SourceInfo();

  const triggerCompleteTransition = () => {
    if (hasTriggeredCompleteRef.current) return;
    hasTriggeredCompleteRef.current = true;
    setIsFadingOut(true);
    setTimeout(() => {
      onComplete();
    }, 420);
  };

  // Drive smooth 0 -> 100% electrical charging curve aligned with real 5-folder Save & Sync progress
  useEffect(() => {
    let finishTimeout: ReturnType<typeof setTimeout> | null = null;

    const timer = setInterval(() => {
      const elapsedMs = Date.now() - startTimeRef.current;
      setElapsedSec(elapsedMs / 1000);

      const curSyncProgress = syncProgressRef.current;
      const curIsComplete = isSyncCompleteRef.current;

      setDisplayProgress((prev) => {
        // Wait until the full 5-folder Save & Synchronize finishes (safety ceiling: 240s)
        const canComplete = curIsComplete || elapsedMs >= 240000;

        if (prev >= 100 && canComplete) {
          clearInterval(timer);
          return 100;
        }

        // Smoothly follow actual syncProgress (allow only a gentle +3% buffer within the active step so progress stays accurate)
        const activeCeiling = Math.min(98, curSyncProgress + 3);
        const targetFromSync = canComplete
          ? 100
          : Math.max(curSyncProgress, Math.min(activeCeiling, prev + 0.8));

        const gap = Math.max(0, targetFromSync - prev);
        const step = canComplete
          ? Math.max(10, gap * 0.55)
          : Math.max(0.4, Math.min(5.0, gap * 0.35 + 0.25));

        const next = Math.min(targetFromSync, prev + step);

        if (next >= 99.5 && canComplete) {
          clearInterval(timer);
          finishTimeout = setTimeout(() => {
            triggerCompleteTransition();
          }, 260);
          return 100;
        }

        return next;
      });
    }, 100);

    return () => {
      clearInterval(timer);
      if (finishTimeout) clearTimeout(finishTimeout);
    };
  }, []);

  const roundedPct = Math.min(100, Math.max(0, Math.round(displayProgress)));

  // Per-folder charging progress (0..100% each, smoothly sequential across Folder 1 -> Folder 5)
  const folder1Pct =
    roundedPct >= 100
      ? 100
      : Math.min(100, Math.max(0, Math.round((displayProgress / 20) * 100)));
  const folder2Pct =
    roundedPct >= 100
      ? 100
      : displayProgress <= 20
        ? 0
        : Math.min(100, Math.max(0, Math.round(((displayProgress - 20) / 20) * 100)));
  const folder3Pct =
    roundedPct >= 100
      ? 100
      : displayProgress <= 40
        ? 0
        : Math.min(100, Math.max(0, Math.round(((displayProgress - 40) / 20) * 100)));
  const folder4Pct =
    roundedPct >= 100
      ? 100
      : displayProgress <= 60
        ? 0
        : Math.min(100, Math.max(0, Math.round(((displayProgress - 60) / 20) * 100)));
  const folder5Pct =
    roundedPct >= 100
      ? 100
      : displayProgress <= 80
        ? 0
        : Math.min(100, Math.max(0, Math.round(((displayProgress - 80) / 20) * 100)));

  // Dynamically estimate remaining time from live sync rate once meaningful progress starts
  const estRemainingSec =
    roundedPct >= 100
      ? 0
      : displayProgress >= 8 && elapsedSec > 1.2
        ? Math.max(
            0.5,
            Number(
              (((100 - displayProgress) / Math.max(1.2, displayProgress / elapsedSec))).toFixed(1)
            )
          )
        : null;

  const activeFolderStep =
    roundedPct >= 100
      ? 'ALL 5 SHARED FOLDERS SAVED & SYNCHRONIZED (5 / 5)'
      : syncProgress < 8
        ? 'STEP 0/6 · SCANNING ALL 5 SHARED GOOGLE DRIVE FOLDERS'
        : folder1Pct < 100
          ? 'FOLDER 1 OF 5 · DOWNLOADING & SAVING DAILY PEAK TEMP DB'
          : folder2Pct < 100
            ? 'FOLDER 2 OF 5 · DOWNLOADING & SAVING 4-CIRCUIT POWER DB'
            : folder3Pct < 100
              ? 'FOLDER 3 OF 5 · DOWNLOADING & SAVING 24-HR SECTION PROFILE DB'
              : folder4Pct < 100
                ? 'FOLDER 4 OF 5 · DOWNLOADING & SAVING OPERATION CONDITION DB (2.6 CHART 1)'
                : 'FOLDER 5 OF 5 · DOWNLOADING & SAVING 30-MIN LOAD CURVE DB (2.6 CHART 2)';

  const dynamicStatusHeadline =
    roundedPct >= 100
      ? 'All 5 Shared Google Drive Databases Saved & Synchronized Across Panels 2.1–2.6 (100%)'
      : syncStatusText
        ? syncStatusText
        : folder1Pct < 100
          ? 'Downloading & Saving Shared Folder 1/5: Daily Peak Fiber & Conductor Temp (19 Sections)...'
          : folder2Pct < 100
            ? 'Downloading & Saving Shared Folder 2/5: 4-Circuit Submarine Power Load (115kV & 33kV)...'
            : folder3Pct < 100
              ? 'Downloading & Saving Shared Folder 3/5: 24-Hour Section Daily Profile & Ckt #3 MW...'
              : folder4Pct < 100
                ? 'Downloading & Saving Shared Folder 4/5: Operation Condition Database (4 Sheets)...'
                : 'Downloading & Saving Shared Folder 5/5: 30-Min Load Curve Database (48 Half-Hr Slots)...';

  const isFolderFreshlySynced = (info: DataPanelSourceInfo, folderPct: number) => {
    if (!info || info.totalDates <= 0) return false;
    const updatedMs = info.updatedAt ? Date.parse(info.updatedAt) : NaN;
    const updatedThisSession = Number.isFinite(updatedMs) && updatedMs >= startTimeRef.current - 5000;
    return (
      updatedThisSession ||
      (info.sourceType === 'remote_link' && (folderPct >= 100 || isSyncComplete || roundedPct >= 100))
    );
  };

  const p1Synced = isFolderFreshlySynced(p1Info, folder1Pct);
  const p2Synced = isFolderFreshlySynced(p2Info, folder2Pct);
  const p3Synced = isFolderFreshlySynced(p3Info, folder3Pct);
  const p4Synced = isFolderFreshlySynced(p4Info, folder4Pct);
  const p5Synced = isFolderFreshlySynced(p5Info, folder5Pct);

  const syncedPanelInfos = [
    p1Synced ? p1Info : null,
    p2Synced ? p2Info : null,
    p3Synced ? p3Info : null,
    p4Synced ? p4Info : null,
    p5Synced ? p5Info : null,
  ].filter((item): item is DataPanelSourceInfo => Boolean(item && item.dateRange?.firstDate && item.dateRange?.latestDate));

  const windowFirstDate = syncedPanelInfos.reduce<string>((minD, item) => {
    const d = item.dateRange.firstDate;
    return !minD || (d && d < minD) ? d : minD;
  }, '');
  const windowLatestDate = syncedPanelInfos.reduce<string>((maxD, item) => {
    const d = item.dateRange.latestDate;
    return !maxD || (d && d > maxD) ? d : maxD;
  }, '');

  const radius = 86;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (roundedPct / 100) * circumference;

  return (
    <div
      className={`fixed inset-0 z-50 bg-[#050912] text-slate-100 flex flex-col justify-between p-4 sm:p-6 overflow-y-auto select-none transition-all duration-500 ease-out ${
        isFadingOut ? 'opacity-0 scale-[1.02] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Subtle High-Voltage Grid & Radial Energy Field */}
      <div className="fixed inset-0 pointer-events-none opacity-25 bg-[radial-gradient(circle_at_50%_38%,rgba(6,182,212,0.22)_0%,rgba(59,130,246,0.08)_38%,transparent_72%)]" />

      {/* Top System Telemetry Bar */}
      <div className="relative z-10 w-full max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.3)]">
            <Zap className="w-5 h-5 text-cyan-400 animate-pulse" />
          </div>
          <div>
            <div className="text-xs font-mono uppercase tracking-widest text-cyan-400 font-semibold">
              115 kV Khanom – Koh Samui Submarine Cable System
            </div>
            <h1 className="text-base sm:text-lg font-bold text-white tracking-tight">
              Public Telemetry Grid · Full 5-Folder Database Save &amp; Sync Sequence
            </h1>
          </div>
        </div>
        <div className="px-3 py-1 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-[11px] font-mono text-emerald-300 font-bold flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>Full Refresh &amp; Save Sync Active on Launch</span>
        </div>
      </div>

      {/* Center Focal Anchor: High-Voltage Electrical Charging Reactor + 0-100% Capacitor Bank */}
      <div className="relative z-10 my-auto py-4 w-full max-w-6xl mx-auto flex flex-col items-center">
        {/* Circular High-Voltage Capacitor Core */}
        <div className="relative w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center">
          {/* Outer Rotating Energy Ring */}
          <div className="absolute inset-0 rounded-full border border-dashed border-cyan-500/30 animate-[spin_14s_linear_infinite]" />
          <div className="absolute inset-3 rounded-full border border-amber-500/20 animate-[spin_9s_linear_infinite_reverse]" />

          {/* SVG Progress Ring & Electric Arcs */}
          <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 210 210">
            <defs>
              <linearGradient id="hvChargeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#06b6d4" />
                <stop offset="55%" stopColor="#3b82f6" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
              <filter id="hvGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Background Track */}
            <circle
              cx="105"
              cy="105"
              r={radius}
              stroke="rgba(30, 41, 59, 0.85)"
              strokeWidth="10"
              fill="rgba(9, 14, 26, 0.85)"
            />

            {/* Tick Marks Around Ring */}
            {Array.from({ length: 36 }).map((_, idx) => {
              const angle = (idx * 10 * Math.PI) / 180;
              const x1 = 105 + (radius - 13) * Math.cos(angle);
              const y1 = 105 + (radius - 13) * Math.sin(angle);
              const x2 = 105 + (radius - 8) * Math.cos(angle);
              const y2 = 105 + (radius - 8) * Math.sin(angle);
              const active = (idx / 36) * 100 <= roundedPct;
              return (
                <line
                  key={idx}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={active ? '#22d3ee' : '#1e293b'}
                  strokeWidth={idx % 3 === 0 ? '2' : '1'}
                />
              );
            })}

            {/* Energized Arc */}
            <circle
              cx="105"
              cy="105"
              r={radius}
              stroke="url(#hvChargeGrad)"
              strokeWidth="10"
              strokeLinecap="round"
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              filter="url(#hvGlow)"
              className="transition-all duration-75 ease-out"
            />
          </svg>

          {/* Center Digital Readout */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
            <div className="flex items-center gap-1 text-amber-400 mb-1">
              <Zap className="w-5 h-5 fill-amber-400/30 animate-bounce" />
              <span className="text-[11px] font-mono uppercase tracking-widest font-bold text-cyan-300">
                {roundedPct >= 100 ? 'GRID SYNCHRONIZED' : 'ENERGIZING'}
              </span>
            </div>
            <div className="text-4xl sm:text-5xl font-black font-mono tabular-nums tracking-tight text-white drop-shadow-[0_0_18px_rgba(6,182,212,0.45)]">
              {roundedPct}
              <span className="text-2xl text-cyan-400">%</span>
            </div>
            <div className="mt-1.5 text-[11px] font-mono tabular-nums text-cyan-300/90 font-semibold">
              {roundedPct >= 100
                ? 'Complete · Launching'
                : estRemainingSec !== null
                  ? `Est. ~${estRemainingSec.toFixed(1)}s left`
                  : 'Syncing live DB...'}
            </div>
          </div>
        </div>

        {/* Live Operation Status Headline + Estimated Wait Countdown */}
        <div className="mt-4 text-center space-y-2 max-w-3xl">
          <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-mono text-cyan-300 font-semibold">
            <Radio className="w-4 h-4 text-cyan-400 animate-pulse shrink-0" />
            <span>{dynamicStatusHeadline}</span>
          </div>

          {/* Explicit Wait-Time & Step Progress Indicator */}
          <div className="inline-flex flex-wrap items-center justify-center gap-3 px-3.5 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-[11px] font-mono tabular-nums text-slate-300">
            <span className="text-cyan-400 font-bold">{activeFolderStep}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="flex items-center gap-1.5 text-amber-300 font-semibold">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              {roundedPct >= 100
                ? 'EST. WAIT: 0.0s (COMPLETE)'
                : estRemainingSec !== null
                  ? `EST. TIME REMAINING: ~${estRemainingSec.toFixed(1)}s`
                  : 'SYNCING LATEST DATABASES...'}
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400">ELAPSED: {elapsedSec.toFixed(1)}s</span>
          </div>

          <p className="text-xs text-slate-400">
            Downloading, saving, and synchronizing the latest database files across all 5 shared Google Drive folders for Heat Map (2.1), Daily Curve (2.2), 3D Surface (2.3), Yearly Comparison (2.4), Temp Stats (2.5), and Power Statistics (2.6)
          </p>
        </div>

        {/* 5 Shared Folder Conduits (Folder 1 to Folder 5) */}
        <div className="w-full max-w-6xl mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Conduit 1: Shared Folder 1 */}
          <div
            className={`rounded-2xl p-3.5 border transition-all flex flex-col justify-between ${
              folder1Pct >= 100
                ? 'bg-slate-900/90 border-emerald-500/40 shadow-[0_0_20px_rgba(16,185,129,0.08)]'
                : folder1Pct > 0
                  ? 'bg-slate-900/90 border-cyan-500/40 shadow-[0_0_20px_rgba(6,182,212,0.1)]'
                  : 'bg-slate-900/50 border-slate-800/80'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5">
                  <Thermometer className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="text-[11px] font-mono font-bold text-slate-200">
                    01. FOLDER 1
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {folder1Pct >= 100 ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Loader2 className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
                  )}
                  <span className="text-[11px] font-mono tabular-nums font-bold text-cyan-300">
                    {folder1Pct}%
                  </span>
                </div>
              </div>
              <div className="text-xs font-bold text-white mb-1 leading-snug">
                Daily Peak Fiber &amp; Conductor Temp
              </div>
              <div
                className="text-[10px] text-cyan-300/90 font-mono truncate mb-1"
                title={p1Synced ? p1Info.name : 'Scanning shared Google Drive folder...'}
              >
                <FileSpreadsheet className="w-3 h-3 inline mr-1 text-cyan-400" />
                {p1Synced ? p1Info.name : 'Scanning shared folder...'}
              </div>
              <div className="text-[10px] text-slate-400 font-mono tabular-nums mb-0.5">
                {p1Synced ? `${p1Info.totalDates} Dates · Feeds [2.1] & [2.4]` : 'Syncing live DB · Feeds [2.1] & [2.4]'}
              </div>
              <div className="text-[10px] text-cyan-200/80 font-mono tabular-nums mb-2.5">
                {p1Synced && p1Info.dateRange?.firstDate && p1Info.dateRange?.latestDate
                  ? `${p1Info.dateRange.firstDate} → ${p1Info.dateRange.latestDate}`
                  : 'Syncing date range...'}
              </div>
            </div>
            <svg className="h-1.5 w-full rounded-full overflow-hidden bg-slate-800" viewBox="0 0 100 6" preserveAspectRatio="none">
              <rect x="0" y="0" width={folder1Pct} height="6" className="fill-cyan-400 transition-all duration-150" />
            </svg>
          </div>

          {/* Conduit 2: Shared Folder 2 */}
          <div
            className={`rounded-2xl p-3.5 border transition-all flex flex-col justify-between ${
              folder2Pct >= 100
                ? 'bg-slate-900/90 border-emerald-500/40 shadow-[0_0_20px_rgba(16,185,129,0.08)]'
                : folder2Pct > 0
                  ? 'bg-slate-900/90 border-emerald-500/40 shadow-[0_0_20px_rgba(16,185,129,0.1)]'
                  : 'bg-slate-900/50 border-slate-800/80'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="text-[11px] font-mono font-bold text-slate-200">
                    02. FOLDER 2
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {folder2Pct >= 100 ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : folder2Pct > 0 ? (
                    <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin" />
                  ) : null}
                  <span className="text-[11px] font-mono tabular-nums font-bold text-emerald-300">
                    {folder2Pct}%
                  </span>
                </div>
              </div>
              <div className="text-xs font-bold text-white mb-1 leading-snug">
                4-Circuit Daily Max Power DB
              </div>
              <div
                className="text-[10px] text-emerald-300/90 font-mono truncate mb-1"
                title={p2Synced ? p2Info.name : 'Scanning shared Google Drive folder...'}
              >
                <FileSpreadsheet className="w-3 h-3 inline mr-1 text-emerald-400" />
                {p2Synced ? p2Info.name : 'Scanning shared folder...'}
              </div>
              <div className="text-[10px] text-slate-400 font-mono tabular-nums mb-0.5">
                {p2Synced ? `${p2Info.totalDates} Dates · Feeds [2.4]` : 'Syncing live DB · Feeds [2.4]'}
              </div>
              <div className="text-[10px] text-emerald-200/80 font-mono tabular-nums mb-2.5">
                {p2Synced && p2Info.dateRange?.firstDate && p2Info.dateRange?.latestDate
                  ? `${p2Info.dateRange.firstDate} → ${p2Info.dateRange.latestDate}`
                  : 'Syncing date range...'}
              </div>
            </div>
            <svg className="h-1.5 w-full rounded-full overflow-hidden bg-slate-800" viewBox="0 0 100 6" preserveAspectRatio="none">
              <rect x="0" y="0" width={folder2Pct} height="6" className="fill-emerald-400 transition-all duration-150" />
            </svg>
          </div>

          {/* Conduit 3: Shared Folder 3 */}
          <div
            className={`rounded-2xl p-3.5 border transition-all flex flex-col justify-between ${
              folder3Pct >= 100
                ? 'bg-slate-900/90 border-emerald-500/40 shadow-[0_0_20px_rgba(16,185,129,0.08)]'
                : folder3Pct > 0
                  ? 'bg-slate-900/90 border-purple-500/40 shadow-[0_0_20px_rgba(168,85,247,0.1)]'
                  : 'bg-slate-900/50 border-slate-800/80'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                  <span className="text-[11px] font-mono font-bold text-slate-200">
                    03. FOLDER 3
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {folder3Pct >= 100 ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : folder3Pct > 0 ? (
                    <Loader2 className="w-3.5 h-3.5 text-purple-400 animate-spin" />
                  ) : null}
                  <span className="text-[11px] font-mono tabular-nums font-bold text-purple-300">
                    {folder3Pct}%
                  </span>
                </div>
              </div>
              <div className="text-xs font-bold text-white mb-1 leading-snug">
                24-Hour Section Daily Profile DB
              </div>
              <div
                className="text-[10px] text-purple-300/90 font-mono truncate mb-1"
                title={p3Synced ? p3Info.name : 'Scanning shared Google Drive folder...'}
              >
                <FileSpreadsheet className="w-3 h-3 inline mr-1 text-purple-400" />
                {p3Synced ? p3Info.name : 'Scanning shared folder...'}
              </div>
              <div className="text-[10px] text-slate-400 font-mono tabular-nums mb-0.5">
                {p3Synced
                  ? `${p3Info.totalDates} Dates · Feeds [2.2], [2.3] & [2.5]`
                  : 'Syncing live DB · Feeds [2.2], [2.3] & [2.5]'}
              </div>
              <div className="text-[10px] text-purple-200/80 font-mono tabular-nums mb-2.5">
                {p3Synced && p3Info.dateRange?.firstDate && p3Info.dateRange?.latestDate
                  ? `${p3Info.dateRange.firstDate} → ${p3Info.dateRange.latestDate}`
                  : 'Syncing date range...'}
              </div>
            </div>
            <svg className="h-1.5 w-full rounded-full overflow-hidden bg-slate-800" viewBox="0 0 100 6" preserveAspectRatio="none">
              <rect x="0" y="0" width={folder3Pct} height="6" className="fill-purple-400 transition-all duration-150" />
            </svg>
          </div>

          {/* Conduit 4: Shared Folder 4 (Page 2.6 Chart 1) */}
          <div
            className={`rounded-2xl p-3.5 border transition-all flex flex-col justify-between ${
              folder4Pct >= 100
                ? 'bg-slate-900/90 border-emerald-500/40 shadow-[0_0_20px_rgba(16,185,129,0.08)]'
                : folder4Pct > 0
                  ? 'bg-slate-900/90 border-amber-500/40 shadow-[0_0_20px_rgba(245,158,11,0.1)]'
                  : 'bg-slate-900/50 border-slate-800/80'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="text-[11px] font-mono font-bold text-slate-200">
                    04. FOLDER 4
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {folder4Pct >= 100 ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : folder4Pct > 0 ? (
                    <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin" />
                  ) : null}
                  <span className="text-[11px] font-mono tabular-nums font-bold text-amber-300">
                    {folder4Pct}%
                  </span>
                </div>
              </div>
              <div className="text-xs font-bold text-white mb-1 leading-snug">
                Operation Condition DB (4 Sheets)
              </div>
              <div
                className="text-[10px] text-amber-300/90 font-mono truncate mb-1"
                title={p4Synced ? p4Info.name : 'Scanning shared Google Drive folder...'}
              >
                <FileSpreadsheet className="w-3 h-3 inline mr-1 text-amber-400" />
                {p4Synced ? p4Info.name : 'Scanning shared folder...'}
              </div>
              <div className="text-[10px] text-slate-400 font-mono tabular-nums mb-0.5">
                {p4Synced ? `${p4Info.totalDates} Dates · Feeds [2.6] Chart 1` : 'Syncing live DB · Feeds [2.6] Chart 1'}
              </div>
              <div className="text-[10px] text-amber-200/80 font-mono tabular-nums mb-2.5">
                {p4Synced && p4Info.dateRange?.firstDate && p4Info.dateRange?.latestDate
                  ? `${p4Info.dateRange.firstDate} → ${p4Info.dateRange.latestDate}`
                  : 'Syncing date range...'}
              </div>
            </div>
            <svg className="h-1.5 w-full rounded-full overflow-hidden bg-slate-800" viewBox="0 0 100 6" preserveAspectRatio="none">
              <rect x="0" y="0" width={folder4Pct} height="6" className="fill-amber-400 transition-all duration-150" />
            </svg>
          </div>

          {/* Conduit 5: Shared Folder 5 (Page 2.6 Chart 2) */}
          <div
            className={`rounded-2xl p-3.5 border transition-all flex flex-col justify-between ${
              folder5Pct >= 100
                ? 'bg-slate-900/90 border-emerald-500/40 shadow-[0_0_20px_rgba(16,185,129,0.08)]'
                : folder5Pct > 0
                  ? 'bg-slate-900/90 border-sky-500/40 shadow-[0_0_20px_rgba(14,165,233,0.1)]'
                  : 'bg-slate-900/50 border-slate-800/80'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span className="text-[11px] font-mono font-bold text-slate-200">
                    05. FOLDER 5
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {folder5Pct >= 100 ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : folder5Pct > 0 ? (
                    <Loader2 className="w-3.5 h-3.5 text-sky-400 animate-spin" />
                  ) : null}
                  <span className="text-[11px] font-mono tabular-nums font-bold text-sky-300">
                    {folder5Pct}%
                  </span>
                </div>
              </div>
              <div className="text-xs font-bold text-white mb-1 leading-snug">
                30-Min Load Curve DB (48 Slots)
              </div>
              <div
                className="text-[10px] text-sky-300/90 font-mono truncate mb-1"
                title={p5Synced ? p5Info.name : 'Scanning shared Google Drive folder...'}
              >
                <FileSpreadsheet className="w-3 h-3 inline mr-1 text-sky-400" />
                {p5Synced ? p5Info.name : 'Scanning shared folder...'}
              </div>
              <div className="text-[10px] text-slate-400 font-mono tabular-nums mb-0.5">
                {p5Synced ? `${p5Info.totalDates} Dates · Feeds [2.6] Chart 2` : 'Syncing live DB · Feeds [2.6] Chart 2'}
              </div>
              <div className="text-[10px] text-sky-200/80 font-mono tabular-nums mb-2.5">
                {p5Synced && p5Info.dateRange?.firstDate && p5Info.dateRange?.latestDate
                  ? `${p5Info.dateRange.firstDate} → ${p5Info.dateRange.latestDate}`
                  : 'Syncing date range...'}
              </div>
            </div>
            <svg className="h-1.5 w-full rounded-full overflow-hidden bg-slate-800" viewBox="0 0 100 6" preserveAspectRatio="none">
              <rect x="0" y="0" width={folder5Pct} height="6" className="fill-sky-400 transition-all duration-150" />
            </svg>
          </div>
        </div>
      </div>

      {/* Bottom Action & Range Footer */}
      <div className="relative z-10 w-full max-w-6xl mx-auto pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-400">
          <Database className="w-4 h-4 text-cyan-400" />
          <span>
            {windowFirstDate && windowLatestDate
              ? `ACTIVE TELEMETRY WINDOW: ${windowFirstDate} TO ${windowLatestDate}`
              : 'ACTIVE TELEMETRY WINDOW: SYNCHRONIZING LIVE DATABASES...'}
          </span>
          {roundedPct >= 100 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> All 5 Shared Folders Ready
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={triggerCompleteTransition}
          className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-[0_0_20px_rgba(6,182,212,0.35)]"
        >
          <span>{roundedPct >= 100 ? 'Enter Dashboard' : 'Skip to Dashboard'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
