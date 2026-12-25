import { useState } from 'react';
import {
  confirmWrite,
  fetchEveryTransaction,
  recordActivity,
  saveCategoryConfig,
  updateTransactionsInBatches,
} from '../services/firestoreService';
import {
  CategoryConfig,
  CategoryType,
  NameChange,
  addCategory,
  addSubCategory,
  applyNameChange,
  changedFields,
  findAffectedTransactionIds,
  prepareCategoryRename,
  prepareSubCategoryRename,
  setCategoryHidden,
  setSubCategoryHidden,
} from '../utils/categories';
import { errorMessage } from '../utils/errors';
import { useCategories } from './useCategories';

export interface RenameTarget {
  from: string;
  category?: string; // Set when renaming a subcategory.
}

/** A rename waiting for the owner's go-ahead, with the transactions it would rewrite. */
export interface RenamePreview {
  change: NameChange;
  ids: string[];
}

/**
 * State and actions of the category settings: adding, hiding and renaming categories.
 * A rename also rewrites old transactions, so it runs in two steps: check, then apply.
 */
export function useCategoryEditor(userId: string, onDataChanged: () => Promise<void>) {
  const config = useCategories();
  const [type, setType] = useState<CategoryType>('expense');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [newCategory, setNewCategory] = useState('');
  const [newSubCategory, setNewSubCategory] = useState('');
  const [renaming, setRenaming] = useState<RenameTarget | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [preview, setPreview] = useState<RenamePreview | null>(null);
  const [progress, setProgress] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setIsBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (err) {
      console.error('Failed updating categories:', err);
      setError(errorMessage(err) || 'Perubahan gagal disimpan. Silakan coba lagi.');
    } finally {
      setIsBusy(false);
    }
  };

  const save = (next: CategoryConfig, summary: string) =>
    confirmWrite(() => saveCategoryConfig(userId, next, summary));

  const closeRename = () => {
    setRenaming(null);
    setRenameValue('');
    setPreview(null);
  };

  const startRename = (target: RenameTarget) => {
    setRenaming(target);
    setRenameValue(target.from);
    setPreview(null);
    setError(null);
    setNotice(null);
  };

  const finishRename = async (change: NameChange, count: number) => {
    await save(
      applyNameChange(config, change),
      `Mengganti nama ${change.kind === 'category' ? 'kategori' : 'subkategori'} "${change.from}" menjadi "${change.to}" (${count} transaksi ikut berubah)`
    );
    await onDataChanged();
    closeRename();
    if (change.kind === 'category' && expanded === change.from) {
      setExpanded(change.to);
    }
    setNotice(`"${change.from}" menjadi "${change.to}". ${count} transaksi ikut diperbarui.`);
  };

  /** Looks up which transactions a rename touches. With none, the rename is applied at once. */
  const checkRename = () =>
    run(async () => {
      if (!renaming) return;
      if (renameValue.trim() === renaming.from) {
        closeRename();
        return;
      }

      const change = renaming.category
        ? prepareSubCategoryRename(config, type, renaming.category, renaming.from, renameValue)
        : prepareCategoryRename(config, type, renaming.from, renameValue);

      // Reads the full history so transactions outside the live window are included.
      const ids = findAffectedTransactionIds(await fetchEveryTransaction(userId), change);
      if (ids.length === 0) {
        await finishRename(change, 0);
      } else {
        setPreview({ change, ids });
      }
    });

  /** Rewrites the affected transactions, then the category list. */
  const applyRename = () =>
    run(async () => {
      if (!preview) return;
      setProgress(0);
      await recordActivity(userId, {
        action: 'category',
        summary: `Memulai ganti nama "${preview.change.from}" menjadi "${preview.change.to}" untuk ${preview.ids.length} transaksi`,
      });
      try {
        // Transactions go first. If this stops midway, repeating the rename finishes the rest.
        await updateTransactionsInBatches(
          userId,
          preview.ids,
          changedFields(preview.change),
          setProgress
        );
      } catch (err) {
        await onDataChanged();
        closeRename();
        throw new Error(
          `${errorMessage(err) || 'Pembaruan terhenti.'} Ulangi ganti nama yang sama untuk menyelesaikan sisanya.`,
          { cause: err }
        );
      }
      await finishRename(preview.change, preview.ids.length);
    });

  const addNewCategory = () => {
    return run(async () => {
      await save(
        addCategory(config, type, newCategory),
        `Menambah kategori "${newCategory.trim()}"`
      );
      setNewCategory('');
    });
  };

  const addNewSubCategory = (category: string) => {
    return run(async () => {
      await save(
        addSubCategory(config, type, category, newSubCategory),
        `Menambah subkategori "${newSubCategory.trim()}" di "${category}"`
      );
      setNewSubCategory('');
    });
  };

  const switchType = (next: CategoryType) => {
    setType(next);
    setExpanded(null);
    closeRename();
    setError(null);
    setNotice(null);
  };

  const toggleExpanded = (category: string) => {
    setExpanded(expanded === category ? null : category);
    setNewSubCategory('');
  };

  const toggleCategoryHidden = (name: string, isHidden: boolean) =>
    run(() =>
      save(
        setCategoryHidden(config, type, name, !isHidden),
        `${isHidden ? 'Memunculkan' : 'Menyembunyikan'} kategori "${name}"`
      )
    );

  const toggleSubCategoryHidden = (category: string, name: string, isHidden: boolean) =>
    run(() =>
      save(
        setSubCategoryHidden(config, type, category, name, !isHidden),
        `${isHidden ? 'Memunculkan' : 'Menyembunyikan'} subkategori "${name}" di "${category}"`
      )
    );

  return {
    config,
    type,
    expanded,
    newCategory,
    setNewCategory,
    newSubCategory,
    setNewSubCategory,
    renaming,
    renameValue,
    setRenameValue,
    preview,
    progress,
    isBusy,
    error,
    notice,
    switchType,
    toggleExpanded,
    startRename,
    closeRename,
    checkRename,
    applyRename,
    addNewCategory,
    addNewSubCategory,
    toggleCategoryHidden,
    toggleSubCategoryHidden,
  };
}

export type CategoryEditor = ReturnType<typeof useCategoryEditor>;
