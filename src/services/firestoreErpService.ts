import type { User } from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { createSeedErpState } from '../data/seedErpData';
import { auth, db } from '../lib/firebase';
import type { ErpState } from '../types/erp';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export type ErpModuleId = 'metadata' | 'catalog' | 'partners' | 'transactions' | 'ledger';

export const ERP_MODULE_IDS: ErpModuleId[] = [
  'metadata',
  'catalog',
  'partners',
  'transactions',
  'ledger',
];

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export function splitErpStateIntoModules(state: ErpState): Record<ErpModuleId, Record<string, unknown>> {
  return {
    metadata: stripUndefined({
      companyNameAr: state.companyNameAr,
      companyNameEn: state.companyNameEn,
      taxId: state.taxId,
      reportDate: state.reportDate,
      vatRate: state.vatRate,
      activeBranchId: state.activeBranchId,
      branches: state.branches,
      accounts: state.accounts,
      monthlyActuals2026: state.monthlyActuals2026,
      strategy2027: state.strategy2027,
    }),
    catalog: stripUndefined({
      ingredients: state.ingredients,
      menuItems: state.menuItems,
      tables: state.tables,
    }),
    partners: stripUndefined({
      suppliers: state.suppliers,
      customers: state.customers,
      representatives: state.representatives,
      householdEntries: state.householdEntries,
    }),
    transactions: stripUndefined({
      salesInvoices: state.salesInvoices,
      purchaseInvoices: state.purchaseInvoices,
      expenses: state.expenses,
      wasteEntries: state.wasteEntries,
      stocktakeEntries: state.stocktakeEntries,
      dailyHuddles: state.dailyHuddles ?? [],
      kdsOrders: state.kdsOrders,
    }),
    ledger: stripUndefined({
      journalEntries: state.journalEntries,
      bankTransactions: state.bankTransactions,
      auditLogs: state.auditLogs,
    }),
  };
}

export function mergeModulesIntoErpState(
  modules: Partial<Record<ErpModuleId, Record<string, unknown>>>,
  fallback?: ErpState
): ErpState {
  const base = fallback ?? createSeedErpState();
  const meta = modules.metadata as Partial<ErpState> | undefined;
  const catalog = modules.catalog as Partial<ErpState> | undefined;
  const partners = modules.partners as Partial<ErpState> | undefined;
  const txns = modules.transactions as Partial<ErpState> | undefined;
  const ledger = modules.ledger as Partial<ErpState> | undefined;

  return {
    companyNameAr: meta?.companyNameAr ?? base.companyNameAr,
    companyNameEn: meta?.companyNameEn ?? base.companyNameEn,
    taxId: meta?.taxId ?? base.taxId,
    reportDate: meta?.reportDate ?? base.reportDate,
    vatRate: meta?.vatRate ?? base.vatRate,
    activeBranchId: meta?.activeBranchId ?? base.activeBranchId,
    branches: meta?.branches ?? base.branches,
    accounts: meta?.accounts ?? base.accounts,
    monthlyActuals2026: meta?.monthlyActuals2026 ?? base.monthlyActuals2026,
    strategy2027: meta?.strategy2027 ?? base.strategy2027,
    ingredients: catalog?.ingredients ?? base.ingredients,
    menuItems: catalog?.menuItems ?? base.menuItems,
    tables: catalog?.tables ?? base.tables,
    suppliers: partners?.suppliers ?? base.suppliers,
    customers: partners?.customers ?? base.customers,
    representatives: partners?.representatives ?? base.representatives,
    householdEntries: partners?.householdEntries ?? base.householdEntries,
    salesInvoices: txns?.salesInvoices ?? base.salesInvoices,
    purchaseInvoices: txns?.purchaseInvoices ?? base.purchaseInvoices,
    expenses: txns?.expenses ?? base.expenses,
    wasteEntries: txns?.wasteEntries ?? base.wasteEntries,
    stocktakeEntries: txns?.stocktakeEntries ?? base.stocktakeEntries,
    dailyHuddles: txns?.dailyHuddles ?? base.dailyHuddles ?? [],
    kdsOrders: txns?.kdsOrders ?? base.kdsOrders,
    journalEntries: ledger?.journalEntries ?? base.journalEntries,
    bankTransactions: ledger?.bankTransactions ?? base.bankTransactions,
    auditLogs: ledger?.auditLogs ?? base.auditLogs,
  };
}

