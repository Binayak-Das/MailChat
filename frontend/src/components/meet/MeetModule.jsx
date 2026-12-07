import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Video,
  Plus,
  Keyboard,
  Calendar,
  Link2,
  Share2,
  Copy,
  Check,
  Clock,
  ArrowRight,
  Loader2,
  Radio,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { createMeeting, getMeetings, endMeeting } from '../../services/api';
import { cookieStorage } from '../../services/storage';
import ShareMeetModal from './ShareMeetModal';

// Formats a date into DD-MM-YYYY (and optional time)
const formatDateDDMMYYYY = (dateInput, includeTime = false) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  if (!includeTime) return `${dd}-${mm}-${yyyy}`;
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `${dd}-${mm}-${yyyy}, ${time}`;
};

// Video meetings dashboard for creating, scheduling, joining, and managing meetings
export default function MeetModule({ user, showToast }) {
  const navigate = useNavigate();
  const token = cookieStorage.getItem('mailchat_token');
  const currentUserId = (user?._id || user?.id)?.toString();
  const menuRef = useRef(null);

  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [showNewMenu, setShowNewMenu] = useState(false);
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'active' | 'ended'

  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduleTitle, setScheduleTitle] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');
  const [scheduleWaitingRoom, setScheduleWaitingRoom] = useState(false);

  const [createdMeeting, setCreatedMeeting] = useState(null);
  const [shareModalMeeting, setShareModalMeeting] = useState(null);
  const [copiedCode, setCopiedCode] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const MEETINGS_PER_PAGE = 12;

  // Fetches the user's meetings list from the server
  const loadMeetings = useCallback(async () => {
    if (!token) return;
    try {
      const res = await getMeetings(token);
      setMeetings(res.meetings || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadMeetings();
  }, [loadMeetings]);

  useEffect(() => {
    if (!showNewMenu) return;
    // Closes the new-meeting menu when clicking outside
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowNewMenu(false);
      }
    };
    // Closes the new-meeting menu when pressing Escape
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setShowNewMenu(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showNewMenu]);

  // Extracts a meeting code from a full URL or raw code string
  const extractCode = (raw) => {
    const val = (raw || '').trim();
    if (!val) return '';
    const match = val.match(/([a-z0-9]{3,4}-[a-z0-9]{3,5}-[a-z0-9]{3,4})/i);
    if (match) return match[1].toLowerCase();
    return val.split('/').pop().toLowerCase();
  };

  // Navigates to the meeting room using the entered code or link
  const handleJoinByInput = (e) => {
    e.preventDefault();
    const code = extractCode(joinInput);
    if (!code) {
      if (showToast) showToast('Enter a valid meeting code or link', 'error');
      return;
    }
    navigate(`/meet/${code}`);
  };

  // Creates an instant meeting and shows the share/join modal
  const handleInstantMeeting = async () => {
    setShowNewMenu(false);
    setCreating(true);
    try {
      const res = await createMeeting(token, {
        title: `${user?.name || 'MailChat'}'s Instant Meet`
      });
      if (res.meeting?.meetingCode) {
        setMeetings((prev) => [res.meeting, ...prev]);
        setCreatedMeeting(res.meeting);
      }
    } catch (err) {
      if (showToast) showToast(err.message || 'Could not start meeting', 'error');
    } finally {
      setCreating(false);
    }
  };

  // Creates a reusable meeting link for later use
  const handleCreateForLater = async () => {
    setShowNewMenu(false);
    setCreating(true);
    try {
      const res = await createMeeting(token, {
        title: `${user?.name || 'MailChat'}'s Meeting`
      });
      if (res.meeting) {
        setMeetings((prev) => [res.meeting, ...prev]);
        setCreatedMeeting(res.meeting);
      }
    } catch (err) {
      if (showToast) showToast(err.message || 'Could not create meeting link', 'error');
    } finally {
      setCreating(false);
    }
  };

  // Schedules a meeting with a title, date/time, and waiting room option
  const handleScheduleSubmit = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await createMeeting(token, {
        title: scheduleTitle.trim() || `${user?.name || 'MailChat'}'s Scheduled Meet`,
        scheduledAt: scheduleTime || new Date(Date.now() + 3600000).toISOString(),
        waitingRoomEnabled: scheduleWaitingRoom
      });
      if (res.meeting) {
        setMeetings((prev) => [res.meeting, ...prev]);
        setShowScheduleModal(false);
        setScheduleTitle('');
        setScheduleTime('');
        setScheduleWaitingRoom(false);
        setCreatedMeeting(res.meeting);
        if (showToast) showToast('Meeting scheduled! Share the link with your team.', 'success');
      }
    } catch (err) {
      if (showToast) showToast(err.message || 'Failed to schedule meeting', 'error');
    } finally {
      setCreating(false);
    }
  };

  // Copies a meeting's join URL to the clipboard
  const handleCopyLink = async (code) => {
    const url = `${window.location.origin}/meet/${code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(''), 2000);
      if (showToast) showToast('Meeting link copied!', 'success');
    } catch {
      if (showToast) showToast('Failed to copy', 'error');
    }
  };

  // Ends an active meeting for all participants
  const handleEndMeeting = async (code) => {
    try {
      await endMeeting(token, code);
      setMeetings((prev) =>
        prev.map((m) => (m.meetingCode === code ? { ...m, status: 'ended', liveParticipantCount: 0 } : m))
      );
      if (showToast) showToast('Meeting ended', 'info');
    } catch (err) {
      if (showToast) showToast(err.message || 'Could not end meeting', 'error');
    }
  };

  const filteredMeetings = meetings.filter((m) => {
    if (filterTab === 'active') return m.status !== 'ended';
    if (filterTab === 'ended') return m.status === 'ended';
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredMeetings.length / MEETINGS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * MEETINGS_PER_PAGE;
  const paginatedMeetings = filteredMeetings.slice(startIndex, startIndex + MEETINGS_PER_PAGE);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterTab]);

  const createdMeetingUrl = createdMeeting?.meetingCode
    ? `${window.location.origin}/meet/${createdMeeting.meetingCode}`
    : '';

  return (
    <div className="w-full space-y-5">
      {/* Top Header + Join Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Video Meetings
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Launch instant HD calls, create shareable links, or join with a code
              </p>
            </div>
          </div>

          <form onSubmit={handleJoinByInput} className="flex items-center gap-2 w-full lg:w-auto lg:min-w-[380px]">
            <div className="relative flex-1">
              <Keyboard className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="Enter a code or link (e.g. abc-defg-hij)"
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 text-sm focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
            <button
              type="submit"
              disabled={!joinInput.trim()}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white font-semibold text-sm cursor-pointer transition-colors shrink-0"
            >
              Join
            </button>
          </form>
        </div>

        {/* 3-Column Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-5 pt-5 border-t border-slate-200/80 dark:border-slate-800">
          <button
            type="button"
            disabled={creating}
            onClick={handleInstantMeeting}
            className="group p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-blue-500/50 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 text-left flex items-center gap-3.5 cursor-pointer transition-all disabled:opacity-60"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Start Instant Meeting
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Create a room & share link immediately
              </div>
            </div>
          </button>

          <button
            type="button"
            disabled={creating}
            onClick={handleCreateForLater}
            className="group p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-emerald-500/50 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 text-left flex items-center gap-3.5 cursor-pointer transition-all disabled:opacity-60"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Link2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Create Link for Later
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Generate a reusable invite link
              </div>
            </div>
          </button>

          <button
            type="button"
            disabled={creating}
            onClick={() => setShowScheduleModal(true)}
            className="group p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-purple-500/50 hover:bg-purple-50/50 dark:hover:bg-purple-950/20 text-left flex items-center gap-3.5 cursor-pointer transition-all disabled:opacity-60"
          >
            <div className="w-10 h-10 rounded-xl bg-purple-600/15 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Schedule a Meeting
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Set date, time & waiting room
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Meetings List */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Your Meetings
              </h3>
              {meetings.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold">
                  {meetings.length}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Rejoin active rooms, copy invite links, or share directly to chats
            </p>
          </div>

          {meetings.length > 0 && (
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 self-start">
              {[
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active' },
                { id: 'ended', label: 'Ended' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    filterTab === tab.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <div className="py-12 flex items-center justify-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : filteredMeetings.length === 0 ? (
          <div className="py-12 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            <Video className="w-9 h-9 text-slate-300 dark:text-slate-700 mx-auto" />
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              {meetings.length === 0 ? 'No meetings yet' : 'No meetings in this view'}
            </p>
            <p className="text-xs text-slate-400">
              {meetings.length === 0
                ? 'Use the quick actions above to start an instant call or schedule one.'
                : 'Switch tabs above to view other meetings.'}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {paginatedMeetings.map((m) => {
                const isHost = m.hostId === currentUserId;
                const isEnded = m.status === 'ended';
                return (
                  <div
                    key={m._id || m.meetingCode}
                    className="min-w-0 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col justify-between gap-3.5"
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {m.title}
                          </h4>
                          {m.liveParticipantCount > 0 && !isEnded && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold shrink-0 whitespace-nowrap">
                              <Radio className="w-3 h-3 animate-pulse" />
                              {m.liveParticipantCount} live
                            </span>
                          )}
                          {isEnded && (
                            <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-500 text-[10px] font-semibold shrink-0 whitespace-nowrap">
                              Ended
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                            {m.meetingCode}
                          </span>
                          <span className="flex items-center gap-1 whitespace-nowrap">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {m.scheduledAt
                                ? formatDateDDMMYYYY(m.scheduledAt, true)
                                : formatDateDDMMYYYY(m.createdAt, true)}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/70 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => handleCopyLink(m.meetingCode)}
                          className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                        >
                          {copiedCode === m.meetingCode ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{copiedCode === m.meetingCode ? 'Copied' : 'Copy'}</span>
                        </button>

                        {!isEnded && (
                          <button
                            type="button"
                            onClick={() => setShareModalMeeting(m)}
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                          >
                            <Share2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                            <span>Share</span>
                          </button>
                        )}

                        {isHost && !isEnded && (
                          <button
                            type="button"
                            onClick={() => handleEndMeeting(m.meetingCode)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors shrink-0"
                            title="End meeting for all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {!isEnded && (
                        <button
                          type="button"
                          onClick={() => navigate(`/meet/${m.meetingCode}`)}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                        >
                          <span>Join</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-5 pt-4 border-t border-slate-200/80 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Showing {startIndex + 1}–{Math.min(startIndex + MEETINGS_PER_PAGE, filteredMeetings.length)} of {filteredMeetings.length} meetings
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>

                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      className={`w-8 h-8 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        page === safePage
                          ? 'bg-blue-600 text-white'
                          : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {page}
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Meeting Created / Easy Share Modal */}
      {createdMeeting && (
        <div className="fixed inset-0 z-[90] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Video className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Your meeting is ready
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[240px]">
                    {createdMeeting.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreatedMeeting(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Link2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="text-xs font-mono text-slate-700 dark:text-slate-200 truncate">
                    {createdMeetingUrl}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyLink(createdMeeting.meetingCode)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                >
                  {copiedCode === createdMeeting.meetingCode ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedCode === createdMeeting.meetingCode ? 'Copied' : 'Copy Link'}</span>
                </button>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                <span>
                  Code:{' '}
                  <strong className="font-mono text-slate-800 dark:text-slate-200">
                    {createdMeeting.meetingCode}
                  </strong>
                </span>
                {createdMeeting.scheduledAt && (
                  <span>{formatDateDDMMYYYY(createdMeeting.scheduledAt, true)}</span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const m = createdMeeting;
                  setCreatedMeeting(null);
                  setShareModalMeeting(m);
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Share2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Share to Chat / Group</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const code = createdMeeting.meetingCode;
                  setCreatedMeeting(null);
                  navigate(`/meet/${code}`);
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>Join Meeting</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Schedule Modal */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-[90] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleScheduleSubmit}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Schedule a Meeting
              </h3>
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Meeting Title
              </label>
              <input
                type="text"
                required
                value={scheduleTitle}
                onChange={(e) => setScheduleTitle(e.target.value)}
                placeholder="e.g., Weekly Product Sync"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Date & Time
              </label>
              <input
                type="datetime-local"
                value={scheduleTime}
                onChange={(e) => setScheduleTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={scheduleWaitingRoom}
                onChange={(e) => setScheduleWaitingRoom(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Enable Waiting Room (Host admits participants)</span>
            </label>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer flex items-center gap-1.5"
              >
                {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Create & Share</span>
              </button>
            </div>
          </form>
        </div>
      )}

      <ShareMeetModal
        isOpen={Boolean(shareModalMeeting)}
        onClose={() => setShareModalMeeting(null)}
        meeting={shareModalMeeting}
        currentUser={user}
        showToast={showToast}
      />
    </div>
  );
}
