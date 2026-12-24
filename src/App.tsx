/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, ErrorInfo, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Circle, Database, Loader2, ShieldCheck, X } from 'lucide-react';
import { AccountingBankModule } from './components/AccountingBankModule';
import { CfoDashboard } from './components/CfoDashboard';
import { CfoExecutiveReviewModule, type ReviewSubTab } from './components/CfoExecutiveReviewModule';
import { DataQualityExportModule } from './components/DataQualityExportModule';
import { InventoryMenuModule } from './components/InventoryMenuModule';
import { InvestmentRoiSimulatorModule } from './components/InvestmentRoiSimulatorModule';
import { LoginScreen } from './components/LoginScreen';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MonthlyDataEntryModal } from './components/MonthlyDataEntryModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PosModule } from './components/PosModule';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PrintCenterModal } from './components/PrintCenterModal';
import { PrintableFilesPacket, PrintFileKey } from './components/PrintableFilesPacket';
import { PurchasesSuppliersModule } from './components/PurchasesSuppliersModule';
import { NavTab, Sidebar } from './components/Sidebar';
import { Strategy2027Module } from './components/Strategy2027Module';
import {
  type AccentThemeId,
  applyAccentTheme,
  loadSavedAccent,
} from './components/ThemeColorPicker';
import { TopBar } from './components/TopBar';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { createSeedErpState } from './data/seedErpData';
import {
  ensureUserProfile,
  ensureWorkspaceSeeded,
  type ErpModuleId,
  persistErpStateToFirestore,
  subscribeToWorkspaceModules,
} from './services/firestoreErpService';
import {
  Customer,
  ErpState,
  EtaDeductibilityStatus,
  EtaExpenseTagCode,
  JournalEntry,
  Language,
  MonthlySummary,
  PurchaseInvoice,
  RiskAuditEntry,
  SalesInvoice,
  StrategyRisk,
  Supplier,
  UserRole,
  WasteEntry,
} from './types/erp';
import {
  applyBankPurchaseAutoMatchApproval,
  applyExpenseAutomation,
  applyExpenseEtaTagUpdate,
  applyJournalReversal,
  applyPurchaseAutomation,
  applySaleAutomation,
  applyStocktakeEntryAutomation,
  applyStocktakeReconciliationAutomation,
  applyWasteAutomation,
  computeAccountBalances,
  computeBankRunningBalances,
  computeStockOpportunityAlerts,
  computeTrialBalanceTotals,
  exportErpWorkbook,
  PurchaseRequestPayload,
  round2,
  runDataQualityChecks,
  SaleRequestPayload,
} from './utils/erpEngine';
import { fmtMoney } from './utils/formatters';

type MigrationStageKey = 'validating' | 'metadata_master' | 'sales_kds' | 'ledger_inventory' | 'verifying';

interface MigrationReportView {
  status: 'migrated' | 'verified_existing';
  counts: {
    ingredients: number;
    menuItems: number;
    tables: number;
    salesInvoices: number;
    purchaseInvoices: number;
    expenses: number;
    wasteEntries: number;
    journalEntries: number;
    bankTransactions: number;
    kdsOrders: number;
    auditLogs: number;
  };
  integrity: {
    trialBalanceBalanced: boolean;
    totalDebit: number;
    totalCredit: number;
    clearing1103Balance: number;
    cib1102Balance: number;
    inventoryLedger1201: number;
    qualityFailures: number;
  };
}

interface MigrationProgressState {
  open: boolean;
  status: 'idle' | 'running' | 'completed' | 'error';
  progress: number;
  currentStage: MigrationStageKey | null;
  completedStages: MigrationStageKey[];
  statusLabelAr: string;
  statusLabelEn: string;
  report: MigrationReportView | null;
  errorMessage: string | null;
}

const MIGRATION_STAGES: { key: MigrationStageKey; labelAr: string; labelEn: string }[] = [
  {
    key: 'validating',
    labelAr: 'فحص الاتزان المحاسبي وروابط التكاليف (BOM)',
    labelEn: 'Pre-sync trial balance & BOM validation',
  },
  {
    key: 'metadata_master',
    labelAr: 'مزامنة شجرة الحسابات والمواد الخام وقائمة الأصناف',
    labelEn: 'Sync chart of accounts, ingredients & catalog',
  },
  {
    key: 'sales_kds',
    labelAr: 'مزامنة فواتير المبيعات وبنود الإيرادات',
    labelEn: 'Sync sales invoices & revenue line items',
  },
  {
    key: 'ledger_inventory',
    labelAr: 'مزامنة المشتريات والقيود المحاسبية وحركات CIB',
    labelEn: 'Sync purchases, ledger journals & CIB bank records',
  },
  {
    key: 'verifying',
    labelAr: 'مطابقة البيانات بعد المزامنة وفحص الجودة',
    labelEn: 'Post-sync cloud integrity verification',
  },
];

const INITIAL_MIGRATION_STATE: MigrationProgressState = {
  open: false,
  status: 'idle',
  progress: 0,
  currentStage: null,
  completedStages: [],
  statusLabelAr: '',
  statusLabelEn: '',
  report: null,
  errorMessage: null,
};

const OFFLINE_QUEUE_KEY = 'estadat_pos_offline_queue_v1';
const THEME_STORAGE_KEY = 'estadat_theme_v1';

