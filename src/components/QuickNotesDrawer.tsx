import React, { useState, useEffect, useMemo } from 'react';
import {
  StickyNote,
  Plus,
  Pin,
  Trash2,
  Edit2,
  Check,
  X,
  Search,
  Copy,
  Tag,
  Sparkles,
  Calendar,
  AlertCircle,
} from 'lucide-react';
import { QuickNote, QuickNoteCategory } from '../types';
import { LocalStorageManager, subscribeToStorage } from '../lib/storage';

interface QuickNotesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORIES: QuickNoteCategory[] = [
  'General',
  'Goal',
  'Form Cue',
  'Nutrition',
  'Reminder',
];

const CATEGORY_STYLES: Record<
  QuickNoteCategory,
  { bg: string; text: string; border: string; dot: string }
> = {
  Goal: {
    bg: 'bg-emerald-500/10',
    text: 'text-emerald-400',
    border: 'border-emerald-500/30',
    dot: 'bg-emerald-400',
  },
  'Form Cue': {
    bg: 'bg-teal-500/10',
    text: 'text-teal-400',
    border: 'border-teal-500/30',
    dot: 'bg-teal-400',
  },
  Nutrition: {
    bg: 'bg-amber-500/10',
    text: 'text-amber-400',
    border: 'border-amber-500/30',
    dot: 'bg-amber-400',
  },
  Reminder: {
    bg: 'bg-purple-500/10',
    text: 'text-purple-400',
    border: 'border-purple-500/30',
    dot: 'bg-purple-400',
  },
  General: {
    bg: 'bg-zinc-800/40',
    text: 'text-zinc-300',
    border: 'border-zinc-700/50',
    dot: 'bg-zinc-400',
  },
};

