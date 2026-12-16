import { useState, useEffect } from 'react';
import { Calendar, Clock, ChevronLeft, ChevronRight, X, CalendarClock } from 'lucide-react';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const pad2 = (n) => String(n).padStart(2, '0');

const toDateKey = (date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

const getNextPresetDate = (daysAhead, hour, minute = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, minute, 0, 0);
  return d;
};

const getNextMonday = (hour = 9) => {
  const d = new Date();
  const day = d.getDay();
  const diff = day === 0 ? 1 : 8 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(hour, 0, 0, 0);
  return d;
};

const getDefaultScheduleDate = (initialDate) => {
  if (initialDate) {
    const parsed = new Date(initialDate);
    if (!Number.isNaN(parsed.getTime()) && parsed.getTime() > Date.now()) {
      return parsed;
    }
  }
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  if (d.getTime() <= Date.now() + 15 * 60 * 1000) {
    d.setHours(d.getHours() + 1);
  }
  return d;
};

export default function ScheduleCalendarModal({
  isOpen,
  initialDate = null,
  title = 'Schedule Send',
  confirmLabel = 'Schedule Email',
  onClose,
  onConfirm,
  isSubmitting = false
}) {
  const [viewMonth, setViewMonth] = useState(() => {
    const d = getDefaultScheduleDate(initialDate);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDateKey, setSelectedDateKey] = useState(() =>
    toDateKey(getDefaultScheduleDate(initialDate))
  );
  const [timeValue, setTimeValue] = useState(() => {
    const d = getDefaultScheduleDate(initialDate);
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  });
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const d = getDefaultScheduleDate(initialDate);
    setViewMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    setSelectedDateKey(toDateKey(d));
    setTimeValue(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`);
    setError('');
  }, [isOpen, initialDate]);

  if (!isOpen) return null;

  const todayKey = toDateKey(new Date());
  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const calendarCells = [];
  for (let i = 0; i < firstDayOfMonth; i += 1) {
    calendarCells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    calendarCells.push(new Date(year, month, day));
  }

  const combinedDate = (() => {
    if (!selectedDateKey || !timeValue) return new Date(NaN);
    const [y, m, d] = selectedDateKey.split('-').map(Number);
    const [hh, mm] = timeValue.split(':').map(Number);
    if ([y, m, d, hh, mm].some((n) => Number.isNaN(n))) return new Date(NaN);
    return new Date(y, m - 1, d, hh, mm, 0, 0);
  })();

  const applyPreset = (presetDate) => {
    setError('');
    setViewMonth(new Date(presetDate.getFullYear(), presetDate.getMonth(), 1));
    setSelectedDateKey(toDateKey(presetDate));
    setTimeValue(`${pad2(presetDate.getHours())}:${pad2(presetDate.getMinutes())}`);
  };

  const handleConfirm = () => {
    setError('');
    if (Number.isNaN(combinedDate.getTime())) {
      setError('Please select a valid date and time.');
      return;
    }
    if (combinedDate.getTime() <= Date.now()) {
      setError('Please pick a date and time in the future.');
      return;
    }
    onConfirm(combinedDate.toISOString());
  };

  const monthLabel = viewMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });

  const formattedPreview = Number.isNaN(combinedDate.getTime())
    ? 'Invalid date'
    : combinedDate.toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      });

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-4 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-4 h-4" />
            <span className="font-bold text-sm">{title}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 hover:bg-white/20 rounded-lg cursor-pointer transition-colors"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => applyPreset(getNextPresetDate(1, 9, 0))}
              className="px-2 py-1.5 rounded-xl text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-300 border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors text-left"
            >
              <div className="font-bold">Tomorrow</div>
              <div className="text-[10px] text-slate-400">9:00 AM</div>
            </button>
            <button
              type="button"
              onClick={() => applyPreset(getNextPresetDate(1, 13, 0))}
              className="px-2 py-1.5 rounded-xl text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-300 border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors text-left"
            >
              <div className="font-bold">Tomorrow PM</div>
              <div className="text-[10px] text-slate-400">1:00 PM</div>
            </button>
            <button
              type="button"
              onClick={() => applyPreset(getNextMonday(9))}
              className="px-2 py-1.5 rounded-xl text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-300 border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors text-left"
            >
              <div className="font-bold">Next Monday</div>
              <div className="text-[10px] text-slate-400">9:00 AM</div>
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/50 dark:bg-slate-950/40">
            <div className="flex items-center justify-between mb-2.5">
              <button
                type="button"
                onClick={() => setViewMonth(new Date(year, month - 1, 1))}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                title="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                <Calendar className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>{monthLabel}</span>
              </div>
              <button
                type="button"
                onClick={() => setViewMonth(new Date(year, month + 1, 1))}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                title="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center mb-1">
              {WEEKDAYS.map((day) => (
                <div key={day} className="text-[10px] font-bold text-slate-400 py-1">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cellDate, idx) => {
                if (!cellDate) {
                  return <div key={`empty-${idx}`} className="h-8" />;
                }
                const key = toDateKey(cellDate);
                const isPast = key < todayKey;
                const isSelected = key === selectedDateKey;
                const isToday = key === todayKey;

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={isPast}
                    onClick={() => {
                      setSelectedDateKey(key);
                      setError('');
                    }}
                    className={`h-8 rounded-lg text-xs font-semibold transition-all flex items-center justify-center ${
                      isPast
                        ? 'text-slate-300 dark:text-slate-700 cursor-not-allowed'
                        : isSelected
                          ? 'bg-indigo-600 text-white shadow-sm cursor-pointer'
                          : isToday
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 cursor-pointer hover:bg-indigo-100'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer'
                    }`}
                  >
                    {cellDate.getDate()}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
              <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Send Time</span>
            </div>
            <input
              type="time"
              value={timeValue}
              onChange={(e) => {
                setTimeValue(e.target.value);
                setError('');
              }}
              className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="px-3 py-2 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-900/60 text-xs text-indigo-700 dark:text-indigo-300 flex items-center justify-between">
            <span className="font-semibold">Scheduled for:</span>
            <span className="font-bold">{formattedPreview}</span>
          </div>

          {error && (
            <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/70 text-rose-700 dark:text-rose-400 text-xs font-semibold">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white flex items-center gap-1.5 shadow-md shadow-indigo-600/20 cursor-pointer"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Scheduling...' : confirmLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