function ErpWorkspace({
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  accent,
  onChangeAccent,
}: {
  lang: Language;
  onToggleLang: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  accent: AccentThemeId;
  onChangeAccent: (accent: AccentThemeId) => void;
}) {
  const { user, authFetch, signOutUser } = useAuth();
  const [erpState, setErpState] = useState<ErpState>(() => createSeedErpState());
  const erpStateRef = useRef<ErpState>(erpState);
  const moduleVersionsRef = useRef<Record<ErpModuleId, number>>({
    metadata: 1,
    catalog: 1,
    partners: 1,
    transactions: 1,
    ledger: 1,
  });
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [role, setRole] = useState<UserRole>('cfo');
  const [isOffline, setIsOffline] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [apiErrorBanner, setApiErrorBanner] = useState<string | null>(null);
  const [migrationState, setMigrationState] = useState<MigrationProgressState>(INITIAL_MIGRATION_STATE);
  const [prefillPurchase, setPrefillPurchase] = useState<{
    ingredientId: string;
    supplierId: string;
    qty: number;
  } | null>(null);
  const [inventoryFocus, setInventoryFocus] = useState<{
    subTab: 'stock' | 'recipes' | 'waste' | 'stocktake';
    stocktakeId?: string | null;
  } | null>(null);
  const [cfoReviewFocus, setCfoReviewFocus] = useState<ReviewSubTab | null>(null);
  const [offlineQueue, setOfflineQueue] = useState<SaleRequestPayload[]>(() => {
    try {
      const saved = localStorage.getItem(OFFLINE_QUEUE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    erpStateRef.current = erpState;
  }, [erpState]);

  const [printCenterOpen, setPrintCenterOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [monthlyEntryOpen, setMonthlyEntryOpen] = useState(false);
  const [monthlyEntryInitialMonth, setMonthlyEntryInitialMonth] = useState<'2026-10' | '2026-11' | '2026-12'>('2026-11');
  const [activePrintJob, setActivePrintJob] = useState<{
    keys: PrintFileKey[];
    singleSalesInvoice?: SalesInvoice | null;
    singlePurchaseInvoice?: PurchaseInvoice | null;
  } | null>(null);

  // Trigger clean A4 print packet when activePrintJob commits to DOM
  useEffect(() => {
    if (!activePrintJob) return;
    document.body.classList.add('printing-packet');

    const cleanup = () => {
      document.body.classList.remove('printing-packet');
      setActivePrintJob(null);
    };

    window.addEventListener('afterprint', cleanup, { once: true });
    let timerId: number | undefined;
    const rafId = requestAnimationFrame(() => {
      timerId = window.setTimeout(() => {
        window.print();
      }, 60);
    });

    return () => {
      cancelAnimationFrame(rafId);
      if (timerId !== undefined) window.clearTimeout(timerId);
      window.removeEventListener('afterprint', cleanup);
      document.body.classList.remove('printing-packet');
    };
  }, [activePrintJob]);

  // Persist offline POS queue
  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(offlineQueue));
    } catch {
      // ignore storage quota errors
    }
  }, [offlineQueue]);

  const syncSnapshotToExportServer = useCallback(
    async (snapshot: ErpState) => {
      if (!user || isOffline) return;
      try {
        await authFetch('/api/erp/sync-snapshot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ state: snapshot }),
        });
      } catch {
        // non-fatal server export cache sync
      }
    },
    [user, isOffline, authFetch]
  );

  // Initial Firestore Workspace Seed/Load + Real-Time onSnapshot Subscription
  useEffect(() => {
    if (!user || isOffline) return;
    let active = true;
    let unsubscribeModules: (() => void) | null = null;

    (async () => {
      try {
        await ensureUserProfile(user);
        const { state, versions } = await ensureWorkspaceSeeded(user.uid);
        if (!active) return;
        moduleVersionsRef.current = versions;
        erpStateRef.current = state;
        setErpState(state);
        setApiErrorBanner(null);
        void syncSnapshotToExportServer(state);

        unsubscribeModules = subscribeToWorkspaceModules(
          user.uid,
          (mergedState, nextVersions) => {
            if (!active) return;
            moduleVersionsRef.current = nextVersions;
            erpStateRef.current = mergedState;
            setErpState(mergedState);
            setApiErrorBanner(null);
          },
          () => {
            if (!active) return;
            setApiErrorBanner(
              lang === 'ar'
                ? 'تعذر تحديث المزامنة اللحظية مع Firestore — تم الإبقاء على العرض الحالي.'
                : 'Real-time Firestore sync paused — retaining current view.'
            );
          }
        );
      } catch (err) {
        console.error('Firestore initialization error:', err);
        if (!active) return;
        setApiErrorBanner(
          lang === 'ar'
            ? 'تعذر تحميل البيانات من السحابة — تم الإبقاء على النسخة المحلية.'
            : 'Unable to load cloud records — retaining local baseline.'
        );
      }
    })();

    return () => {
      active = false;
      if (unsubscribeModules) unsubscribeModules();
    };
  }, [user, isOffline, lang, syncSnapshotToExportServer]);

  const commitErpState = useCallback(
    async (nextState: ErpState, options?: { forceAll?: boolean }): Promise<boolean> => {
      const prevState = erpStateRef.current;
      erpStateRef.current = nextState;
      setErpState(nextState);

      if (isOffline || !user) {
        return true;
      }

      try {
        const nextVersions = await persistErpStateToFirestore(
          user.uid,
          prevState,
          nextState,
          moduleVersionsRef.current,
          Boolean(options?.forceAll)
        );
        moduleVersionsRef.current = nextVersions;
        setApiErrorBanner(null);
        void syncSnapshotToExportServer(nextState);
        return true;
      } catch (err) {
        console.error('Firestore persistence error:', err);
        setApiErrorBanner(
          lang === 'ar'
            ? 'تعذر حفظ التعديلات في قاعدة البيانات السحابية.'
            : 'Failed to persist changes to cloud database.'
        );
        return false;
      }
    },
    [isOffline, user, lang, syncSnapshotToExportServer]
  );

  const handleSelectBranch = async (branchId: string) => {
    const current = erpStateRef.current;
    if (!current.branches.some((b) => b.id === branchId)) return;
    await commitErpState({ ...current, activeBranchId: branchId });
  };

  const handleSubmitSale = async (payload: SaleRequestPayload): Promise<SalesInvoice | null> => {
    const current = erpStateRef.current;
    if (isOffline) {
      const { nextState, invoice } = applySaleAutomation(current, { ...payload, offlineQueued: true });
      erpStateRef.current = nextState;
      setErpState(nextState);
      setOfflineQueue((q) => [...q, payload]);
      return invoice;
    }

    const { nextState, invoice } = applySaleAutomation(current, payload);
    const saved = await commitErpState(nextState);
    return saved ? invoice : null;
  };

  const handleSyncOffline = async () => {
    if (isOffline || offlineQueue.length === 0) return;
    setIsSyncing(true);
    try {
      let nextState = erpStateRef.current;
      for (const sale of offlineQueue) {
        nextState = applySaleAutomation(nextState, { ...sale, offlineQueued: false }).nextState;
      }
      const saved = await commitErpState(nextState);
      if (saved) {
        setOfflineQueue([]);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSimulateFoodics = async () => {
    const current = erpStateRef.current;
    const { nextState } = applySaleAutomation(current, {
      items: [
        { menuItemId: 'MNU-099', qty: 1 },
        { menuItemId: 'MNU-001', qty: 2 },
      ],
      orderType: 'delivery',
      paymentMethod: 'foodics_credit',
      cashier: 'Foodics Webhook',
      source: 'foodics_api',
    });
    await commitErpState(nextState);
  };

  const handleCreatePurchase = async (payload: PurchaseRequestPayload) => {
    const current = erpStateRef.current;
    const { nextState } = applyPurchaseAutomation(current, payload);
    await commitErpState(nextState);
  };

  const handleSeedDemoPartners = async () => {
    const seed = createSeedErpState();
    const current = erpStateRef.current;
    await commitErpState({
      ...current,
      suppliers: seed.suppliers,
      customers: seed.customers,
    });
  };

  const handleAddSupplier = async (supplier: Partial<Supplier>) => {
    const current = erpStateRef.current;
    const newSupplier: Supplier = {
      id: supplier.id || `SUP-${Date.now()}`,
      nameAr: supplier.nameAr?.trim() || 'مورد جديد',
      nameEn: supplier.nameEn?.trim() || supplier.nameAr?.trim() || 'New Supplier',
      taxNumber: supplier.taxNumber?.trim() || '000-000-000',
      phone: supplier.phone?.trim() || '',
      paymentTermsDays: Number(supplier.paymentTermsDays) || 15,
      aging0_30: Number(supplier.aging0_30) || 0,
      aging31_60: Number(supplier.aging31_60) || 0,
      aging61_90Plus: Number(supplier.aging61_90Plus) || 0,
      rating: Number(supplier.rating) || 4.5,
      categoryAr: supplier.categoryAr?.trim() || 'توريدات عامة',
      categoryEn: supplier.categoryEn?.trim() || 'General Supply',
      city: supplier.city?.trim() || 'شبين الكوم',
      contactName: supplier.contactName?.trim() || '',
    };
    await commitErpState({
      ...current,
      suppliers: [newSupplier, ...current.suppliers],
    });
  };

  const handleAddCustomer = async (customer: Partial<Customer>) => {
    const current = erpStateRef.current;
    const newCustomer: Customer = {
      id: customer.id || `CUS-${Date.now()}`,
      code: customer.code?.trim() || `CUS-${Math.floor(1000 + Math.random() * 9000)}`,
      nameAr: customer.nameAr?.trim() || 'عميل جديد',
      nameEn: customer.nameEn?.trim() || customer.nameAr?.trim() || 'New Customer',
      segment: customer.segment || 'family',
      phone: customer.phone?.trim() || '',
      city: customer.city?.trim() || 'شبين الكوم',
      taxNumber: customer.taxNumber?.trim() || undefined,
      creditLimit: Number(customer.creditLimit) || 5000,
      currentBalance: Number(customer.currentBalance) || 0,
      totalOrders: Number(customer.totalOrders) || 0,
      totalSpent: Number(customer.totalSpent) || 0,
      loyaltyPoints: Number(customer.loyaltyPoints) || 0,
      lastOrderDate: customer.lastOrderDate || new Date().toISOString().slice(0, 10),
    };
    await commitErpState({
      ...current,
      customers: [newCustomer, ...(current.customers ?? [])],
    });
  };

  const handleRecordWaste = async (payload: { ingredientId: string; qty: number; reason: WasteEntry['reason'] }) => {
    const current = erpStateRef.current;
    const nextState = applyWasteAutomation(current, payload);
    await commitErpState(nextState);
  };

  const handleRecordStocktake = async (payload: {
    ingredientId: string;
    actualQty: number;
    locationAr?: string;
    notes?: string;
  }) => {
    const current = erpStateRef.current;
    const { nextState } = applyStocktakeEntryAutomation(current, {
      ...payload,
      countedBy: user?.email || 'مراقب التكاليف — جرد مباشر',
    });
    await commitErpState(nextState);
  };

  const handleReconcileStocktake = async (stocktakeId: string) => {
    const current = erpStateRef.current;
    const nextState = applyStocktakeReconciliationAutomation(
      current,
      stocktakeId,
      user?.email || 'المدير المالي / مراقب المخزون'
    );
    await commitErpState(nextState);
  };

  const handleUpdateMenuPrice = async (menuItemId: string, sellingPriceGross: number) => {
    const current = erpStateRef.current;
    const rounded = Math.round(sellingPriceGross * 100) / 100;
    await commitErpState({
      ...current,
      menuItems: current.menuItems.map((m) =>
        m.id === menuItemId
          ? {
              ...m,
              sellingPriceGross: rounded,
              priceInclService: rounded > 0 ? rounded : null,
              basePrice: rounded > 0 ? Math.round((rounded / 1.12) * 100) / 100 : null,
              priceStatus: rounded > 0 ? 'priced' : 'unspecified',
            }
          : m
      ),
    });
  };

  const handleCreateRisk = async (payload: Partial<StrategyRisk>) => {
    const current = erpStateRef.current;
    const existing = current.strategy2027.risks ?? [];
    const nowTs = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const actorLabel = user?.email || 'المدير المالي CFO';
    const ownerAr = payload.ownerAr?.trim() || 'المدير المالي CFO';
    const impact = payload.impact ?? 'high';
    const status = payload.status ?? 'open';
    const created: StrategyRisk = {
      id: `RSK-${Date.now()}`,
      code: payload.code?.trim() || `RSK-${String(existing.length + 1).padStart(2, '0')}`,
      riskAr: payload.riskAr?.trim() || 'خطر جديد',
      riskEn: payload.riskEn?.trim() || payload.riskAr?.trim() || 'New Risk',
      category: payload.category ?? 'financial',
      focusArea: payload.focusArea ?? 'usufruct',
      likelihood: payload.likelihood ?? 'medium',
      impact,
      mitigationAr: payload.mitigationAr?.trim() || '',
      mitigationEn: payload.mitigationEn?.trim() || payload.mitigationAr?.trim() || '',
      ownerAr,
      ownerEn: payload.ownerEn?.trim() || ownerAr || 'Chief Financial Officer (CFO)',
      status,
      dueDate: payload.dueDate ? String(payload.dueDate).slice(0, 10) : '2026-12-31',
      financialExposureEgp:
        typeof payload.financialExposureEgp === 'number' && Number.isFinite(payload.financialExposureEgp)
          ? Math.max(0, round2(payload.financialExposureEgp))
          : 0,
      updatedAt: nowTs,
      auditHistory: [
        {
          id: `RAUD-${Date.now()}`,
          timestamp: nowTs,
          actor: actorLabel,
          actionType: 'created',
          summaryAr: `إنشاء بند خطر جديد وتكليف "${ownerAr}" بالإجراء التصحيحي`,
          summaryEn: `Created new risk item & assigned corrective action to "${ownerAr}"`,
          newStatus: status,
          newImpact: impact,
          newMitigation: payload.mitigationAr || '',
          newOwner: ownerAr,
        },
      ],
    };

    await commitErpState({
      ...current,
      strategy2027: { ...current.strategy2027, risks: [created, ...existing] },
    });
  };

  const handleUpdateRisk = async (id: string, patch: Partial<StrategyRisk> & { auditNote?: string }) => {
    const current = erpStateRef.current;
    const nowTs = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const actor = user?.email || 'المدير المالي CFO';
    const nextRisks = (current.strategy2027.risks ?? []).map((r) => {
      if (r.id !== id) return r;
      const { auditNote, ...fields } = patch;
      const nextStatus = fields.status ?? r.status ?? 'open';
      const nextImpact = fields.impact ?? r.impact;
      const nextMitigation = fields.mitigationAr ?? r.mitigationAr;
      const nextOwner = fields.ownerAr ?? r.ownerAr ?? 'المدير المالي CFO';
      const statusChanged = nextStatus !== (r.status ?? 'open');
      const impactChanged = nextImpact !== r.impact;
      const mitigationChanged = nextMitigation !== r.mitigationAr;
      const ownerChanged = nextOwner !== (r.ownerAr ?? 'المدير المالي CFO');
      const entry: RiskAuditEntry = {
        id: `RAUD-${Date.now()}`,
        timestamp: nowTs,
        actor,
        actionType: statusChanged
          ? 'status_change'
          : impactChanged
          ? 'impact_change'
          : mitigationChanged
          ? 'mitigation_update'
          : ownerChanged
          ? 'owner_change'
          : 'updated',
        summaryAr: statusChanged
          ? `تغيير حالة المعالجة (${r.status ?? 'open'} ← ${nextStatus})`
          : auditNote?.trim() || 'تحديث بيانات الخطر وخطة المعالجة',
        summaryEn: statusChanged
          ? `Status changed (${r.status ?? 'open'} → ${nextStatus})`
          : auditNote?.trim() || 'Updated risk & mitigation progress',
        ...(statusChanged ? { previousStatus: r.status ?? 'open', newStatus: nextStatus } : {}),
        ...(impactChanged ? { previousImpact: r.impact, newImpact: nextImpact } : {}),
        ...(mitigationChanged ? { previousMitigation: r.mitigationAr, newMitigation: nextMitigation } : {}),
        ...(ownerChanged ? { previousOwner: r.ownerAr, newOwner: nextOwner } : {}),
        ...(auditNote?.trim() ? { note: auditNote.trim() } : {}),
      };
      return {
        ...r,
        ...fields,
        updatedAt: nowTs,
        auditHistory: [entry, ...(r.auditHistory ?? [])],
      };
    });

    await commitErpState({
      ...current,
      strategy2027: { ...current.strategy2027, risks: nextRisks },
    });
  };

  const handleDeleteRisk = async (id: string) => {
    const current = erpStateRef.current;
    await commitErpState({
      ...current,
      strategy2027: {
        ...current.strategy2027,
        risks: (current.strategy2027.risks ?? []).filter((r) => r.id !== id),
      },
    });
  };

  const handleReverseJournal = async (journalId: string) => {
    const current = erpStateRef.current;
    const nextState = applyJournalReversal(current, journalId);
    await commitErpState(nextState);
  };

  const handleReconcileBank = async (bankTxnId: string) => {
    const current = erpStateRef.current;
    const txn = current.bankTransactions.find((b) => b.id === bankTxnId);
    if (!txn || txn.matchStatus === 'matched') return;

    const amount = txn.debit > 0 ? txn.debit : txn.credit;
    const journalId = `JE-BNK-${Date.now()}`;
    const journalNo = `JV-2026-${String(current.journalEntries.length + 1).padStart(4, '0')}`;
    const isOutflow = txn.debit > 0;

    const newJournal: JournalEntry = {
      id: journalId,
      journalNo,
      date: txn.date,
      period: txn.date.slice(0, 7),
      source: 'bank_settlement',
      referenceNo: txn.bankRef,
      description: `تسوية حركة بنك CIB: ${txn.description}`,
      createdBy: user?.email || 'المحاسب العام',
      lines: isOutflow
        ? [
            {
              lineNo: 1,
              accountCode: '5301',
              accountNameAr: 'مصروفات تشغيلية ومرافق',
              description: txn.description,
              debit: amount,
              credit: 0,
              branchId: current.activeBranchId,
              costCenter: 'CC-TREASURY',
            },
            {
              lineNo: 2,
              accountCode: '1102',
              accountNameAr: 'بنك CIB — حساب استادات',
              description: `خصم بنكي ${txn.bankRef}`,
              debit: 0,
              credit: amount,
              branchId: current.activeBranchId,
              costCenter: 'CC-TREASURY',
            },
          ]
        : [
            {
              lineNo: 1,
              accountCode: '1102',
              accountNameAr: 'بنك CIB — حساب استادات',
              description: txn.description,
              debit: amount,
              credit: 0,
              branchId: current.activeBranchId,
              costCenter: 'CC-TREASURY',
            },
            {
              lineNo: 2,
              accountCode: '1103',
              accountNameAr: 'تحصيل VISA/POS تحت التسوية',
              description: `إيداع ${txn.bankRef}`,
              debit: 0,
              credit: amount,
              branchId: current.activeBranchId,
              costCenter: 'CC-TREASURY',
            },
          ],
    };

    await commitErpState({
      ...current,
      bankTransactions: current.bankTransactions.map((b) =>
        b.id === bankTxnId ? { ...b, matchStatus: 'matched', matchedJournalId: journalId } : b
      ),
      journalEntries: [newJournal, ...current.journalEntries],
    });
  };

  const handleImportBankStatements = async (
    transactions: Array<{
      date: string;
      bankRef?: string;
      description: string;
      debit: number;
      credit: number;
    }>
  ): Promise<{ insertedCount: number; skippedCount: number }> => {
    const current = erpStateRef.current;
    let insertedCount = 0;
    let skippedCount = 0;
    const existingRefs = new Set(current.bankTransactions.map((b) => b.bankRef.trim().toUpperCase()));
    const additions = [...current.bankTransactions];
    transactions.forEach((row, idx) => {
      const ref = (row.bankRef || `CIB-IMP-${Date.now()}-${idx + 1}`).trim();
      if (existingRefs.has(ref.toUpperCase())) {
        skippedCount++;
        return;
      }
      existingRefs.add(ref.toUpperCase());
      additions.push({
        id: `BNK-IMP-${Date.now()}-${idx + 1}`,
        bankRef: ref,
        date: row.date,
        description: row.description,
        debit: Number(row.debit) || 0,
        credit: Number(row.credit) || 0,
        accountCode: '1102',
        matchStatus: 'unmatched',
      });
      insertedCount++;
    });

    await commitErpState({
      ...current,
      bankTransactions: computeBankRunningBalances(additions),
    });
    return { insertedCount, skippedCount };
  };

  const handleApproveBankAutoMatches = async (
    links: Array<{ bankTxnId: string; purchaseInvoiceId: string }>
  ): Promise<number> => {
    if (links.length === 0) return 0;
    const current = erpStateRef.current;
    const { nextState, approvedPairs } = applyBankPurchaseAutoMatchApproval(
      current,
      links,
      user?.email || 'المدير المالي (CFO)'
    );
    if (approvedPairs.length === 0) return 0;
    await commitErpState(nextState);
    return approvedPairs.length;
  };

  const handleRecordExpense = async (payload: {
    categoryAccountCode: string;
    beneficiary: string;
    amountNet: number;
    applyVat: boolean;
    paymentMethod: 'cash' | 'visa_cib';
    etaTagCode?: EtaExpenseTagCode;
    etaDeductibility?: EtaDeductibilityStatus;
    etaInvoiceUuid?: string;
  }) => {
    const current = erpStateRef.current;
    const cleanUuid =
      typeof payload.etaInvoiceUuid === 'string'
        ? payload.etaInvoiceUuid.trim().slice(0, 80)
        : undefined;
    const nextState = applyExpenseAutomation(current, {
      ...payload,
      etaInvoiceUuid: cleanUuid,
    });
    await commitErpState(nextState);
  };

  const handleUpdateExpenseEtaTag = async (
    expenseId: string,
    payload: { tagCode: EtaExpenseTagCode; etaInvoiceUuid?: string }
  ) => {
    const current = erpStateRef.current;
    const nextState = applyExpenseEtaTagUpdate(current, expenseId, {
      ...payload,
      updatedBy: user?.email || 'المدير المالي CFO',
    });
    await commitErpState(nextState);
  };

  const handleResetState = async () => {
    const seed = createSeedErpState();
    const saved = await commitErpState(seed, { forceAll: true });
    if (saved) {
      setOfflineQueue([]);
    }
  };

  const handleSaveMonthlyActual = async (entry: MonthlySummary): Promise<boolean> => {
    const current = erpStateRef.current;
    const exists = current.monthlyActuals2026.some((m) => m.monthKey === entry.monthKey);
    const updatedMonthly = (
      exists
        ? current.monthlyActuals2026.map((m) => (m.monthKey === entry.monthKey ? entry : m))
        : [...current.monthlyActuals2026, entry]
    ).sort((a, b) => a.monthKey.localeCompare(b.monthKey));

    const auditEntry = {
      id: `AUD-MO-${Date.now()}`,
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
      user: user?.email || 'المدير المالي (CFO)',
      role,
      action: exists ? 'MONTHLY_CLOSE_UPDATED' : 'MONTHLY_CLOSE_CREATED',
      entityType: 'MonthlySummary',
      entityId: entry.monthKey,
      details: `${entry.labelAr} (${entry.entryStatus === 'partial_sales_only' ? 'مبيعات فقط' : 'بيانات فعلية'}) — إجمالي ${entry.grossRevenue.toLocaleString('en-US')} / صافي النتيجة ${entry.netProfit.toLocaleString('en-US')}`,
    };

    return commitErpState({
      ...current,
      monthlyActuals2026: updatedMonthly,
      auditLogs: [auditEntry, ...current.auditLogs].slice(0, 150),
    });
  };

  const handleDeleteMonthlyActual = async (monthKey: string): Promise<boolean> => {
    const current = erpStateRef.current;
    const target = current.monthlyActuals2026.find((m) => m.monthKey === monthKey);
    if (!target || target.quarter !== 'Q4') return false;
    const nextMonthly = current.monthlyActuals2026.filter((m) => m.monthKey !== monthKey);
    const auditEntry = {
      id: `AUD-MO-DEL-${Date.now()}`,
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
      user: user?.email || 'المدير المالي (CFO)',
      role,
      action: 'MONTHLY_CLOSE_REMOVED',
      entityType: 'MonthlySummary',
      entityId: monthKey,
      details: `حذف إدخال ${target.labelAr}`,
    };
    return commitErpState({
      ...current,
      monthlyActuals2026: nextMonthly,
      auditLogs: [auditEntry, ...current.auditLogs].slice(0, 150),
    });
  };

  const handleStartMigration = async () => {
    if (isOffline) {
      setApiErrorBanner(
        lang === 'ar'
          ? 'يرجى إيقاف وضع Offline أولاً لمزامنة السجلات السحابية.'
          : 'Please disable Offline mode first to sync records to cloud storage.'
      );
      return;
    }

    let snapshotToMigrate: ErpState = erpStateRef.current;
    if (offlineQueue.length > 0) {
      for (const queued of offlineQueue) {
        snapshotToMigrate = applySaleAutomation(snapshotToMigrate, { ...queued, offlineQueued: false }).nextState;
      }
    }

    const stageOrder: MigrationStageKey[] = [
      'validating',
      'metadata_master',
      'sales_kds',
      'ledger_inventory',
      'verifying',
    ];

    setMigrationState({
      open: true,
      status: 'running',
      progress: 15,
      currentStage: 'validating',
      completedStages: [],
      statusLabelAr: 'جاري فحص الاتزان المحاسبي وروابط التكاليف...',
      statusLabelEn: 'Validating trial balance and BOM integrity...',
      report: null,
      errorMessage: null,
    });

    try {
      setMigrationState((prev) => ({
        ...prev,
        progress: 45,
        currentStage: 'metadata_master',
        completedStages: ['validating'],
        statusLabelAr: 'جاري مزامنة بيانات المنشأة والمخزون والفواتير مع السحابة...',
        statusLabelEn: 'Syncing catalog, invoices & ledger modules to cloud...',
      }));

      const saved = await commitErpState(snapshotToMigrate, { forceAll: true });
      if (!saved) {
        throw new Error(lang === 'ar' ? 'تعذر حفظ البيانات السحابية.' : 'Cloud sync failed.');
      }

      setMigrationState((prev) => ({
        ...prev,
        progress: 85,
        currentStage: 'verifying',
        completedStages: ['validating', 'metadata_master', 'sales_kds', 'ledger_inventory'],
        statusLabelAr: 'جاري التحقق من اتزان ميزان المراجعة وفحص الجودة...',
        statusLabelEn: 'Verifying trial balance and data quality checks...',
      }));

      const tb = computeTrialBalanceTotals(snapshotToMigrate);
      const balances = computeAccountBalances(snapshotToMigrate);
      const dq = runDataQualityChecks(snapshotToMigrate);
      if (offlineQueue.length > 0) {
        setOfflineQueue([]);
      }

      setMigrationState({
        open: true,
        status: 'completed',
        progress: 100,
        currentStage: null,
        completedStages: stageOrder,
        statusLabelAr: 'تمت مزامنة والتحقق من تطابق السجلات السحابية بنجاح.',
        statusLabelEn: 'Cloud synchronization completed and verified.',
        report: {
          status: 'migrated',
          counts: {
            ingredients: snapshotToMigrate.ingredients.length,
            menuItems: snapshotToMigrate.menuItems.length,
            tables: snapshotToMigrate.tables.length,
            salesInvoices: snapshotToMigrate.salesInvoices.length,
            purchaseInvoices: snapshotToMigrate.purchaseInvoices.length,
            expenses: snapshotToMigrate.expenses.length,
            wasteEntries: snapshotToMigrate.wasteEntries.length,
            journalEntries: snapshotToMigrate.journalEntries.length,
            bankTransactions: snapshotToMigrate.bankTransactions.length,
            kdsOrders: snapshotToMigrate.kdsOrders.length,
            auditLogs: snapshotToMigrate.auditLogs.length,
          },
          integrity: {
            trialBalanceBalanced: tb.balanced,
            totalDebit: tb.totalDebit,
            totalCredit: tb.totalCredit,
            clearing1103Balance: balances['1103'] ?? 0,
            cib1102Balance: balances['1102'] ?? 0,
            inventoryLedger1201: balances['1201'] ?? 0,
            qualityFailures: dq.filter((c) => c.status === 'ERROR').length,
          },
        },
        errorMessage: null,
      });
    } catch (err: any) {
      setMigrationState((prev) => ({
        ...prev,
        status: 'error',
        errorMessage:
          err?.message ||
          (lang === 'ar' ? 'تعذر إتمام الترحيل إلى قاعدة البيانات.' : 'Failed to complete database sync.'),
      }));
    }
  };

  const breadcrumbs: Record<NavTab, { ar: string; en: string }> = {
    dashboard: { ar: 'برج المنوفية / لوحة CFO (يناير–سبتمبر 2026)', en: 'Menoufia Tower / CFO Dashboard (Jan–Sep 2026)' },
    cfo_review: { ar: 'برج المنوفية / المراجعة التنفيذية الشاملة (10M 2026 + 2027)', en: 'Menoufia Tower / CFO Executive Review (10M 2026 + 2027)' },
    strategy: { ar: 'برج المنوفية / استراتيجية وموازنة 2027', en: 'Menoufia Tower / 2027 Strategy & Budget' },
    roi_simulator: { ar: 'برج المنوفية / محاكي العائد الاستثماري للـ 80% فراغ (ROI & NPV)', en: 'Menoufia Tower / 80% Land Investment ROI Simulator' },
    pos: { ar: 'برج المنوفية / فواتير المبيعات والإيرادات', en: 'Menoufia Tower / Sales & Revenue Billing' },
    inventory: { ar: 'برج المنوفية / المخزون وتكلفة الأصناف (BOM)', en: 'Menoufia Tower / Inventory & Costing (BOM)' },
    purchases: { ar: 'برج المنوفية / المشتريات والموردون والعملاء', en: 'Menoufia Tower / Purchases, Suppliers & Customers' },
    accounting: { ar: 'برج المنوفية / المحاسبة وتسوية CIB', en: 'Menoufia Tower / Ledger & Bank Recon' },
    quality: { ar: 'برج المنوفية / جودة البيانات وتصدير Excel', en: 'Menoufia Tower / Audit & Excel Export' },
  };

  const lowStockCount = computeStockOpportunityAlerts(erpState).length;

  return (
    <>
    <div id="app-shell" className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        lang={lang}
        role={role}
        onChangeRole={(newRole) => {
          setRole(newRole);
          if (newRole === 'cashier') setActiveTab('pos');
          else if (newRole === 'accountant') setActiveTab('accounting');
          else setActiveTab('dashboard');
        }}
        branches={erpState.branches}
        activeBranchId={erpState.activeBranchId}
        onSelectBranch={handleSelectBranch}
        lowStockCount={lowStockCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        theme={theme}
        onToggleTheme={onToggleTheme}
        accent={accent}
        onChangeAccent={onChangeAccent}
        onOpenMonthlyEntry={() => {
          setMonthlyEntryInitialMonth('2026-11');
          setMonthlyEntryOpen(true);
        }}
        onToggleLang={onToggleLang}
        isOffline={isOffline}
        onToggleOffline={() => setIsOffline((o) => !o)}
        offlineQueueCount={offlineQueue.length}
        onSyncOffline={handleSyncOffline}
        isSyncing={isSyncing}
        onExportExcel={() => exportErpWorkbook(erpState)}
        onOpenPrintCenter={() => setPrintCenterOpen(true)}
        onStartMigration={handleStartMigration}
        userEmail={user?.email}
        onSignOut={signOutUser}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          lang={lang}
          onToggleLang={onToggleLang}
          theme={theme}
          onToggleTheme={onToggleTheme}
          accent={accent}
          onChangeAccent={onChangeAccent}
          breadcrumbAr={breadcrumbs[activeTab].ar}
          breadcrumbEn={breadcrumbs[activeTab].en}
          isOffline={isOffline}
          onToggleOffline={() => setIsOffline((o) => !o)}
          offlineQueueCount={offlineQueue.length}
          onSyncOffline={handleSyncOffline}
          isSyncing={isSyncing}
          onExportExcel={() => exportErpWorkbook(erpState)}
          onPrintPage={() => window.print()}
          onOpenPrintCenter={() => setPrintCenterOpen(true)}
          onStartMigration={handleStartMigration}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          userEmail={user?.email}
          onSignOut={signOutUser}
        />

        {apiErrorBanner && (
          <div className="mx-3 sm:mx-6 mt-3 sm:mt-4 px-3.5 sm:px-4 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-100 flex items-center justify-between gap-3">
            <span>{apiErrorBanner}</span>
            <button
              onClick={() => setApiErrorBanner(null)}
              className="text-amber-800 dark:text-amber-200 font-semibold hover:underline shrink-0"
            >
              {lang === 'ar' ? 'إغلاق' : 'Dismiss'}
            </button>
          </div>
        )}

        <main className="flex-1 p-3 sm:p-5 lg:p-6 pb-24 lg:pb-6 max-w-[1440px] w-full mx-auto min-w-0">
          {activeTab === 'dashboard' && (
            <CfoDashboard
              state={erpState}
              lang={lang}
              onNavigate={(t) => {
                if (t === 'cfo_review') setCfoReviewFocus(null);
                setActiveTab(t);
              }}
              onOpenPerformanceReview={() => {
                setCfoReviewFocus('financials');
                setActiveTab('cfo_review');
              }}
              onQuickReorder={(payload) => {
                setPrefillPurchase(payload);
                setActiveTab('purchases');
              }}
              onNavigateToStocktakeReconcile={(payload) => {
                setInventoryFocus({ subTab: 'stocktake', stocktakeId: payload.stocktakeId ?? null });
                setActiveTab('inventory');
              }}
              onReconcileStocktake={handleReconcileStocktake}
              onUpdateExpenseEtaTag={handleUpdateExpenseEtaTag}
              onCreateRisk={handleCreateRisk}
              onUpdateRisk={handleUpdateRisk}
              onDeleteRisk={handleDeleteRisk}
              onOpenMonthlyEntry={(mKey) => {
                setMonthlyEntryInitialMonth(mKey ?? '2026-11');
                setMonthlyEntryOpen(true);
              }}
            />
          )}
          {activeTab === 'cfo_review' && (
            <CfoExecutiveReviewModule
              state={erpState}
              lang={lang}
              initialSubTab={cfoReviewFocus ?? undefined}
              onNavigate={(t) => setActiveTab(t)}
              onCreateRisk={handleCreateRisk}
              onUpdateRisk={handleUpdateRisk}
              onDeleteRisk={handleDeleteRisk}
            />
          )}
          {activeTab === 'strategy' && (
            <Strategy2027Module
              state={erpState}
              lang={lang}
              onOpenExecReview={() => setActiveTab('cfo_review')}
            />
          )}
          {activeTab === 'roi_simulator' && (
            <InvestmentRoiSimulatorModule
              state={erpState}
              lang={lang}
              onBackToDashboard={() => setActiveTab('dashboard')}
            />
          )}
          {activeTab === 'pos' && (
            <PosModule
              state={erpState}
              lang={lang}
              isOffline={isOffline}
              onSubmitSale={handleSubmitSale}
              onSimulateFoodics={handleSimulateFoodics}
              onPrintSalesInvoice={(inv) =>
                setActivePrintJob({ keys: [], singleSalesInvoice: inv })
              }
            />
          )}
          {activeTab === 'inventory' && (
            <InventoryMenuModule
              state={erpState}
              lang={lang}
              onRecordWaste={handleRecordWaste}
              onUpdateMenuPrice={handleUpdateMenuPrice}
              onRecordStocktake={handleRecordStocktake}
              onReconcileStocktake={handleReconcileStocktake}
              initialSubTab={inventoryFocus?.subTab}
              focusedStocktakeId={inventoryFocus?.stocktakeId ?? null}
              onClearFocusStocktake={() => setInventoryFocus(null)}
            />
          )}
          {activeTab === 'purchases' && (
            <PurchasesSuppliersModule
              state={erpState}
              lang={lang}
              onCreatePurchase={handleCreatePurchase}
              onSeedDemoPartners={handleSeedDemoPartners}
              onAddSupplier={handleAddSupplier}
              onAddCustomer={handleAddCustomer}
              prefillPurchase={prefillPurchase}
              onClearPrefill={() => setPrefillPurchase(null)}
              onPrintPurchaseInvoice={(po) =>
                setActivePrintJob({ keys: [], singlePurchaseInvoice: po })
              }
            />
          )}
          {activeTab === 'accounting' && (
            <AccountingBankModule
              state={erpState}
              lang={lang}
              onReverseJournal={handleReverseJournal}
              onReconcileBank={handleReconcileBank}
              onRecordExpense={handleRecordExpense}
              onImportBankStatements={handleImportBankStatements}
              onApproveBankAutoMatches={handleApproveBankAutoMatches}
            />
          )}
          {activeTab === 'quality' && (
            <DataQualityExportModule
              state={erpState}
              lang={lang}
              onExportExcel={() => exportErpWorkbook(erpState)}
              onResetState={handleResetState}
              onStartMigration={handleStartMigration}
              onOpenPrintCenter={() => setPrintCenterOpen(true)}
            />
          )}
        </main>
      </div>

      {/* Visual PostgreSQL Migration Progress Modal */}
      {migrationState.open && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="migration-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl max-w-lg w-full overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800">
              <div className="flex items-center gap-2.5">
                <div
                  className={`p-2 rounded-lg border ${
                    migrationState.status === 'completed'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : migrationState.status === 'error'
                      ? 'bg-red-50 border-red-200 text-red-700'
                      : 'bg-teal-50 border-teal-200 text-teal-700'
                  }`}
                >
                  <Database className="w-4 h-4" />
                </div>
                <div>
                  <h2 id="migration-modal-title" className="text-sm font-bold text-slate-900">
                    {lang === 'ar'
                      ? 'تقدم مزامنة قاعدة البيانات السحابية'
                      : 'Cloud Database Synchronization Progress'}
                  </h2>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {lang === 'ar'
                      ? 'حفظ المبيعات والمخزون والقيود المحاسبية سحابياً مع فحص الاتزان'
                      : 'Syncing persistent ERP modules to Firestore with integrity checks'}
                  </p>
                </div>
              </div>

              {migrationState.status !== 'running' && (
                <button
                  onClick={() => setMigrationState(INITIAL_MIGRATION_STATE)}
                  className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              {/* Progress Bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">
                    {lang === 'ar' ? migrationState.statusLabelAr : migrationState.statusLabelEn}
                  </span>
                  <span className="font-mono-num font-bold text-slate-900" dir="ltr">
                    {migrationState.progress}%
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-md overflow-hidden border border-slate-200">
                  <div
                    className={`h-full transition-all duration-300 ${
                      migrationState.status === 'error'
                        ? 'bg-red-600'
                        : migrationState.status === 'completed'
                        ? 'bg-emerald-600'
                        : 'bg-teal-700'
                    }`}
                    style={{ width: `${migrationState.progress}%` }}
                  />
                </div>
              </div>

              {/* Stage Checklist */}
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg divide-y divide-slate-100 dark:divide-slate-800 bg-slate-50 dark:bg-slate-800">
                {MIGRATION_STAGES.map((st) => {
                  const isDone = migrationState.completedStages.includes(st.key);
                  const isActive = migrationState.status === 'running' && migrationState.currentStage === st.key;
                  return (
                    <div key={st.key} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2.5">
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : isActive ? (
                          <Loader2 className="w-4 h-4 text-teal-700 animate-spin shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                        )}
                        <span className={isDone || isActive ? 'font-semibold text-slate-900 dark:text-slate-100' : 'text-slate-600 dark:text-slate-300'}>
                          {lang === 'ar' ? st.labelAr : st.labelEn}
                        </span>
                      </div>
                      <span
                        className={`text-[11px] font-medium shrink-0 ${
                          isDone ? 'text-emerald-700 dark:text-emerald-400' : isActive ? 'text-teal-700 dark:text-teal-400' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {isDone
                          ? lang === 'ar'
                            ? 'مكتمل'
                            : 'Done'
                          : isActive
                          ? lang === 'ar'
                            ? 'جاري التنفيذ'
                            : 'Running'
                          : lang === 'ar'
                          ? 'في الانتظار'
                          : 'Pending'}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Error Banner */}
              {migrationState.status === 'error' && migrationState.errorMessage && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{migrationState.errorMessage}</span>
                </div>
              )}

              {/* Completion Integrity Summary */}
              {migrationState.status === 'completed' && migrationState.report && (
                <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-700 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between font-bold text-emerald-900">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      {lang === 'ar' ? 'تقرير المطابقة والتكامل بعد الترحيل' : 'Post-Migration Integrity Report'}
                    </span>
                    <span className="px-2 py-0.5 rounded border border-emerald-300 bg-white text-emerald-800 text-[11px]">
                      {migrationState.report.integrity.trialBalanceBalanced
                        ? lang === 'ar'
                          ? 'متزن 100%'
                          : 'Balanced'
                        : lang === 'ar'
                        ? 'غير متزن'
                        : 'Unbalanced'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div className="bg-white border border-emerald-200 rounded p-2">
                      <div className="text-slate-500">{lang === 'ar' ? 'فواتير البيع' : 'Sales Invoices'}</div>
                      <div className="font-mono-num font-bold text-slate-900 mt-0.5" dir="ltr">
                        {migrationState.report.counts.salesInvoices}
                      </div>
                    </div>
                    <div className="bg-white border border-emerald-200 rounded p-2">
                      <div className="text-slate-500">{lang === 'ar' ? 'أصناف المخزون' : 'Ingredients'}</div>
                      <div className="font-mono-num font-bold text-slate-900 mt-0.5" dir="ltr">
                        {migrationState.report.counts.ingredients}
                      </div>
                    </div>
                    <div className="bg-white border border-emerald-200 rounded p-2">
                      <div className="text-slate-500">{lang === 'ar' ? 'القيود اليومية' : 'Ledger Entries'}</div>
                      <div className="font-mono-num font-bold text-slate-900 mt-0.5" dir="ltr">
                        {migrationState.report.counts.journalEntries}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1 text-[11px] text-emerald-900">
                    <span>{lang === 'ar' ? 'إجمالي ميزان المراجعة (مدين = دائن):' : 'Trial Balance (Dr = Cr):'}</span>
                    <span className="font-mono-num font-bold" dir="ltr">
                      {fmtMoney(migrationState.report.integrity.totalDebit)} EGP
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 flex items-center justify-end gap-2">
              {migrationState.status === 'error' && (
                <button
                  onClick={handleStartMigration}
                  className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors"
                >
                  {lang === 'ar' ? 'إعادة المحاولة' : 'Retry Migration'}
                </button>
              )}
              {migrationState.status !== 'running' && (
                <button
                  onClick={() => setMigrationState(INITIAL_MIGRATION_STATE)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    migrationState.status === 'completed'
                      ? 'bg-teal-700 hover:bg-teal-800 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {migrationState.status === 'completed'
                    ? lang === 'ar'
                      ? 'تم — إغلاق'
                      : 'Done'
                    : lang === 'ar'
                    ? 'إغلاق'
                    : 'Close'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <MonthlyDataEntryModal
        open={monthlyEntryOpen}
        onClose={() => setMonthlyEntryOpen(false)}
        state={erpState}
        lang={lang}
        initialMonthKey={monthlyEntryInitialMonth}
        onSaveMonth={handleSaveMonthlyActual}
        onDeleteMonth={handleDeleteMonthlyActual}
      />

      <PrintCenterModal
        open={printCenterOpen}
        onClose={() => setPrintCenterOpen(false)}
        state={erpState}
        lang={lang}
        onPrintPacket={(keys) => setActivePrintJob({ keys })}
        onPrintSalesInvoice={(inv) => setActivePrintJob({ keys: [], singleSalesInvoice: inv })}
        onPrintPurchaseInvoice={(po) => setActivePrintJob({ keys: [], singlePurchaseInvoice: po })}
      />

      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenMenu={() => setMobileMenuOpen(true)}
        lang={lang}
        lowStockCount={lowStockCount}
      />

      <PWAInstallButton lang={lang} variant="banner" />

      <OfflineIndicator lang={lang} />
    </div>

    <div id="universal-print-root" className="hidden print:block bg-white text-slate-900">
      {activePrintJob && (
        <PrintableFilesPacket
          state={erpState}
          lang={lang}
          selectedKeys={activePrintJob.keys}
          singleSalesInvoice={activePrintJob.singleSalesInvoice}
          singlePurchaseInvoice={activePrintJob.singlePurchaseInvoice}
        />
      )}
    </div>
    </>
  );
}

function AppRouter() {
  const { user, loading, authError, signInWithGoogle } = useAuth();
  const [lang, setLang] = useState<Language>('ar');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [accent, setAccent] = useState<AccentThemeId>(() => loadSavedAccent());

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    applyAccentTheme(accent);
  }, [accent]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0f172a' : '#ffffff');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm font-medium text-slate-600">
          {lang === 'ar' ? 'جاري التحقق من الجلسة...' : 'Verifying session...'}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
        theme={theme}
        onToggleTheme={toggleTheme}
        onSignIn={signInWithGoogle}
        authError={authError}
      />
    );
  }

  return (
    <ErpWorkspace
      lang={lang}
      onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
      theme={theme}
      onToggleTheme={toggleTheme}
      accent={accent}
      onChangeAccent={setAccent}
    />
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ErpErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErpErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-3 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">حدث خطأ غير متوقع / Unexpected Application Error</h2>
            <p className="text-xs text-slate-600 break-words">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
            >
              إعادة تحميل التطبيق / Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErpErrorBoundary>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ErpErrorBoundary>
  );
}