export const QuickNotesDrawer: React.FC<QuickNotesDrawerProps> = ({
  isOpen,
  onClose,
}) => {
  const [notes, setNotes] = useState<QuickNote[]>(() =>
    LocalStorageManager.getQuickNotesSync()
  );
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [editingNote, setEditingNote] = useState<QuickNote | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Form State
  const [formTitle, setFormTitle] = useState<string>('');
  const [formContent, setFormContent] = useState<string>('');
  const [formCategory, setFormCategory] = useState<QuickNoteCategory>('General');
  const [formIsPinned, setFormIsPinned] = useState<boolean>(false);
  const [formColor, setFormColor] = useState<'sky' | 'emerald' | 'amber' | 'purple' | 'rose'>('emerald');
  const [formError, setFormError] = useState<string | null>(null);

  // Sync with storage events
  useEffect(() => {
    const unsubscribe = subscribeToStorage(() => {
      setNotes(LocalStorageManager.getQuickNotesSync());
    });
    return () => unsubscribe();
  }, []);

  // Filtered Notes
  const filteredNotes = useMemo(() => {
    return notes.filter((n) => {
      const matchesCategory =
        selectedCategory === 'All'
          ? true
          : selectedCategory === 'Pinned'
          ? !!n.isPinned
          : n.category === selectedCategory;

      const matchesSearch =
        searchQuery.trim() === '' ||
        n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        n.content.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [notes, selectedCategory, searchQuery]);

  // Open Create Form
  const handleStartCreate = () => {
    setFormTitle('');
    setFormContent('');
    setFormCategory('General');
    setFormIsPinned(false);
    setFormColor('emerald');
    setEditingNote(null);
    setIsCreatingNew(true);
  };

  // Open Edit Form
  const handleStartEdit = (note: QuickNote) => {
    setEditingNote(note);
    setFormTitle(note.title);
    setFormContent(note.content);
    setFormCategory(note.category);
    setFormIsPinned(!!note.isPinned);
    setFormColor(note.color || 'emerald');
    setIsCreatingNew(true);
  };

  // Save Note
  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formContent.trim() && !formTitle.trim()) {
      setFormError('Please enter a title or note content.');
      return;
    }
    setFormError(null);

    const titleToSave = formTitle.trim() || 'Untitled Note';
    const nowIso = new Date().toISOString();

    if (editingNote) {
      const updated: QuickNote = {
        ...editingNote,
        title: titleToSave,
        content: formContent.trim(),
        category: formCategory,
        isPinned: formIsPinned,
        color: formColor,
        updatedAt: nowIso,
      };
      await LocalStorageManager.saveQuickNote(updated);
    } else {
      const newNote: QuickNote = {
        id: 'note_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        title: titleToSave,
        content: formContent.trim(),
        category: formCategory,
        isPinned: formIsPinned,
        color: formColor,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await LocalStorageManager.saveQuickNote(newNote);
    }

    setIsCreatingNew(false);
    setEditingNote(null);
  };

  // Toggle Pin
  const handleTogglePin = async (note: QuickNote, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated: QuickNote = {
      ...note,
      isPinned: !note.isPinned,
      updatedAt: new Date().toISOString(),
    };
    await LocalStorageManager.saveQuickNote(updated);
  };

  // Delete Note
  const handleDeleteNote = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await LocalStorageManager.deleteQuickNote(id);
  };

  // Copy Content
  const handleCopy = (note: QuickNote, e: React.MouseEvent) => {
    e.stopPropagation();
    const textToCopy = `${note.title ? `${note.title}\n` : ''}${note.content}`;
    navigator.clipboard.writeText(textToCopy);
    setCopiedId(note.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      {/* Backdrop Click */}
      <div className="flex-1 hidden sm:block" onClick={onClose} />

      {/* Drawer Container */}
      <div className="w-full sm:max-w-md h-full ios-glass border-l border-white/[0.1] flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
        {/* DRAWER HEADER */}
        <div className="p-4 px-5 border-b border-white/[0.08] flex items-center justify-between gap-3 ios-glass-bar">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <StickyNote className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                Quick Notes
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300">
                  {notes.length}
                </span>
              </h3>
              <p className="text-[11px] text-zinc-400">
                Training thoughts, form cues & goals
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isCreatingNew && (
              <button
                type="button"
                onClick={handleStartCreate}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-xs font-bold text-white shadow-sm transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-900 transition"
              title="Close drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* DRAWER BODY */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {isCreatingNew ? (
            /* CREATE / EDIT FORM */
            <form onSubmit={handleSaveNote} className="space-y-4 ios-glass-subtle p-4 rounded-3xl">
              {formError && (
                <div className="p-2.5 rounded-xl bg-[#FF453A]/15 border border-[#FF453A]/35 text-[#FF453A] text-xs font-semibold">
                  {formError}
                </div>
              )}
              <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
                <span className="text-xs font-bold text-white">
                  {editingNote ? 'Edit Training Note' : 'Create Quick Note'}
                </span>
                <button
                  type="button"
                  onClick={() => setIsCreatingNew(false)}
                  className="text-xs text-zinc-400 hover:text-white transition"
                >
                  Cancel
                </button>
              </div>

              {/* Title */}
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Squat Walkout Cue, Protein Goal..."
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                  autoFocus
                />
              </div>

              {/* Content */}
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Note Content *
                </label>
                <textarea
                  rows={4}
                  placeholder="Jot down technical cues, reminders, target numbers, or recovery thoughts..."
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 resize-none"
                  required
                />
              </div>

              {/* Category & Pin Option */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as QuickNoteCategory)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Color Accent
                  </label>
                  <select
                    value={formColor}
                    onChange={(e) => setFormColor(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="emerald">Emerald Green</option>
                    <option value="sky">Teal Mint</option>
                    <option value="amber">Warm Amber</option>
                    <option value="purple">Purple</option>
                    <option value="rose">Rose Red</option>
                  </select>
                </div>
              </div>

              {/* Pin checkbox */}
              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={formIsPinned}
                  onChange={(e) => setFormIsPinned(e.target.checked)}
                  className="rounded bg-zinc-950 border-zinc-800 text-emerald-500 focus:ring-0"
                />
                <span className="text-xs text-zinc-300 font-medium flex items-center gap-1.5">
                  <Pin className="w-3.5 h-3.5 text-amber-400" />
                  Pin this note to the top
                </span>
              </label>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreatingNew(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-zinc-400 hover:text-white rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-xs font-bold text-white shadow-md transition"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{editingNote ? 'Save Changes' : 'Save Note'}</span>
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* SEARCH & CATEGORY FILTER BAR */}
              <div className="space-y-2.5">
                {/* Search Bar */}
                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search notes, cues, goals..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-8 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-2.5 text-zinc-500 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Category Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {(['All', 'Pinned', ...CATEGORIES] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                        selectedCategory === cat
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                      }`}
                    >
                      {cat === 'Pinned' ? '📌 Pinned' : cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* NOTES LIST */}
              {filteredNotes.length === 0 ? (
                <div className="text-center py-16 px-4 bg-zinc-900/30 border border-zinc-800/80 rounded-3xl space-y-2">
                  <StickyNote className="w-8 h-8 text-zinc-600 mx-auto" />
                  <h4 className="text-sm font-bold text-white">No notes found</h4>
                  <p className="text-xs text-zinc-400 max-w-xs mx-auto">
                    {searchQuery
                      ? 'No notes match your search keywords.'
                      : 'You have no notes in this category yet. Tap "+ New" above to write down a cue, reminder, or training thought.'}
                  </p>
                  {!searchQuery && (
                    <button
                      type="button"
                      onClick={handleStartCreate}
                      className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-xs font-bold text-white shadow hover:bg-emerald-500 transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Write Note</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredNotes.map((note) => {
                    const style = CATEGORY_STYLES[note.category] || CATEGORY_STYLES.General;
                    const formattedDate = new Date(note.updatedAt || note.createdAt).toLocaleDateString(
                      undefined,
                      { month: 'short', day: 'numeric' }
                    );

                    return (
                      <div
                        key={note.id}
                        className={`rounded-2xl bg-zinc-900 border p-3.5 shadow-md transition group ${
                          note.isPinned ? 'border-amber-500/40' : 'border-zinc-800 hover:border-zinc-700'
                        }`}
                      >
                        {/* Note Top Bar: Category & Actions */}
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-850">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${style.bg} ${style.text} ${style.border}`}
                            >
                              {note.category}
                            </span>
                            {note.isPinned && (
                              <span className="flex items-center gap-1 text-[10px] font-bold text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded-md">
                                <Pin className="w-2.5 h-2.5 fill-amber-400" />
                                Pinned
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            {/* Pin Toggle */}
                            <button
                              type="button"
                              onClick={(e) => handleTogglePin(note, e)}
                              className={`p-1.5 rounded-lg transition ${
                                note.isPinned
                                  ? 'text-amber-400 hover:bg-amber-400/10'
                                  : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'
                              }`}
                              title={note.isPinned ? 'Unpin note' : 'Pin note to top'}
                            >
                              <Pin className={`w-3.5 h-3.5 ${note.isPinned ? 'fill-amber-400' : ''}`} />
                            </button>

                            {/* Copy Button */}
                            <button
                              type="button"
                              onClick={(e) => handleCopy(note, e)}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800 transition"
                              title="Copy to clipboard"
                            >
                              {copiedId === note.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>

                            {/* Edit Button */}
                            <button
                              type="button"
                              onClick={() => handleStartEdit(note)}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-800 transition"
                              title="Edit note"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete Button */}
                            <button
                              type="button"
                              onClick={(e) => handleDeleteNote(note.id, e)}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-950/30 transition"
                              title="Delete note"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Note Content */}
                        <div className="pt-2">
                          {note.title && (
                            <h4 className="text-sm font-bold text-white mb-1">
                              {note.title}
                            </h4>
                          )}
                          <p className="text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed">
                            {note.content}
                          </p>
                        </div>

                        {/* Note Footer */}
                        <div className="pt-2.5 mt-2 border-t border-zinc-850 flex items-center justify-between text-[10px] text-zinc-500 font-mono">
                          <span>Updated {formattedDate}</span>
                          {copiedId === note.id && (
                            <span className="text-emerald-400 font-sans font-semibold">
                              Copied to clipboard!
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
