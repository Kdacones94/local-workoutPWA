import React, { useState, useRef } from 'react';
import {
  Download,
  Upload,
  HardDrive,
  FolderPlus,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  FileCode,
  Settings,
  Smartphone,
  ShieldCheck,
  Check,
  Server,
  Activity,
  Database,
  Wifi,
  WifiOff,
  Dumbbell,
  Plus,
  RotateCcw,
  Sliders,
  X,
  BookmarkPlus,
  Scale,
  StickyNote,
  Lock,
  KeyRound,
  FileCheck2,
  Terminal,
  Play,
  Sparkles,
  FileDown,
  FileUp,
} from 'lucide-react';
import { PipelineConfig, UserPreferences, Workout } from '../types';
import {
  DatabaseSnapshot,
  IntegrityReport,
  LocalStorageManager,
  StorageDiagnostics,
} from '../lib/storage';
import {
  SQLiteLocalEngine,
  SqliteQueryResult,
  SqliteStatusSnapshot,
} from '../lib/sqliteEngine';
import { EncryptedVaultEnvelope } from '../lib/dbSecurity';
import { importStrongCSV, exportToStrongCSV } from '../lib/strongCsv';
import {
  createWeeklyPipelineArchive,
  syncToLocalDirectory,
  triggerFileDownload,
} from '../lib/pipelineExport';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { PWAInstallButton } from './PWAInstallButton';
import { BackendSyncService } from '../lib/backendSync';
import { calculatePlates, getPlateColor } from '../lib/calculations';

interface SettingsAndDataViewProps {
  workouts: Workout[];
  preferences: UserPreferences;
  pipelineConfig: PipelineConfig;
  onUpdatePreferences: (prefs: Partial<UserPreferences>) => void;
  onUpdatePipelineConfig: (config: Partial<PipelineConfig>) => void;
  onRefreshData: () => void;
  onOpenNotes?: () => void;
}