export async function ensureUserProfile(user: User): Promise<void> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const email = (user.email || `${user.uid}@estadat.local`).slice(0, 256);
  const displayName = (user.displayName || email.split('@')[0] || 'User').slice(0, 128);

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        email,
        displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function ensureWorkspaceSeeded(
  uid: string,
  initialState?: ErpState
): Promise<{ seeded: boolean; state: ErpState; versions: Record<ErpModuleId, number> }> {
  const workspacePath = `workspaces/${uid}`;
  const workspaceRef = doc(db, 'workspaces', uid);

  let workspaceExists = false;
  try {
    const wsSnap = await getDoc(workspaceRef);
    workspaceExists = wsSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, workspacePath);
  }

  if (!workspaceExists) {
    const seed = initialState ?? createSeedErpState();
    const partitioned = splitErpStateIntoModules(seed);
    const batch = writeBatch(db);

    batch.set(workspaceRef, {
      ownerId: uid,
      companyNameAr: seed.companyNameAr.slice(0, 200),
      companyNameEn: seed.companyNameEn.slice(0, 200),
      activeBranchId: seed.activeBranchId.slice(0, 64),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const moduleId of ERP_MODULE_IDS) {
      const modRef = doc(db, 'workspaces', uid, 'erp_modules', moduleId);
      batch.set(modRef, {
        ownerId: uid,
        workspaceId: uid,
        moduleId,
        data: partitioned[moduleId],
        version: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, workspacePath);
    }

    return {
      seeded: true,
      state: seed,
      versions: {
        metadata: 1,
        catalog: 1,
        partners: 1,
        transactions: 1,
        ledger: 1,
      },
    };
  }

  const modules: Partial<Record<ErpModuleId, Record<string, unknown>>> = {};
  const versions: Record<ErpModuleId, number> = {
    metadata: 1,
    catalog: 1,
    partners: 1,
    transactions: 1,
    ledger: 1,
  };

  for (const moduleId of ERP_MODULE_IDS) {
    const modPath = `workspaces/${uid}/erp_modules/${moduleId}`;
    try {
      const snap = await getDoc(doc(db, 'workspaces', uid, 'erp_modules', moduleId));
      if (snap.exists()) {
        const raw = snap.data();
        modules[moduleId] = (raw.data as Record<string, unknown>) || {};
        versions[moduleId] = typeof raw.version === 'number' ? raw.version : 1;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, modPath);
    }
  }

  return {
    seeded: false,
    state: mergeModulesIntoErpState(modules),
    versions,
  };
}

export function subscribeToWorkspaceModules(
  uid: string,
  onMergedState: (state: ErpState, versions: Record<ErpModuleId, number>) => void,
  onError: (err: Error) => void
): () => void {
  const modulesCache: Partial<Record<ErpModuleId, Record<string, unknown>>> = {};
  const versionsCache: Record<ErpModuleId, number> = {
    metadata: 1,
    catalog: 1,
    partners: 1,
    transactions: 1,
    ledger: 1,
  };
  const loadedSet = new Set<ErpModuleId>();

  const unsubs = ERP_MODULE_IDS.map((moduleId) => {
    const modPath = `workspaces/${uid}/erp_modules/${moduleId}`;
    const modRef = doc(db, 'workspaces', uid, 'erp_modules', moduleId);
    return onSnapshot(
      modRef,
      (snap) => {
        if (snap.exists()) {
          const raw = snap.data();
          modulesCache[moduleId] = (raw.data as Record<string, unknown>) || {};
          versionsCache[moduleId] = typeof raw.version === 'number' ? raw.version : 1;
          loadedSet.add(moduleId);
          if (loadedSet.size === ERP_MODULE_IDS.length) {
            onMergedState(mergeModulesIntoErpState(modulesCache), { ...versionsCache });
          }
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, modPath);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  });

  return () => {
    for (const unsub of unsubs) {
      unsub();
    }
  };
}

export async function persistErpStateToFirestore(
  uid: string,
  prevState: ErpState | null,
  nextState: ErpState,
  versions: Record<ErpModuleId, number>,
  forceAll = false
): Promise<Record<ErpModuleId, number>> {
  const prevMods = prevState ? splitErpStateIntoModules(prevState) : null;
  const nextMods = splitErpStateIntoModules(nextState);
  const nextVersions: Record<ErpModuleId, number> = { ...versions };

  const batch = writeBatch(db);
  let hasChanges = false;

  if (!prevState || prevState.activeBranchId !== nextState.activeBranchId) {
    batch.update(doc(db, 'workspaces', uid), {
      activeBranchId: nextState.activeBranchId.slice(0, 64),
      updatedAt: serverTimestamp(),
    });
    hasChanges = true;
  }

  for (const moduleId of ERP_MODULE_IDS) {
    const changed =
      forceAll ||
      !prevMods ||
      JSON.stringify(prevMods[moduleId]) !== JSON.stringify(nextMods[moduleId]);
    if (changed) {
      const nextVer = (nextVersions[moduleId] || 1) + 1;
      nextVersions[moduleId] = nextVer;
      batch.update(doc(db, 'workspaces', uid, 'erp_modules', moduleId), {
        data: nextMods[moduleId],
        version: nextVer,
        updatedAt: serverTimestamp(),
      });
      hasChanges = true;
    }
  }

  if (hasChanges) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workspaces/${uid}/erp_modules`);
    }
  }

  return nextVersions;
}
