import React from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { CategoryEditor } from '../../hooks/useCategoryEditor';
import { MAX_NAME_LENGTH } from '../../utils/categories';
import { SMALL_BUTTON, TEXT_INPUT } from './styles';

/**
 * The new name for a category or subcategory. When old transactions carry the old name, it
 * first shows how many will be rewritten and waits for "Terapkan".
 */
export const RenameForm: React.FC<{ editor: CategoryEditor }> = ({ editor }) => {
  const { renaming, renameValue, preview, progress, isBusy } = editor;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void editor.checkRename();
      }}
      className="flex flex-wrap items-center gap-2 py-2"
    >
      <input
        value={renameValue}
        onChange={(event) => editor.setRenameValue(event.target.value)}
        maxLength={MAX_NAME_LENGTH}
        aria-label={`Nama baru untuk ${renaming?.from}`}
        autoFocus
        disabled={isBusy || preview !== null}
        className={TEXT_INPUT}
      />
      {!preview && (
        <>
          <button
            type="submit"
            disabled={isBusy}
            className={`${SMALL_BUTTON} text-white bg-slate-900 hover:bg-slate-800`}
          >
            {isBusy ? 'Memeriksa...' : 'Lanjut'}
          </button>
          <button
            type="button"
            onClick={editor.closeRename}
            disabled={isBusy}
            className={`${SMALL_BUTTON} text-slate-600 bg-slate-100 hover:bg-slate-200`}
          >
            Batal
          </button>
        </>
      )}

      {preview && (
        <div className="w-full p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-2">
          <p className="flex items-start gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              {preview.ids.length} transaksi akan diubah dari "{preview.change.from}" ke "
              {preview.change.to}".
            </span>
          </p>
          <p>Perubahan massal ini tidak punya tombol batal. Unduh cadangan dulu di bagian bawah.</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={editor.applyRename}
              disabled={isBusy}
              className={`${SMALL_BUTTON} flex items-center gap-1.5 text-white bg-emerald-600 hover:bg-emerald-700`}
            >
              {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isBusy ? `Memperbarui ${progress}/${preview.ids.length}...` : 'Terapkan'}
            </button>
            <button
              type="button"
              onClick={editor.closeRename}
              disabled={isBusy}
              className={`${SMALL_BUTTON} text-slate-700 bg-white border border-amber-300`}
            >
              Batal
            </button>
          </div>
        </div>
      )}
    </form>
  );
};
