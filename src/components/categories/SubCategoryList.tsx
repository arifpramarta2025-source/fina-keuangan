import React from 'react';
import { Edit2, Eye, EyeOff, Plus } from 'lucide-react';
import { CategoryEditor } from '../../hooks/useCategoryEditor';
import { CategoryEntry, MAX_NAME_LENGTH } from '../../utils/categories';
import { RenameForm } from './RenameForm';
import { ICON_BUTTON, SMALL_BUTTON, TEXT_INPUT } from './styles';

interface SubCategoryListProps {
  /** The category whose subcategories are listed. */
  entry: CategoryEntry;
  editor: CategoryEditor;
  canEdit: boolean;
}

/** The subcategories of one opened category, with the form that adds another. */
export const SubCategoryList: React.FC<SubCategoryListProps> = ({ entry, editor, canEdit }) => {
  const { renaming, newSubCategory, isBusy } = editor;

  return (
    <div className="ml-6 pl-3 border-l border-slate-100 space-y-1 pb-2">
      {entry.subCategories.length === 0 && (
        <p className="py-2 text-xs text-slate-400">Belum ada subkategori.</p>
      )}

      <ul>
        {entry.subCategories.map((item) => (
          <li key={item.name}>
            <div className="flex items-center gap-1">
              <span
                className={`min-w-0 flex-1 text-xs break-words ${
                  item.hidden ? 'text-slate-400 line-through' : 'text-slate-700'
                }`}
              >
                {item.name}
              </span>
              <button
                type="button"
                onClick={() => editor.startRename({ from: item.name, category: entry.name })}
                disabled={!canEdit || isBusy}
                aria-label={`Ganti nama ${item.name}`}
                className={ICON_BUTTON}
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  editor.toggleSubCategoryHidden(entry.name, item.name, Boolean(item.hidden))
                }
                disabled={!canEdit || isBusy}
                aria-label={`${item.hidden ? 'Munculkan' : 'Sembunyikan'} ${item.name}`}
                className={ICON_BUTTON}
              >
                {item.hidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>
            {renaming?.from === item.name && renaming.category === entry.name && (
              <RenameForm editor={editor} />
            )}
          </li>
        ))}
      </ul>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void editor.addNewSubCategory(entry.name);
        }}
        className="flex items-center gap-2 pt-1"
      >
        <input
          value={newSubCategory}
          onChange={(event) => editor.setNewSubCategory(event.target.value)}
          maxLength={MAX_NAME_LENGTH}
          placeholder="Subkategori baru"
          aria-label={`Subkategori baru untuk ${entry.name}`}
          disabled={!canEdit || isBusy}
          className={TEXT_INPUT}
        />
        <button
          type="submit"
          disabled={!canEdit || isBusy || !newSubCategory.trim()}
          aria-label={`Tambah subkategori ke ${entry.name}`}
          className={`${SMALL_BUTTON} text-slate-700 bg-slate-100 hover:bg-slate-200`}
        >
          <Plus className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