export const SettingsAndDataView: React.FC<SettingsAndDataViewProps> = ({
  workouts,
  preferences,
  pipelineConfig,
  onUpdatePreferences,
  onUpdatePipelineConfig,
  onRefreshData,
  onOpenNotes,
}) => {
  const [importStatus, setImportStatus] = useState<{
    success?: boolean;
    message?: string;
    details?: string;
  } | null>(null);

  const [dirSyncStatus, setDirSyncStatus] = useState<string | null>(null);
  const [settingsFeedback, setSettingsFeedback] = useState<{
    type: 'error' | 'info' | 'success';
    text: string;
  } | null>(null);
  const [confirmWipePending, setConfirmWipePending] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const vaultFileInputRef = useRef<HTMLInputElement | null>(null);
  const sqliteFileInputRef = useRef<HTMLInputElement | null>(null);

  const { isInstalled, isInstallable, isIOS, platform, swRegistered, offlineReady } =
    usePWAInstall();

  // Local Database Diagnostics, SQLite WASM Engine & Encrypted Vault State
  const [dbDiagnostics, setDbDiagnostics] = useState<StorageDiagnostics | null>(null);
  const [sqliteStatus, setSqliteStatus] = useState<SqliteStatusSnapshot | null>(null);
  const [showSqlConsole, setShowSqlConsole] = useState<boolean>(false);
  const [sqlInput, setSqlInput] = useState<string>(
    'SELECT exercise_name, max_weight, estimated_1rm, best_set_reps FROM personal_records ORDER BY estimated_1rm DESC LIMIT 10'
  );
  const [sqlResult, setSqlResult] = useState<SqliteQueryResult | null>(null);
  const [sqlError, setSqlError] = useState<string | null>(null);
  const [sqliteMessage, setSqliteMessage] = useState<{ success: boolean; text: string } | null>(null);

  const [integrityReport, setIntegrityReport] = useState<IntegrityReport | null>(null);
  const [vaultPassphrase, setVaultPassphrase] = useState<string>('');
  const [vaultStatus, setVaultStatus] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const refreshDbDiagnostics = async () => {
    const [diag, sqlStat] = await Promise.all([
      LocalStorageManager.getStorageDiagnostics(),
      SQLiteLocalEngine.getStatus(),
    ]);
    setDbDiagnostics(diag);
    setSqliteStatus(sqlStat);
  };

  // FastAPI SQLite Backend Connection State
  const [backendUrl, setBackendUrl] = useState<string>(BackendSyncService.getBaseUrl() || '');
  const [backendStatus, setBackendStatus] = useState<{
    tested: boolean;
    connected: boolean;
    message: string;
  }>({
    tested: false,
    connected: false,
    message: 'Testing connection to backend...',
  });
  const [isCheckingBackend, setIsCheckingBackend] = useState<boolean>(false);

  // Check backend status and local DB diagnostics on mount / workout updates
  React.useEffect(() => {
    checkBackendHealth();
    refreshDbDiagnostics();
  }, [workouts.length]);

  const handleRunSqlQuery = async (customQuery?: string) => {
    const queryToRun = customQuery ?? sqlInput;
    if (customQuery) setSqlInput(customQuery);
    setSqlError(null);
    try {
      await LocalStorageManager.syncSQLiteMirror();
      const res = await SQLiteLocalEngine.executeReadQuery(queryToRun);
      setSqlResult(res);
    } catch (err: any) {
      setSqlResult(null);
      setSqlError(err?.message || 'SQL execution failed');
    }
  };

  const handleExportSqliteFile = async () => {
    try {
      await LocalStorageManager.syncSQLiteMirror();
      const bytes = await SQLiteLocalEngine.exportSqliteBytes();
      const bufferCopy = new Uint8Array(bytes).buffer;
      const blob = new Blob([bufferCopy], { type: 'application/x-sqlite3' });
      const dateStamp = new Date().toISOString().slice(0, 10);
      triggerFileDownload(blob, `IronGrindr_${dateStamp}.sqlite`);
      setSqliteMessage({
        success: true,
        text: `Downloaded standalone SQLite database (${(bytes.byteLength / 1024).toFixed(1)} KB). Compatible with DB Browser for SQLite & Python sqlite3.`,
      });
    } catch (err: any) {
      setSqliteMessage({ success: false, text: err?.message || 'SQLite export failed.' });
    }
  };

  const handleImportSqliteFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const confirmed = window.confirm(
      'Importing this .sqlite file will replace all workouts, exercises, routines, weigh-ins, and notes currently stored in IronGrindr. Continue?'
    );
    if (!confirmed) {
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const buffer = evt.target?.result as ArrayBuffer;
        const res = await LocalStorageManager.importSQLiteDatabaseFile(buffer, 'replace');
        onRefreshData();
        await refreshDbDiagnostics();
        setSqliteMessage({
          success: true,
          text: `Restored .sqlite database (${res.workoutsImported} workouts, ${res.exercisesImported} exercises, ${res.routinesImported} routines).`,
        });
      } catch (err: any) {
        setSqliteMessage({
          success: false,
          text: err?.message || 'Invalid SQLite database file.',
        });
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleLoadDemoData = async () => {
    const confirmed = window.confirm(
      'Load demo workouts, weigh-ins, and notes? This adds sample history on top of anything already logged.'
    );
    if (!confirmed) return;
    await LocalStorageManager.loadDemoData();
    onRefreshData();
    await refreshDbDiagnostics();
    setSqliteMessage({
      success: true,
      text: 'Loaded sample training history, weigh-ins, and cues for exploration.',
    });
  };

  const handleRequestPersistence = async () => {
    const granted = await LocalStorageManager.requestPersistentStorage();
    await refreshDbDiagnostics();
    setVaultStatus({
      success: granted,
      message: granted
        ? 'Persistent local storage granted by browser — workout data is protected from automatic eviction.'
        : 'Browser denied or does not require explicit persistence confirmation (PWA home-screen install helps elevate persistence).',
    });
  };

  const handleVerifyIntegrity = async () => {
    const report = await LocalStorageManager.verifyDatabaseIntegrity();
    setIntegrityReport(report);
    await refreshDbDiagnostics();
  };

  const handleExportJsonSnapshot = async () => {
    try {
      const snapshot = await LocalStorageManager.exportDatabaseSnapshot();
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: 'application/json',
      });
      const dateStamp = new Date().toISOString().slice(0, 10);
      triggerFileDownload(blob, `IronGrindr_Backup_${dateStamp}.json`);
      setVaultStatus({
        success: true,
        message: `Exported verified JSON snapshot (${snapshot.data.workouts.length} workouts, SHA-256 signed).`,
      });
    } catch (err: any) {
      setVaultStatus({ success: false, message: err?.message || 'Backup export failed.' });
    }
  };

  const handleExportEncryptedVault = async () => {
    if (!vaultPassphrase || vaultPassphrase.length < 8) {
      setVaultStatus({
        success: false,
        message: 'Enter a passphrase (8+ characters) to lock your AES-256-GCM encrypted vault.',
      });
      return;
    }
    try {
      const envelope = await LocalStorageManager.exportEncryptedVault(vaultPassphrase);
      const blob = new Blob([JSON.stringify(envelope, null, 2)], {
        type: 'application/json',
      });
      const dateStamp = new Date().toISOString().slice(0, 10);
      triggerFileDownload(blob, `IronGrindr_Encrypted_${dateStamp}.strongvault.json`);
      setVaultStatus({
        success: true,
        message: 'AES-256-GCM encrypted backup vault downloaded.',
      });
    } catch (err: any) {
      setVaultStatus({ success: false, message: err?.message || 'Encryption failed.' });
    }
  };

  const handleVaultRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const parsed = JSON.parse(evt.target?.result as string);
        if (parsed?.format === 'strong-local-vault-v1') {
          if (!vaultPassphrase) {
            setVaultStatus({
              success: false,
              message: 'Enter the vault passphrase in the field above, then re-select your .strongvault.json file.',
            });
            return;
          }
          const confirmed = window.confirm(
            'Restore this encrypted vault? Imported records will be merged into the workouts already on this device.'
          );
          if (!confirmed) return;
          const res = await LocalStorageManager.importEncryptedVault(
            parsed as EncryptedVaultEnvelope,
            vaultPassphrase,
            'merge'
          );
          onRefreshData();
          await refreshDbDiagnostics();
          setVaultStatus({
            success: true,
            message: `Decrypted and restored ${res.workoutsImported} workouts, ${res.exercisesImported} exercises, and ${res.routinesImported} routines.`,
          });
        } else if (parsed?.schema === 'strong-local-db-v2') {
          const confirmed = window.confirm(
            'Restore this JSON backup? Imported records will be merged into the workouts already on this device.'
          );
          if (!confirmed) return;
          const res = await LocalStorageManager.importDatabaseSnapshot(
            parsed as DatabaseSnapshot,
            'merge'
          );
          onRefreshData();
          await refreshDbDiagnostics();
          setVaultStatus({
            success: true,
            message: `Restored JSON snapshot (${res.workoutsImported} workouts, ${res.exercisesImported} exercises).`,
          });
        } else {
          setVaultStatus({
            success: false,
            message: 'Unrecognized backup file. Expected an IronGrindr JSON snapshot or .strongvault.json.',
          });
        }
      } catch (err: any) {
        setVaultStatus({
          success: false,
          message: err?.message || 'Failed to restore backup file.',
        });
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const checkBackendHealth = async () => {
    setIsCheckingBackend(true);
    try {
      const res = await BackendSyncService.checkConnection();
      setBackendStatus({
        tested: true,
        connected: res.connected,
        message: res.message,
      });
    } finally {
      setIsCheckingBackend(false);
    }
  };

  const handleSaveBackendUrl = (newUrl: string) => {
    setBackendUrl(newUrl);
    BackendSyncService.setBaseUrl(newUrl);
  };

  // Plate Configuration State & Handlers
  const [plateConfigUnit, setPlateConfigUnit] = useState<'lbs' | 'kg'>(preferences.weightUnit);
  const [customPlateInput, setCustomPlateInput] = useState<string>('');

  const activePlates =
    plateConfigUnit === 'lbs'
      ? preferences.availableLbsPlates || [45, 35, 25, 10, 5, 2.5]
      : preferences.availableKgPlates || [25, 20, 15, 10, 5, 2.5, 1.25];

  const quickPlates =
    plateConfigUnit === 'lbs'
      ? [55, 45, 35, 25, 15, 10, 5, 2.5, 1.25, 0.5]
      : [25, 20, 15, 10, 5, 2.5, 1.25, 0.5, 0.25];

  const handleAddPlate = (weight: number, unit: 'lbs' | 'kg') => {
    if (isNaN(weight) || weight <= 0) return;
    const key = unit === 'lbs' ? 'availableLbsPlates' : 'availableKgPlates';
    const current = (preferences[key] || (unit === 'lbs' ? [45, 35, 25, 10, 5, 2.5] : [25, 20, 15, 10, 5, 2.5, 1.25]));
    if (current.includes(weight)) return;
    const updated = [...current, weight].sort((a, b) => b - a);
    onUpdatePreferences({ [key]: updated });
    setCustomPlateInput('');
  };

  const handleRemovePlate = (weight: number, unit: 'lbs' | 'kg') => {
    const key = unit === 'lbs' ? 'availableLbsPlates' : 'availableKgPlates';
    const current = (preferences[key] || (unit === 'lbs' ? [45, 35, 25, 10, 5, 2.5] : [25, 20, 15, 10, 5, 2.5, 1.25]));
    if (current.length <= 1) {
      setSettingsFeedback({
        type: 'error',
        text: 'You must keep at least one plate denomination available.',
      });
      return;
    }
    setSettingsFeedback(null);
    const updated = current.filter((p) => p !== weight);
    onUpdatePreferences({ [key]: updated });
  };

  const handleResetPlates = (preset: 'standard' | 'powerlifting' | 'bumpers', unit: 'lbs' | 'kg') => {
    const key = unit === 'lbs' ? 'availableLbsPlates' : 'availableKgPlates';
    let plates: number[] = [];
    if (unit === 'lbs') {
      if (preset === 'standard') plates = [45, 35, 25, 10, 5, 2.5];
      else if (preset === 'powerlifting') plates = [55, 45, 35, 25, 10, 5, 2.5, 1.25, 0.5];
      else if (preset === 'bumpers') plates = [45, 35, 25, 15, 10, 5];
    } else {
      if (preset === 'standard') plates = [25, 20, 15, 10, 5, 2.5, 1.25];
      else if (preset === 'powerlifting') plates = [25, 20, 15, 10, 5, 2.5, 1.25, 0.5, 0.25];
      else if (preset === 'bumpers') plates = [25, 20, 15, 10, 5];
    }
    onUpdatePreferences({ [key]: plates });
  };

  // Common Target Weights State & Handlers
  const [customTargetWeightInput, setCustomTargetWeightInput] = useState<string>('');

  const activeTargets =
    plateConfigUnit === 'lbs'
      ? preferences.commonTargetWeightsLbs || [95, 135, 185, 225, 275, 315, 365, 405]
      : preferences.commonTargetWeightsKg || [40, 60, 80, 100, 120, 140, 160, 180];

  const quickTargetSuggestions =
    plateConfigUnit === 'lbs'
      ? [95, 135, 185, 225, 275, 315, 365, 405, 455, 495]
      : [40, 60, 70, 80, 90, 100, 120, 140, 160, 180, 200, 220];

  const handleAddCommonTarget = (weight: number, unit: 'lbs' | 'kg') => {
    if (isNaN(weight) || weight <= 0) return;
    const key = unit === 'lbs' ? 'commonTargetWeightsLbs' : 'commonTargetWeightsKg';
    const current =
      preferences[key] ||
      (unit === 'lbs'
        ? [95, 135, 185, 225, 275, 315, 365, 405]
        : [40, 60, 80, 100, 120, 140, 160, 180]);
    if (current.includes(weight)) return;
    const updated = [...current, weight].sort((a, b) => a - b);
    onUpdatePreferences({ [key]: updated });
    setCustomTargetWeightInput('');
  };

  const handleRemoveCommonTarget = (weight: number, unit: 'lbs' | 'kg') => {
    const key = unit === 'lbs' ? 'commonTargetWeightsLbs' : 'commonTargetWeightsKg';
    const current =
      preferences[key] ||
      (unit === 'lbs'
        ? [95, 135, 185, 225, 275, 315, 365, 405]
        : [40, 60, 80, 100, 120, 140, 160, 180]);
    if (current.length <= 1) {
      setSettingsFeedback({
        type: 'error',
        text: 'You must keep at least one common target weight saved.',
      });
      return;
    }
    setSettingsFeedback(null);
    const updated = current.filter((w) => w !== weight);
    onUpdatePreferences({ [key]: updated });
  };

  const handleResetCommonTargets = (unit: 'lbs' | 'kg') => {
    const key = unit === 'lbs' ? 'commonTargetWeightsLbs' : 'commonTargetWeightsKg';
    const defaults =
      unit === 'lbs'
        ? [95, 135, 185, 225, 275, 315, 365, 405]
        : [40, 60, 80, 100, 120, 140, 160, 180];
    onUpdatePreferences({ [key]: defaults });
  };

  const previewWeight = plateConfigUnit === 'lbs' ? 225 : 100;
  const currentBarWeight = preferences.customBarWeight ?? (plateConfigUnit === 'lbs' ? 45 : 20);
  const previewCalc = calculatePlates(previewWeight, plateConfigUnit, currentBarWeight, activePlates);

  // Export standard Strong.csv
  const handleExportStrongCSV = () => {
    try {
      const csvData = exportToStrongCSV(workouts);
      const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
      const now = new Date().toISOString().slice(0, 10);
      triggerFileDownload(blob, `Strong_Export_${now}.csv`);
    } catch (e: any) {
      setImportStatus({
        success: false,
        message: `Failed to export CSV: ${e?.message || 'Unknown error'}`,
      });
    }
  };

  // Import Strong.csv file
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const text = evt.target?.result as string;
      const res = importStrongCSV(text);

      if (!res.success) {
        setImportStatus({
          success: false,
          message: res.error || 'Failed to parse CSV.',
        });
        return;
      }

      const importedExercises = Array.from(
        new Map(
          res.workouts.flatMap((workout) =>
            workout.exercises.map((exercise) => [
              exercise.exerciseName.trim().toLowerCase(),
              {
                id: exercise.exerciseId,
                name: exercise.exerciseName,
                category: exercise.category,
                equipment: 'Other' as const,
                isCustom: true,
              },
            ])
          )
        ).values()
      );
      const workoutResult = await LocalStorageManager.importWorkoutsSkippingDuplicates(res.workouts);
      const exercisesAdded = await LocalStorageManager.mergeImportedExercises(importedExercises);
      setImportStatus({
        success: true,
        message: `Imported ${workoutResult.imported} new workouts (${workoutResult.skipped} already present, ${exercisesAdded} exercises added).`,
        details: res.stats.startDate
          ? `Date range: ${new Date(res.stats.startDate).toLocaleDateString()} - ${new Date(
              res.stats.endDate || ''
            ).toLocaleDateString()}`
          : undefined,
      });

      onRefreshData();
      if (fileInputRef.current) fileInputRef.current.value = '';
    };

    reader.readAsText(file);
  };

  // Connect local folder via File System Access API
  const handleConnectDirectory = async () => {
    if (typeof window === 'undefined' || !(window as any).showDirectoryPicker) {
      setSettingsFeedback({
        type: 'info',
        text: 'File System Access API is not supported in this browser. Use "Download Pipeline Package (.zip)" below instead!',
      });
      return;
    }

    try {
      const dirHandle = await (window as any).showDirectoryPicker({
        mode: 'readwrite',
      });
      await LocalStorageManager.saveDirectoryHandle(dirHandle);
      onUpdatePipelineConfig({ directoryName: dirHandle.name });
      setSettingsFeedback(null);
      setDirSyncStatus(`Connected local folder: "${dirHandle.name}"`);
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        setSettingsFeedback({
          type: 'error',
          text: `Could not connect folder: ${err?.message || 'Permission error'}`,
        });
      }
    }
  };

  // Direct manual sync to folder
  const handleSyncToDirectoryNow = async () => {
    setIsExporting(true);
    setDirSyncStatus(null);
    setSettingsFeedback(null);
    try {
      const res = await syncToLocalDirectory(workouts);
      if (res.success) {
        setDirSyncStatus(res.message);
      } else {
        setSettingsFeedback({
          type: 'error',
          text: res.message,
        });
      }
    } finally {
      setIsExporting(false);
    }
  };

  // Download complete weekly archive zip
  const handleDownloadPipelineZip = async () => {
    setIsExporting(true);
    setSettingsFeedback(null);
    try {
      const archive = await createWeeklyPipelineArchive(workouts);
      triggerFileDownload(archive.zipBlob, archive.fileName);
      LocalStorageManager.savePipelineConfig({ lastExportDate: new Date().toISOString() });
      setDirSyncStatus(`Downloaded pipeline archive: ${archive.fileName}`);
    } catch (e: any) {
      setSettingsFeedback({
        type: 'error',
        text: `Failed to generate pipeline archive: ${e?.message || 'Archive error'}`,
      });
    } finally {
      setIsExporting(false);
    }
  };

  // Clear all data (inline two-tap confirmation)
  const handleClearAllData = async () => {
    if (!confirmWipePending) {
      setConfirmWipePending(true);
      return;
    }
    await LocalStorageManager.clearAllData();
    setConfirmWipePending(false);
    onRefreshData();
    await refreshDbDiagnostics();
    setSqliteMessage({
      success: true,
      text: 'Database wiped cleanly (0 logged workouts, 0 sample entries).',
    });
  };

  const buildEnvLabel = import.meta.env?.VITE_APP_ENV || 'development';

  return (
    <div className="pb-32 max-w-3xl mx-auto px-4 pt-4 space-y-5">
      <div>
        <h2 className="text-xl font-bold text-white tracking-tight">Database, Export &amp; Settings</h2>
        <p className="text-xs text-zinc-400 mt-0.5">
          Embedded SQLite 3 WASM storage, Strong CSV interoperability, and local-first backups
        </p>
      </div>

      {settingsFeedback && (
        <div
          className={`p-3 rounded-2xl border text-xs flex items-center justify-between gap-2 ${
            settingsFeedback.type === 'error'
              ? 'bg-rose-950/40 border-rose-500/40 text-rose-300'
              : settingsFeedback.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
              : 'bg-teal-950/40 border-teal-500/40 text-teal-300'
          }`}
        >
          <span>{settingsFeedback.text}</span>
          <button
            type="button"
            onClick={() => setSettingsFeedback(null)}
            className="p-1 rounded-lg hover:bg-white/10 transition shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* SECTION 0: EMBEDDED SQLITE 3 WASM STANDALONE ENGINE */}
      <div className="rounded-[28px] ios-glass p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#10b981]/15 border border-[#10b981]/30 flex items-center justify-center">
              <Database className="w-4.5 h-4.5 text-[#34d399]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">
                Standalone SQLite 3 Database (PWA)
              </h3>
              <p className="text-[11px] text-zinc-400">
                {sqliteStatus
                  ? `${sqliteStatus.engine} · ${sqliteStatus.persistenceMode}`
                  : 'Initializing WebAssembly SQLite engine...'}
              </p>
            </div>
          </div>

          {sqliteStatus && (
            <span className="px-2.5 py-1 rounded-full bg-[#30D158]/15 border border-[#30D158]/30 text-[11px] font-mono font-bold text-[#30D158] tabular-nums">
              {(sqliteStatus.databaseSizeBytes / 1024).toFixed(1)} KB .sqlite
            </span>
          )}
        </div>

        <p className="text-xs text-zinc-300 leading-relaxed">
          Every workout, superset block, RPE rating, body weight entry, and personal record is mirrored
          into an embedded relational <strong className="text-white">SQLite 3 binary file</strong> stored
          locally via OPFS &amp; IndexedDB — 100% offline with zero server required.
        </p>

        {/* Relational Table Row Counters */}
        {sqliteStatus && sqliteStatus.tables.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {sqliteStatus.tables.map((tbl) => (
              <div
                key={tbl.name}
                className="p-2.5 rounded-2xl bg-black/40 border border-white/[0.07] flex items-center justify-between"
              >
                <span className="text-[11px] font-mono text-zinc-400 truncate pr-1">{tbl.name}</span>
                <span className="text-xs font-mono font-bold text-white tabular-nums">{tbl.rows}</span>
              </div>
            ))}
          </div>
        )}

        {/* .sqlite Export / Import / SQL Console Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={handleExportSqliteFile}
            className="min-h-[44px] flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl ios-btn-primary text-xs font-bold active:scale-95 transition"
          >
            <FileDown className="w-4 h-4 shrink-0" />
            <span>Download .sqlite</span>
          </button>

          <button
            type="button"
            onClick={() => sqliteFileInputRef.current?.click()}
            className="min-h-[44px] flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl ios-glass-subtle hover:bg-white/10 text-zinc-100 text-xs font-semibold active:scale-95 transition"
          >
            <FileUp className="w-4 h-4 text-[#30D158] shrink-0" />
            <span>Import .sqlite</span>
          </button>
          <input
            ref={sqliteFileInputRef}
            type="file"
            accept=".sqlite,.db,.sqlite3"
            onChange={handleImportSqliteFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => {
              const next = !showSqlConsole;
              setShowSqlConsole(next);
              if (next && !sqlResult) {
                handleRunSqlQuery();
              }
            }}
            className="min-h-[44px] flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl ios-glass-subtle hover:bg-white/10 text-zinc-100 text-xs font-semibold active:scale-95 transition"
          >
            <Terminal className="w-4 h-4 text-[#2DD4BF] shrink-0" />
            <span>{showSqlConsole ? 'Hide SQL Console' : 'SQL Inspector'}</span>
          </button>
        </div>

        {sqliteMessage && (
          <div
            className={`p-3 rounded-2xl border text-xs flex items-start gap-2 ${
              sqliteMessage.success
                ? 'bg-[#30D158]/10 border-[#30D158]/30 text-[#30D158]'
                : 'bg-[#FF453A]/10 border-[#FF453A]/30 text-[#FF453A]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{sqliteMessage.text}</span>
          </div>
        )}

        {/* Interactive Read-Only SQL Console */}
        {showSqlConsole && (
          <div className="p-3.5 rounded-2xl bg-black/60 border border-white/[0.08] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Live SQLite Query Console (Read-Only)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    label: 'Top PRs',
                    q: 'SELECT exercise_name, max_weight, estimated_1rm, best_set_reps FROM personal_records ORDER BY estimated_1rm DESC LIMIT 10',
                  },
                  {
                    label: 'Superset Sets',
                    q: 'SELECT w.name AS workout, we.exercise_name, we.superset_id, ws.weight, ws.reps, ws.rpe FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id JOIN workout_sets ws ON ws.workout_exercise_id = we.id WHERE we.superset_id IS NOT NULL ORDER BY w.start_time DESC LIMIT 20',
                  },
                  {
                    label: 'RPE >= 8.5',
                    q: 'SELECT w.name, we.exercise_name, ws.weight, ws.reps, ws.rpe FROM workout_sets ws JOIN workout_exercises we ON we.id = ws.workout_exercise_id JOIN workouts w ON w.id = ws.workout_id WHERE ws.rpe >= 8.5 ORDER BY w.start_time DESC LIMIT 20',
                  },
                  {
                    label: 'Tables',
                    q: "SELECT name, type FROM sqlite_master WHERE type IN ('table','index') ORDER BY type, name",
                  },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleRunSqlQuery(preset.q)}
                    className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[10px] font-semibold text-[#34d399] transition"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={sqlInput}
                onChange={(e) => setSqlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleRunSqlQuery();
                }}
                className="flex-1 px-3 py-2 rounded-xl bg-zinc-950 border border-white/[0.1] text-xs font-mono text-zinc-100 focus:outline-none focus:border-[#10b981]"
                placeholder="SELECT * FROM workouts ORDER BY start_time DESC LIMIT 10"
              />
              <button
                type="button"
                onClick={() => handleRunSqlQuery()}
                className="px-3.5 py-2 rounded-xl ios-btn-primary text-xs font-bold flex items-center gap-1.5 shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Run</span>
              </button>
            </div>

            {sqlError && (
              <div className="text-xs text-[#FF453A] bg-[#FF453A]/10 border border-[#FF453A]/30 rounded-xl p-2.5 font-mono">
                {sqlError}
              </div>
            )}

            {sqlResult && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                  <span>
                    {sqlResult.rowCount} row{sqlResult.rowCount === 1 ? '' : 's'} returned
                  </span>
                  <span>{sqlResult.executionMs} ms</span>
                </div>
                {sqlResult.columns.length > 0 && (
                  <div className="overflow-x-auto max-h-56 rounded-xl border border-white/[0.08]">
                    <table className="w-full text-left text-[11px] font-mono">
                      <thead className="bg-white/[0.06] text-zinc-300">
                        <tr>
                          {sqlResult.columns.map((col) => (
                            <th key={col} className="px-2.5 py-1.5 font-semibold whitespace-nowrap">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {sqlResult.rows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={sqlResult.columns.length}
                              className="px-2.5 py-3 text-center text-zinc-500 font-sans"
                            >
                              No matching rows yet — log a workout to populate this table.
                            </td>
                          </tr>
                        ) : (
                          sqlResult.rows.map((r, rIdx) => (
                            <tr key={rIdx} className="hover:bg-white/[0.03]">
                              {r.map((cell, cIdx) => (
                                <td key={cIdx} className="px-2.5 py-1.5 text-zinc-200 whitespace-nowrap">
                                  {cell === null ? <span className="text-zinc-600">NULL</span> : String(cell)}
                                </td>
                              ))}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* SECTION 1: STRONG CSV IMPORT & EXPORT */}
      <div className="rounded-[28px] ios-glass p-5">
        <div className="flex items-center gap-2 pb-3 border-b border-white/[0.08]">
          <FileSpreadsheet className="w-5 h-5 text-[#10b981]" />
          <h3 className="text-base font-bold text-white">Strong CSV Import &amp; Export</h3>
        </div>
        <p className="text-xs text-zinc-400 mt-3 leading-relaxed">
          100% interoperable with the official Strong app CSV export format. Import past workout histories
          or export all logged sessions at any time.
        </p>

        {/* Import Notification Banner */}
        {importStatus && (
          <div
            className={`mt-4 p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 ${
              importStatus.success
                ? 'bg-emerald-950/40 border-emerald-800/80 text-emerald-300'
                : 'bg-rose-950/40 border-rose-800/80 text-rose-300'
            }`}
          >
            {importStatus.success ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="font-semibold">{importStatus.message}</div>
              {importStatus.details && (
                <div className="text-[11px] text-zinc-400 mt-0.5">{importStatus.details}</div>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
          {/* Export Button */}
          <button
            onClick={handleExportStrongCSV}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-zinc-200 hover:text-white text-xs font-semibold shadow-sm transition active:scale-95"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            Export to Strong.csv
          </button>

          {/* Import Button */}
          <label className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-zinc-200 hover:text-white text-xs font-semibold shadow-sm transition cursor-pointer active:scale-95">
            <Upload className="w-4 h-4 text-teal-400" />
            <span>Import Strong CSV</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* SECTION 2: AUTOMATED WEEKLY DATA PIPELINE EXPORT */}
      <div className="rounded-[28px] ios-glass p-5">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <HardDrive className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-bold text-white">Automated Weekly Data Pipeline</h3>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={pipelineConfig.enabled}
              onChange={(e) => onUpdatePipelineConfig({ enabled: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600" />
          </label>
        </div>

        <p className="text-xs text-zinc-400 mt-3 leading-relaxed">
          Configure automated exports formatted for analytical data pipelines, Python/Pandas scripts,
          and external BI dashboards. Includes normalized relational JSON schemas alongside Strong CSVs.
        </p>

        {/* Directory Sync Status Banner */}
        {dirSyncStatus && (
          <div className="mt-3.5 p-3 rounded-2xl bg-emerald-950/40 border border-emerald-800/80 text-xs text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{dirSyncStatus}</span>
          </div>
        )}

        {/* Pipeline Settings Controls */}
        <div className="mt-4 space-y-3.5">
          <div className="flex items-center justify-between py-2 border-b border-zinc-800/80 text-xs">
            <span className="font-medium text-zinc-300">Export Frequency / Trigger</span>
            <select
              value={pipelineConfig.schedule}
              onChange={(e) =>
                onUpdatePipelineConfig({ schedule: e.target.value as any })
              }
              className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="Sunday">Every Sunday</option>
              <option value="Monday">Every Monday</option>
              <option value="EveryWorkout">After Every Workout</option>
              <option value="Daily">Daily</option>
            </select>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-zinc-800/80 text-xs">
            <div>
              <div className="font-medium text-zinc-300">Local Directory Destination</div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                {pipelineConfig.directoryName
                  ? `Connected folder: "${pipelineConfig.directoryName}"`
                  : 'No local folder connected yet'}
              </div>
            </div>
            <button
              onClick={handleConnectDirectory}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-400 hover:text-white bg-zinc-950 border border-zinc-800 hover:border-zinc-700 rounded-xl transition"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>{pipelineConfig.directoryName ? 'Change Folder' : 'Connect Folder'}</span>
            </button>
          </div>

          {/* Direct Write & Download Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {pipelineConfig.directoryName && (
              <button
                onClick={handleSyncToDirectoryNow}
                disabled={isExporting}
                className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 active:scale-95 transition disabled:opacity-50"
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span>Export Now to Folder</span>
              </button>
            )}

            <button
              onClick={handleDownloadPipelineZip}
              disabled={isExporting}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-zinc-200 hover:text-white text-xs font-bold shadow-sm active:scale-95 transition disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>Download Pipeline Package (.zip)</span>
            </button>
          </div>

          {pipelineConfig.lastExportDate && (
            <div className="text-[11px] text-zinc-500 text-right pt-1">
              Last export: {new Date(pipelineConfig.lastExportDate).toLocaleString()}
            </div>
          )}
        </div>
      </div>

      {/* SECTION 3: APP PREFERENCES */}
      <div className="rounded-[28px] ios-glass p-5">
        <div className="flex items-center gap-2 pb-3 border-b border-zinc-800">
          <Settings className="w-5 h-5 text-emerald-400" />
          <h3 className="text-base font-bold text-white">Workout & UI Preferences</h3>
        </div>

        <div className="mt-4 space-y-3.5 divide-y divide-zinc-800/80">
          {/* Units */}
          <div className="flex items-center justify-between pt-1 text-xs">
            <div>
              <div className="font-semibold text-zinc-200">Weight Units</div>
              <div className="text-[11px] text-zinc-500">Pounds (lbs) or Kilograms (kg)</div>
            </div>
            <div className="flex items-center bg-zinc-950 p-1 rounded-xl border border-zinc-800">
              {(['lbs', 'kg'] as const).map((u) => (
                <button
                  key={u}
                  onClick={() => {
                    if (u === preferences.weightUnit) return;
                    const confirmed = window.confirm(
                      `Switch display units to ${u}? Logged weights stay as the numbers you entered. A 225 lb lift will show as 225 ${u} until a later conversion update.`
                    );
                    if (!confirmed) return;
                    onUpdatePreferences({ weightUnit: u });
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-bold uppercase transition ${
                    preferences.weightUnit === u
                      ? 'bg-emerald-600 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {/* Default Rest Timer */}
          <div className="flex items-center justify-between pt-3 text-xs">
            <div>
              <div className="font-semibold text-zinc-200">Default Rest Interval</div>
              <div className="text-[11px] text-zinc-500">Auto-countdown after completing a set</div>
            </div>
            <select
              value={preferences.defaultRestSeconds}
              onChange={(e) =>
                onUpdatePreferences({ defaultRestSeconds: parseInt(e.target.value, 10) })
              }
              className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500"
            >
              <option value={60}>60 seconds (1:00)</option>
              <option value={90}>90 seconds (1:30)</option>
              <option value={120}>120 seconds (2:00)</option>
              <option value={180}>180 seconds (3:00)</option>
              <option value={300}>300 seconds (5:00)</option>
            </select>
          </div>

          {/* Sound & Vibrate */}
          <div className="flex items-center justify-between pt-3 text-xs">
            <span className="font-semibold text-zinc-200">Sound Effects & Chimes</span>
            <input
              type="checkbox"
              checked={preferences.soundEnabled}
              onChange={(e) => onUpdatePreferences({ soundEnabled: e.target.checked })}
              className="w-4 h-4 rounded accent-emerald-500 text-emerald-600 bg-zinc-950 border-zinc-800 focus:ring-emerald-500"
              aria-label="Sound Effects and Chimes"
            />
          </div>

          <div className="flex items-center justify-between pt-3 text-xs">
            <span className="font-semibold text-zinc-200">Vibration</span>
            <input
              type="checkbox"
              checked={preferences.vibrateEnabled}
              onChange={(e) => onUpdatePreferences({ vibrateEnabled: e.target.checked })}
              className="w-4 h-4 rounded accent-emerald-500 text-emerald-600 bg-zinc-950 border-zinc-800 focus:ring-emerald-500"
              aria-label="Vibration"
            />
          </div>

          <div className="flex items-center justify-between pt-3 text-xs">
            <span className="font-semibold text-zinc-200">Keep Screen Awake During Workouts</span>
            <input
              type="checkbox"
              checked={preferences.keepScreenAwake}
              onChange={(e) => onUpdatePreferences({ keepScreenAwake: e.target.checked })}
              className="w-4 h-4 rounded accent-emerald-500 text-emerald-600 bg-zinc-950 border-zinc-800 focus:ring-emerald-500"
              aria-label="Keep Screen Awake During Workouts"
            />
          </div>

          <div className="flex items-center justify-between pt-3 text-xs">
            <span className="font-semibold text-zinc-200">Auto-Start Rest Timer on Set Completion</span>
            <input
              type="checkbox"
              checked={preferences.timerAutostart}
              onChange={(e) => onUpdatePreferences({ timerAutostart: e.target.checked })}
              className="w-4 h-4 rounded accent-emerald-500 text-emerald-600 bg-zinc-950 border-zinc-800 focus:ring-emerald-500"
            />
          </div>

          {/* Track Body Weight Toggle */}
          <div className="flex items-center justify-between pt-3 text-xs">
            <div className="pr-3">
              <div className="font-semibold text-zinc-200 flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-emerald-400" />
                <span>Track Body Weight</span>
              </div>
              <div className="text-[11px] text-zinc-500">
                Log daily weigh-ins and visualize long-term trends & moving averages in Analytics
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={preferences.trackBodyWeight !== false}
                onChange={(e) => onUpdatePreferences({ trackBodyWeight: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-zinc-950 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500 border border-zinc-800"></div>
            </label>
          </div>

          {/* Quick Training Notes Entry */}
          <div className="flex items-center justify-between pt-3 text-xs border-t border-zinc-850">
            <div className="pr-3">
              <div className="font-semibold text-zinc-200 flex items-center gap-1.5">
                <StickyNote className="w-4 h-4 text-amber-400" />
                <span>Quick Training Notes</span>
              </div>
              <div className="text-[11px] text-zinc-500">
                Jot down technical form cues, nutrition notes, block goals, and reminders
              </div>
            </div>
            {onOpenNotes && (
              <button
                type="button"
                onClick={onOpenNotes}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-amber-400 hover:text-amber-300 transition shrink-0"
              >
                <StickyNote className="w-3.5 h-3.5" />
                <span>Open Notes</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 4: GYM EQUIPMENT & PLATE CALCULATOR DENOMINATIONS */}
      <div className="rounded-[28px] ios-glass p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <Dumbbell className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-bold text-white">Plate Calculator Denominations</h3>
          </div>
          {/* Segmented Unit Selector for editing lbs / kg */}
          <div className="flex items-center bg-zinc-950 p-1 rounded-xl border border-zinc-800">
            {(['lbs', 'kg'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setPlateConfigUnit(u)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase transition ${
                  plateConfigUnit === u
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs text-zinc-400 leading-relaxed">
          Customize which plate weights your gym or home setup possesses. The Plate Calculator
          and quick-access logger bar will optimize sleeve loading using strictly your configured inventory.
        </p>

        {/* Active Plate Inventory */}
        <div>
          <div className="text-xs font-semibold text-zinc-300 mb-2 flex items-center justify-between">
            <span>Active {plateConfigUnit.toUpperCase()} Inventory ({activePlates.length} denominations)</span>
            <span className="text-[11px] text-zinc-500 font-normal">Tap × to remove</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {activePlates.map((plate) => {
              const color = getPlateColor(plate, plateConfigUnit);
              return (
                <div
                  key={plate}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800/90 text-xs font-mono font-bold text-zinc-100 shadow-sm"
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-black/40"
                    style={{ backgroundColor: color }}
                  />
                  <span>
                    {plate} <span className="text-[10px] text-zinc-400 font-sans">{plateConfigUnit}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemovePlate(plate, plateConfigUnit)}
                    className="p-0.5 rounded hover:bg-zinc-800 text-zinc-500 hover:text-rose-400 transition"
                    title={`Remove ${plate} ${plateConfigUnit} plate`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Add Common Plates */}
        <div className="pt-2 border-t border-zinc-800/80">
          <div className="text-[11px] font-semibold text-zinc-400 mb-2">
            Quick Add Common Sizes:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {quickPlates
              .filter((p) => !activePlates.includes(p))
              .map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleAddPlate(p, plateConfigUnit)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-emerald-500/60 text-xs font-mono text-zinc-300 hover:text-emerald-300 transition"
                >
                  <Plus className="w-3 h-3 text-emerald-400" />
                  <span>{p} {plateConfigUnit}</span>
                </button>
              ))}
            {quickPlates.filter((p) => !activePlates.includes(p)).length === 0 && (
              <span className="text-xs text-zinc-500 italic">All standard sizes already in inventory.</span>
            )}
          </div>
        </div>

        {/* Custom Plate Input Form */}
        <div className="pt-2 border-t border-zinc-800/80">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = parseFloat(customPlateInput);
              if (!isNaN(val) && val > 0) {
                handleAddPlate(val, plateConfigUnit);
              }
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <input
                type="number"
                step="any"
                min="0.1"
                placeholder={`Add custom plate (e.g. ${plateConfigUnit === 'lbs' ? '15, 1.25, 0.5' : '1.25, 0.5, 0.25'})...`}
                value={customPlateInput}
                onChange={(e) => setCustomPlateInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
              />
              <span className="absolute right-3 top-2 text-xs text-zinc-500 font-bold uppercase">
                {plateConfigUnit}
              </span>
            </div>
            <button
              type="submit"
              disabled={!customPlateInput || isNaN(parseFloat(customPlateInput))}
              className="flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs font-bold text-white transition active:scale-95 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>
        </div>

        {/* Standard Bar Weight Preference */}
        <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-xs">
          <div>
            <div className="font-semibold text-zinc-200">Default Barbell Weight</div>
            <div className="text-[11px] text-zinc-500">Standard Olympic barbell baseline</div>
          </div>
          <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
            {(plateConfigUnit === 'lbs' ? [45, 35, 25, 15] : [20, 15, 10, 7.5]).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => onUpdatePreferences({ customBarWeight: b })}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition ${
                  (preferences.customBarWeight ?? (plateConfigUnit === 'lbs' ? 45 : 20)) === b
                    ? 'bg-emerald-600 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>

        {/* Presets & Reset */}
        <div className="pt-2 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[11px] text-zinc-500">Gym Equipment Presets:</span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => handleResetPlates('standard', plateConfigUnit)}
              className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 hover:bg-zinc-800 text-[11px] text-zinc-300 font-medium transition"
            >
              Standard Gym
            </button>
            <button
              type="button"
              onClick={() => handleResetPlates('powerlifting', plateConfigUnit)}
              className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 hover:bg-zinc-800 text-[11px] text-zinc-300 font-medium transition"
            >
              Powerlifting (+55/micro)
            </button>
            <button
              type="button"
              onClick={() => handleResetPlates('bumpers', plateConfigUnit)}
              className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 hover:bg-zinc-800 text-[11px] text-zinc-300 font-medium transition"
            >
              Bumper Plates
            </button>
          </div>
        </div>

        {/* Live Sleeve Preview with Customized Inventory */}
        <div className="pt-2 border-t border-zinc-800/80 bg-zinc-950/60 p-3.5 rounded-2xl border border-zinc-800/70">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Live Preview ({previewWeight} {plateConfigUnit})
            </span>
            <span className="text-[11px] font-mono text-emerald-400">
              Each side: {previewCalc.weightPerSide} {plateConfigUnit}
            </span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {previewCalc.platesEachSide.map((p) => (
              <span
                key={p.plateWeight}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-200"
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: p.color }}
                />
                <strong className="text-emerald-400">{p.countEachSide}×</strong> {p.plateWeight} {plateConfigUnit}
              </span>
            ))}
            {previewCalc.remainder > 0 && (
              <span className="text-amber-400 text-xs font-mono">
                (Remainder: {previewCalc.remainder} {plateConfigUnit})
              </span>
            )}
          </div>
        </div>

        {/* SUBSECTION: COMMON TARGET WEIGHTS (1-Tap Presets) */}
        <div className="pt-4 border-t border-zinc-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookmarkPlus className="w-4 h-4 text-emerald-400" />
              <h4 className="text-sm font-bold text-white">Common Target Weights (1-Tap Presets)</h4>
            </div>
            <button
              type="button"
              onClick={() => handleResetCommonTargets(plateConfigUnit)}
              className="text-[11px] text-zinc-400 hover:text-emerald-400 flex items-center gap-1 transition"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Defaults</span>
            </button>
          </div>

          <p className="text-xs text-zinc-400 leading-relaxed">
            Configure saved milestone weights (e.g. 135, 225, 315) for one-tap calculation in active workouts and the plate calculator modal.
          </p>

          {/* Active Target Weights Chips */}
          <div>
            <div className="text-[11px] font-semibold text-zinc-300 mb-2 flex items-center justify-between">
              <span>Saved Targets ({activeTargets.length})</span>
              <span className="text-[10px] text-zinc-500 font-normal">Tap × to remove</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {activeTargets.map((target) => (
                <div
                  key={target}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-zinc-950 border border-emerald-500/25 text-xs font-mono font-bold text-white shadow-sm hover:border-emerald-500/50 transition"
                >
                  <span className="text-emerald-400">{target}</span>
                  <span className="text-[10px] text-zinc-400 font-sans">{plateConfigUnit}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveCommonTarget(target, plateConfigUnit)}
                    className="p-0.5 rounded hover:bg-zinc-800 text-zinc-500 hover:text-rose-400 transition ml-0.5"
                    title={`Remove ${target} ${plateConfigUnit}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Add Suggestions */}
          <div className="pt-2 border-t border-zinc-800/80">
            <div className="text-[11px] font-semibold text-zinc-400 mb-1.5">
              Quick Add Common Milestones:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {quickTargetSuggestions
                .filter((w) => !activeTargets.includes(w))
                .map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => handleAddCommonTarget(w, plateConfigUnit)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-emerald-500/60 text-xs font-mono text-zinc-300 hover:text-emerald-300 transition"
                  >
                    <Plus className="w-3 h-3 text-emerald-400" />
                    <span>{w} {plateConfigUnit}</span>
                  </button>
                ))}
              {quickTargetSuggestions.filter((w) => !activeTargets.includes(w)).length === 0 && (
                <span className="text-xs text-zinc-500 italic">All suggested milestones added.</span>
              )}
            </div>
          </div>

          {/* Custom Target Input Form */}
          <div className="pt-2 border-t border-zinc-800/80">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = parseFloat(customTargetWeightInput);
                if (!isNaN(val) && val > 0) {
                  handleAddCommonTarget(val, plateConfigUnit);
                }
              }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1">
                <input
                  type="number"
                  step="any"
                  min="1"
                  placeholder={`Add custom target weight (e.g. ${plateConfigUnit === 'lbs' ? '185, 275, 335' : '75, 110, 145'})...`}
                  value={customTargetWeightInput}
                  onChange={(e) => setCustomTargetWeightInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                />
                <span className="absolute right-3 top-2 text-xs text-zinc-500 font-bold uppercase">
                  {plateConfigUnit}
                </span>
              </div>
              <button
                type="submit"
                disabled={!customTargetWeightInput || isNaN(parseFloat(customTargetWeightInput))}
                className="flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs font-bold text-white transition active:scale-95 shrink-0"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* SECTION 5: LOCAL DATABASE ENGINE & SECURITY VAULT */}
      <div className="rounded-[28px] ios-glass p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="text-base font-bold text-white">Local-First Database & Security</h3>
              <p className="text-[11px] text-zinc-500">
                IndexedDB v2 with normalized set indexes, PR cache &amp; SHA-256 verification
              </p>
            </div>
          </div>
          {dbDiagnostics?.persisted ? (
            <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-800/80 text-[10px] font-bold text-emerald-400">
              <ShieldCheck className="w-3 h-3" />
              Persistent
            </span>
          ) : (
            <button
              type="button"
              onClick={handleRequestPersistence}
              className="px-2.5 py-1 rounded-full bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-[10px] font-semibold text-zinc-300 transition"
            >
              Lock Persistence
            </button>
          )}
        </div>

        {/* Store Counts Grid */}
        {dbDiagnostics && (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80">
              <div className="text-sm font-black font-mono text-white">{dbDiagnostics.counts.workouts}</div>
              <div className="text-[10px] text-zinc-500 uppercase font-semibold">Workouts</div>
            </div>
            <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80">
              <div className="text-sm font-black font-mono text-teal-400">{dbDiagnostics.counts.sets}</div>
              <div className="text-[10px] text-zinc-500 uppercase font-semibold">Indexed Sets</div>
            </div>
            <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80">
              <div className="text-sm font-black font-mono text-amber-400">{dbDiagnostics.counts.personalRecords}</div>
              <div className="text-[10px] text-zinc-500 uppercase font-semibold">PR Records</div>
            </div>
            <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80 col-span-3 sm:col-span-1">
              <div className="text-sm font-black font-mono text-emerald-400">{dbDiagnostics.counts.exercises}</div>
              <div className="text-[10px] text-zinc-500 uppercase font-semibold">Exercises</div>
            </div>
          </div>
        )}

        {/* Storage Quota & Integrity Check */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-zinc-950 border border-zinc-800/80 text-xs">
          <div>
            <div className="font-semibold text-zinc-200">
              {dbDiagnostics?.usageBytes != null && dbDiagnostics?.quotaBytes != null
                ? `Local Usage: ${(dbDiagnostics.usageBytes / (1024 * 1024)).toFixed(2)} MB / ${Math.round(
                    dbDiagnostics.quotaBytes / (1024 * 1024)
                  ).toLocaleString()} MB`
                : 'IndexedDB v2 Active (Offline Read-Through Cache)'}
            </div>
            {dbDiagnostics?.integrityHash && (
              <div className="text-[10px] font-mono text-zinc-500 mt-0.5 truncate max-w-[260px]">
                SHA-256: {dbDiagnostics.integrityHash.slice(0, 20)}...
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleVerifyIntegrity}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-zinc-200 transition"
          >
            <FileCheck2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Verify Integrity</span>
          </button>
        </div>

        {integrityReport && (
          <div
            className={`p-3 rounded-2xl border text-xs flex items-start gap-2 ${
              integrityReport.valid
                ? 'bg-emerald-950/30 border-emerald-800/60 text-emerald-300'
                : 'bg-amber-950/30 border-amber-800/60 text-amber-300'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">{integrityReport.message}</div>
              <div className="text-[10px] font-mono opacity-80 mt-0.5">
                Digest: {integrityReport.computedHash.slice(0, 24)}...
              </div>
            </div>
          </div>
        )}

        {/* Encrypted AES-256-GCM Local Vault & Snapshot Backup */}
        <div className="pt-2 border-t border-zinc-800/80 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
            <Lock className="w-3.5 h-3.5 text-amber-400" />
            <span>Encrypted Backup Vault (AES-256-GCM) &amp; JSON Snapshot</span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <KeyRound className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="password"
                value={vaultPassphrase}
                onChange={(e) => setVaultPassphrase(e.target.value)}
                placeholder="Vault passphrase (for encrypted export/restore)..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleExportEncryptedVault}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-xs font-semibold text-amber-300 transition whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Export Vault</span>
              </button>
              <button
                type="button"
                onClick={handleExportJsonSnapshot}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-zinc-200 transition whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span>JSON Backup</span>
              </button>
              <button
                type="button"
                onClick={() => vaultFileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-zinc-200 transition whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-400" />
                <span>Restore</span>
              </button>
              <input
                ref={vaultFileInputRef}
                type="file"
                accept=".json"
                onChange={handleVaultRestoreFile}
                className="hidden"
              />
            </div>
          </div>

          {vaultStatus && (
            <div
              className={`p-2.5 rounded-xl border text-xs ${
                vaultStatus.success
                  ? 'bg-emerald-950/30 border-emerald-800/60 text-emerald-300'
                  : 'bg-rose-950/30 border-rose-800/60 text-rose-300'
              }`}
            >
              {vaultStatus.message}
            </div>
          )}
        </div>
      </div>

      {/* SECTION 6: PWA & CROSS-PLATFORM INSTALL READINESS */}
      <div className="rounded-[28px] ios-glass p-5 space-y-3">
        <div className="flex items-center gap-2 pb-3 border-b border-zinc-800">
          <Smartphone className="w-5 h-5 text-emerald-400" />
          <h3 className="text-base font-bold text-white">App Installation &amp; Cross-Platform PWA</h3>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-1">
            <div className="font-semibold text-zinc-200 flex items-center gap-2">
              <span>
                {isInstalled
                  ? 'Running as Installed Standalone App'
                  : isInstallable
                  ? 'Ready for 1-Click Native Installation'
                  : isIOS
                  ? 'iOS / iPadOS Safari Home Screen Ready'
                  : platform === 'desktop-safari'
                  ? 'macOS Safari Dock Install Ready'
                  : 'Offline Service Worker Active'}
              </span>
              {(swRegistered || offlineReady) && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-800 text-[10px] font-bold text-emerald-400">
                  SW Ready
                </span>
              )}
            </div>
            <div className="text-[11px] text-zinc-400">
              Supports offline caching, iPhone/iPad safe areas, Android adaptive icons, and Windows/macOS shortcuts.
            </div>
          </div>
          <div className="shrink-0">
            <PWAInstallButton />
          </div>
        </div>
      </div>

      {/* SECTION 5: FASTAPI / SQLITE BACKEND INTEGRATION */}
      <div className="rounded-[28px] ios-glass p-5">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <Server className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-bold text-white">FastAPI & SQLite Backend Connection</h3>
          </div>
          {/* Status Badge */}
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
              backendStatus.connected
                ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800'
                : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
            }`}
          >
            {backendStatus.connected ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Connected</span>
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-zinc-500" />
                <span>Local Only</span>
              </>
            )}
          </div>
        </div>

        <p className="text-xs text-zinc-400 mt-3 leading-relaxed">
          Full compatibility with your Python FastAPI + SQLModel SQLite backend. Active workout draft
          states sync to <code className="text-emerald-400 font-mono">PUT /api/state/active</code> and completed
          sessions post to <code className="text-emerald-400 font-mono">POST /api/state/complete</code> with RPE,
          warmups, and exercise metadata.
        </p>

        {/* Status Notification Message */}
        {backendStatus.tested && (
          <div
            className={`mt-3.5 p-3 rounded-2xl border text-xs flex items-start gap-2.5 ${
              backendStatus.connected
                ? 'bg-emerald-950/30 border-emerald-800/60 text-emerald-300'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400'
            }`}
          >
            {backendStatus.connected ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <WifiOff className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <div className="font-semibold text-zinc-200">
                {backendStatus.connected ? 'Server Responding' : 'Offline Mode Active'}
              </div>
              <div className="text-[11px] mt-0.5 text-zinc-400">{backendStatus.message}</div>
            </div>
          </div>
        )}

        {/* Backend URL Input & Test Controls */}
        <div className="mt-4 space-y-3">
          <div className="text-xs">
            <label className="block font-semibold text-zinc-300 mb-1.5">
              Backend API Base URL
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={backendUrl}
                onChange={(e) => handleSaveBackendUrl(e.target.value)}
                onBlur={() => {
                  if (backendUrl.trim()) void checkBackendHealth();
                }}
                placeholder="Leave blank for local-only PWA, or enter http://127.0.0.1:8000"
                className="flex-1 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-200 focus:outline-none focus:border-emerald-500 placeholder:text-zinc-600"
              />
              <button
                onClick={checkBackendHealth}
                disabled={isCheckingBackend}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition active:scale-95 disabled:opacity-50"
              >
                <Activity className={`w-3.5 h-3.5 ${isCheckingBackend ? 'animate-spin' : ''}`} />
                <span>{isCheckingBackend ? 'Testing...' : 'Test'}</span>
              </button>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <button
                type="button"
                onClick={() => handleSaveBackendUrl('')}
                className="text-[11px] text-zinc-500 hover:text-emerald-400 underline transition"
              >
                Use local-only PWA (Default)
              </button>
              <span className="text-zinc-700">•</span>
              <button
                type="button"
                onClick={() => handleSaveBackendUrl('http://127.0.0.1:8000')}
                className="text-[11px] text-zinc-500 hover:text-emerald-400 underline transition"
              >
                Set to http://127.0.0.1:8000
              </button>
            </div>
          </div>

          {/* Architecture info pills */}
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-800/80">
            <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80">
              <div className="text-[10px] uppercase font-bold text-teal-400">Draft Sync</div>
              <div className="text-xs font-mono text-zinc-300 mt-0.5">PUT /api/state/active</div>
              <div className="text-[10px] text-zinc-500 mt-0.5">Sends only if the companion answered a one-time check</div>
            </div>
            <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80">
              <div className="text-[10px] uppercase font-bold text-emerald-400">Finish Workout</div>
              <div className="text-xs font-mono text-zinc-300 mt-0.5">POST /api/state/complete</div>
              <div className="text-[10px] text-zinc-500 mt-0.5">Appends to SQLModel SQLite database</div>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 6: REAL-WORLD TESTING & DATA RESET */}
      <div className="rounded-[28px] ios-glass p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <div>
            <h3 className="text-sm font-bold text-white">Workspace State &amp; Reset</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              IronGrindr starts clean without placeholder logs. Load optional demo workouts to preview charts or wipe cleanly.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleLoadDemoData}
            className="min-h-[42px] flex items-center gap-2 px-4 py-2 text-xs font-bold text-[#34d399] bg-[#10b981]/10 hover:bg-[#10b981]/20 border border-[#10b981]/30 rounded-2xl transition active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Load Demo Workouts &amp; Metrics
          </button>
          <button
            onClick={handleClearAllData}
            className="min-h-[42px] flex items-center gap-2 px-4 py-2 text-xs font-bold text-[#FF453A] bg-[#FF453A]/10 hover:bg-[#FF453A]/20 border border-[#FF453A]/30 rounded-2xl transition active:scale-95"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {confirmWipePending ? 'Tap Again to Confirm Full Wipe' : 'Clear All Data (Clean State)'}
          </button>
          {confirmWipePending && (
            <button
              type="button"
              onClick={() => setConfirmWipePending(false)}
              className="px-3 py-2 text-xs font-semibold text-zinc-400 hover:text-white rounded-xl transition"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* SECTION 7: ABOUT, LOCAL-FIRST OPEN SOURCE & NON-MEDICAL DISCLAIMER */}
      <div className="rounded-[28px] ios-glass p-5 space-y-3 border border-emerald-500/20">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="IronGrindr"
              className="w-10 h-10 rounded-[12px] shrink-0"
            />
            <div>
            <h3 className="text-sm font-bold text-white">
              IronGrindr · Local-First &amp; Open Source
            </h3>
            <p className="text-[11px] text-emerald-300/90 mt-0.5">
              For the people who use the gym to work out — doesn&apos;t tell you anyone&apos;s location based on distance in feet!
            </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono font-bold uppercase text-emerald-300">
            Env: {buildEnvLabel}
          </span>
        </div>
        <p className="text-xs text-zinc-400 leading-relaxed">
          <strong className="text-zinc-200">Personal Use &amp; Non-Medical Disclaimer:</strong> IronGrindr is a personal,
          open-source, local-first strength tracking project that I built for personal gym use. I am not a medical
          professional, physical therapist, or certified strength coach. All 1RM estimates, Gainz Cliff plateau metrics,
          and training variation suggestions are informational math models only and do not constitute medical, health, or
          rehabilitation advice.
        </p>
      </div>
    </div>
  );
};
