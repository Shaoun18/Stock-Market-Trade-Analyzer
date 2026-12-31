// Composes every hook group into one view-model ("ctx") consumed by the UI components.
import { useAuthState } from './useAuthState.js';
import { usePortfolioState } from './usePortfolioState.js';
import { useViewState } from './useViewState.js';
import { useWorkspaceSync } from './useWorkspaceSync.js';
import { useAuthActions } from './useAuthActions.js';
import { usePdfUpload } from './usePdfUpload.js';
import { usePortfolioViews } from './usePortfolioViews.js';
import { usePortfolioCalculations } from './usePortfolioCalculations.js';
import { useSummaryCalculations } from './useSummaryCalculations.js';
import { useImportExport } from './useImportExport.js';

export function usePortfolioApp() {
  const ctx = {};
  Object.assign(ctx, useAuthState(ctx));
  Object.assign(ctx, usePortfolioState(ctx));
  Object.assign(ctx, useViewState(ctx));
  Object.assign(ctx, useWorkspaceSync(ctx));
  Object.assign(ctx, useAuthActions(ctx));
  Object.assign(ctx, usePdfUpload(ctx));
  Object.assign(ctx, usePortfolioViews(ctx));
  Object.assign(ctx, usePortfolioCalculations(ctx));
  Object.assign(ctx, useSummaryCalculations(ctx));
  Object.assign(ctx, useImportExport(ctx));
  return ctx;
}
