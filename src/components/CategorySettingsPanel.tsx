import React from 'react';
import { ChevronDown, ChevronRight, Edit2, Eye, EyeOff, Tags } from 'lucide-react';
import { useCategoryEditor } from '../hooks/useCategoryEditor';
import { MAX_NAME_LENGTH, isLockedCategory } from '../utils/categories';
import { RenameForm } from './categories/RenameForm';
import { SubCategoryList } from './categories/SubCategoryList';
import { ICON_BUTTON, SMALL_BUTTON, TEXT_INPUT } from './categories/styles';

interface CategorySettingsPanelProps {
  userId: string;
  /** Off when the saved list failed to load, so the built-in list cannot overwrite it. */
  canEdit: boolean;
  /** Called after a rename rewrote old transactions. */
  onDataChanged: () => Promise<void>;
}

/** The category list in settings. What each button does lives in useCategoryEditor. */
export const CategorySettingsPanel: React.FC<CategorySettingsPanelProps> = ({
  userId,
  canEdit,
  onDataChanged,
}) => {
  const editor = useCategoryEditor(userId, onDataChanged);
  const { config, type, expanded, renaming, newCategory, isBusy, error, notice } = editor;

  return (
    <section
      aria-labelledby="category-heading"
      className="max-w-4xl mx-auto p-4 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4"
    >
      <div>
        <h3
          id="category-heading"
          className="text-sm font-bold text-slate-900 flex items-center gap-2"
        >
          <Tags className="w-4 h-4 text-emerald-600" />
          Kategori
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          Kategori yang disembunyikan hilang dari pilihan baru, sedangkan transaksi lamanya tetap
          utuh. Ganti nama ikut memperbarui transaksi lama.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Jenis kategori"
        className="inline-flex p-1 rounded-xl bg-slate-100"
      >
        {(['expense', 'income'] as const).map((option) => (
          <button
            key={option}
            type="button"
            role="tab"
            aria-selected={type === option}
            onClick={() => editor.switchType(option)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              type === option ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            {option === 'expense' ? 'Pengeluaran' : 'Pemasukan'}
          </button>
        ))}
      </div>

      {!canEdit && (
        <p
          role="alert"
          className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700"
        >
          Kategori gagal dimuat, jadi pengubahan dimatikan agar daftar Anda tidak tertimpa. Muat
          ulang halaman.
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700"
        >
          {error}
        </p>
      )}
      {notice && <p className="text-xs font-medium text-emerald-700">{notice}</p>}

      <ul className="divide-y divide-slate-100">
        {config[type].map((entry) => {
          const isExpanded = expanded === entry.name;
          const isLocked = isLockedCategory(type, entry.name);
          const isRenaming = renaming?.from === entry.name && !renaming.category;
          const Chevron = isExpanded ? ChevronDown : ChevronRight;

          return (
            <li key={entry.name} className="py-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => editor.toggleExpanded(entry.name)}
                  aria-expanded={isExpanded}
                  className="min-w-0 flex-1 min-h-10 flex items-center gap-2 text-left"
                >
                  <Chevron className="w-4 h-4 shrink-0 text-slate-400" />
                  <span
                    className={`min-w-0 text-xs font-semibold break-words ${
                      entry.hidden ? 'text-slate-400 line-through' : 'text-slate-800'
                    }`}
                  >
                    {entry.name}
                  </span>
                  {entry.subCategories.length > 0 && (
                    <span className="shrink-0 text-xs text-slate-400">
                      {entry.subCategories.length} sub
                    </span>
                  )}
                  {isLocked && (
                    <span className="shrink-0 text-[11px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                      Cadangan
                    </span>
                  )}
                </button>

                {!isLocked && (
                  <>
                    <button
                      type="button"
                      onClick={() => editor.startRename({ from: entry.name })}
                      disabled={!canEdit || isBusy}
                      aria-label={`Ganti nama ${entry.name}`}
                      className={ICON_BUTTON}
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => editor.toggleCategoryHidden(entry.name, Boolean(entry.hidden))}
                      disabled={!canEdit || isBusy}
                      aria-label={`${entry.hidden ? 'Munculkan' : 'Sembunyikan'} ${entry.name}`}
                      className={ICON_BUTTON}
                    >
                      {entry.hidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </>
                )}
              </div>

              {isRenaming && <RenameForm editor={editor} />}

              {isExpanded && <SubCategoryList entry={entry} editor={editor} canEdit={canEdit} />}
            </li>
          );
        })}
      </ul>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void editor.addNewCategory();
        }}
        className="flex items-center gap-2"
      >
        <input
          value={newCategory}
          onChange={(event) => editor.setNewCategory(event.target.value)}
          maxLength={MAX_NAME_LENGTH}
          placeholder={`Kategori ${type === 'expense' ? 'pengeluaran' : 'pemasukan'} baru`}
          aria-label="Nama kategori baru"
          disabled={!canEdit || isBusy}
          className={TEXT_INPUT}
        />
        <button
          type="submit"
          disabled={!canEdit || isBusy || !newCategory.trim()}
          className={`${SMALL_BUTTON} text-white bg-slate-900 hover:bg-slate-800`}
        >
          Tambah
        </button>
      </form>
    </section>
  );
};
