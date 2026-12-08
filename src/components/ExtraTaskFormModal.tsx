import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Category, ExtraTask, Priority } from '../types';
import { CATEGORIES, KANHA_IMAGES } from '../data/kanhaAssets';
import { getTodayKey } from '../utils/dateUtils';
import { useApp } from '../context/AppContext';
import { PixelStar } from './PixelDecorations';

interface ExtraTaskFormModalProps {
  open: boolean;
  defaultDate?: string;
  editingTask?: ExtraTask | null;
  onSave: (taskData: Omit<ExtraTask, 'id' | 'status' | 'createdAt' | 'updatedAt'>) => void;
  onClose: () => void;
}

export function ExtraTaskFormModal({
  open,
  defaultDate,
  editingTask,
  onSave,
  onClose,
}: ExtraTaskFormModalProps) {
  const { data } = useApp();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(defaultDate || getTodayKey());
  const [deadlineDate, setDeadlineDate] = useState('');
  const [deadline, setDeadline] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [category, setCategory] = useState<Category>('Projects');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      if (editingTask) {
        setTitle(editingTask.title);
        setDescription(editingTask.description);
        setDate(editingTask.date);
        const legacyDate =
          !editingTask.deadlineDate &&
          editingTask.deadline &&
          /^\d{4}-\d{2}-\d{2}$/.test(editingTask.deadline)
            ? editingTask.deadline
            : '';
        setDeadlineDate(editingTask.deadlineDate || legacyDate);
        setDeadline(legacyDate ? '' : editingTask.deadline || '');
        setPriority(editingTask.priority);
        setCategory(editingTask.category);
      } else {
        setTitle('');
        setDescription('');
        setDate(defaultDate || getTodayKey());
        setDeadlineDate('');
        setDeadline('');
        setPriority('medium');
        setCategory('Projects');
      }
      setError('');
    }
  }, [open, editingTask, defaultDate]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a task title.');
      return;
    }
    if (!date) {
      setError('Please choose a date for this task.');
      return;
    }
    onSave({
      title: title.trim(),
      description: description.trim(),
      date,
      deadlineDate: deadlineDate || undefined,
      deadline: deadline.trim() || undefined,
      priority,
      category,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#514D60]/30 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-3xl bg-[#FFFDF8] border-2 border-[#D9EAF7] shadow-xl p-6 animate-pop max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {data.profile.kanhaMode ? (
              <img
                src={KANHA_IMAGES.oneDay}
                alt="Kanha backpack"
                className="w-12 h-12 object-contain rounded-2xl bg-[#D9EAF7]/55 p-1"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-[#D9EAF7]/55 flex items-center justify-center">
                <PixelStar className="w-7 h-7" />
              </div>
            )}
            <div>
              <h3 className="font-pixel text-base text-[#514D60]">
                {editingTask ? 'Edit Extra Task' : 'New Extra Task'}
              </h3>
              <p className="text-xs text-[#7E7991]">One-time quest for a specific date</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-[#D9EAF7]/50 text-[#7E7991]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#6B667C] mb-1">Task Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError('');
              }}
              placeholder="e.g., Submit assignment, Attend team meeting"
              className="w-full rounded-2xl border border-[#DCE8F3] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#D9EAF7]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#6B667C] mb-1">
              Details (optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notes, links, or checklist..."
              className="w-full rounded-2xl border border-[#DCE8F3] bg-white px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#D9EAF7]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#6B667C] mb-1">Assigned Date *</label>
              <input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setError('');
                }}
                className="w-full rounded-2xl border border-[#DCE8F3] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#D9EAF7]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6B667C] mb-1">
                Deadline Date
              </label>
              <input
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className="w-full rounded-2xl border border-[#DCE8F3] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#D9EAF7]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6B667C] mb-1">
                Time (optional)
              </label>
              <input
                type="text"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                placeholder="e.g., 5:00 PM"
                className="w-full rounded-2xl border border-[#DCE8F3] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#D9EAF7]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#6B667C] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="w-full rounded-2xl border border-[#DCE8F3] bg-white px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#D9EAF7]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6B667C] mb-1">Priority</label>
              <div className="flex gap-1.5">
                {(['low', 'medium', 'high'] as Priority[]).map((p) => (
                  <button
                    type="button"
                    key={p}
                    onClick={() => setPriority(p)}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold capitalize border transition-all ${
                      priority === p
                        ? p === 'high'
                          ? 'bg-[#F6DCE8] border-[#DF9BB8] text-[#514D60]'
                          : p === 'medium'
                          ? 'bg-[#F8EDC9] border-[#DEC473] text-[#514D60]'
                          : 'bg-[#D9EFE3] border-[#96CFAF] text-[#514D60]'
                        : 'bg-white border-[#ECE8F6] text-[#7E7991]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && <p className="text-xs font-semibold text-[#B85A7C]">{error}</p>}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-2xl text-sm font-semibold bg-[#F6DCE8]/45 hover:bg-[#F6DCE8]/75 text-[#514D60]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-2xl text-sm font-bold bg-[#88BBE6] hover:bg-[#73ACE0] text-white shadow-xs"
            >
              {editingTask ? 'Save Task' : 'Add Extra Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
