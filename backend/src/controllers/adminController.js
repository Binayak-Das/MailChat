import Email from '../models/Email.js';
import Message from '../models/Message.js';
import Chat from '../models/Chat.js';
import Report from '../models/Report.js';
import Meeting from '../models/Meeting.js';
import ChatbotQuery from '../models/ChatbotQuery.js';
import {
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser as deleteFirebaseUser,
  getUsersMap,
  pickUserFields,
  formatUser
} from '../utils/userStore.js';

const IST_TIMEZONE = 'Asia/Kolkata';
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

// Shift a Date by +05:30 so UTC getters/setters operate on IST wall-clock components
const toISTShifted = (dateVal = new Date()) => new Date(new Date(dateVal).getTime() + IST_OFFSET_MS);
const fromISTShifted = (shiftedDate) => new Date(shiftedDate.getTime() - IST_OFFSET_MS);

const buildAnalyticsBuckets = (period) => {
  const nowIST = toISTShifted();
  const buckets = [];

  if (period === 'daily') {
    const startIST = new Date(nowIST);
    startIST.setUTCMinutes(0, 0, 0);
    startIST.setUTCHours(startIST.getUTCHours() - 23);

    for (let i = 0; i < 24; i++) {
      const bStartIST = new Date(startIST.getTime() + i * 3600 * 1000);
      const bStart = fromISTShifted(bStartIST);
      const bEnd = new Date(bStart.getTime() + 3600 * 1000);
      const hh = String(bStartIST.getUTCHours()).padStart(2, '0');
      buckets.push({
        start: bStart,
        end: bEnd,
        label: `${hh}:00`,
        fullLabel: bStart.toLocaleTimeString('en-IN', { timeZone: IST_TIMEZONE, hour: '2-digit', minute: '2-digit', hour12: true }),
        messages: 0,
        emails: 0,
        meetings: 0,
        newUsers: 0
      });
    }
    return { startDate: fromISTShifted(startIST), buckets };
  }

  if (period === 'weekly') {
    const startIST = new Date(nowIST);
    startIST.setUTCHours(0, 0, 0, 0);
    startIST.setUTCDate(startIST.getUTCDate() - 6);

    for (let i = 0; i < 7; i++) {
      const bStartIST = new Date(startIST);
      bStartIST.setUTCDate(startIST.getUTCDate() + i);
      const bEndIST = new Date(bStartIST);
      bEndIST.setUTCDate(bStartIST.getUTCDate() + 1);
      const bStart = fromISTShifted(bStartIST);
      const bEnd = fromISTShifted(bEndIST);
      buckets.push({
        start: bStart,
        end: bEnd,
        label: bStart.toLocaleDateString('en-IN', { timeZone: IST_TIMEZONE, weekday: 'short' }),
        fullLabel: bStart.toLocaleDateString('en-IN', { timeZone: IST_TIMEZONE, weekday: 'short', month: 'short', day: 'numeric' }),
        messages: 0,
        emails: 0,
        meetings: 0,
        newUsers: 0
      });
    }
    return { startDate: fromISTShifted(startIST), buckets };
  }

  if (period === 'monthly') {
    const startIST = new Date(nowIST);
    startIST.setUTCHours(0, 0, 0, 0);
    startIST.setUTCDate(startIST.getUTCDate() - 29);

    for (let i = 0; i < 30; i++) {
      const bStartIST = new Date(startIST);
      bStartIST.setUTCDate(startIST.getUTCDate() + i);
      const bEndIST = new Date(bStartIST);
      bEndIST.setUTCDate(bStartIST.getUTCDate() + 1);
      const bStart = fromISTShifted(bStartIST);
      const bEnd = fromISTShifted(bEndIST);
      buckets.push({
        start: bStart,
        end: bEnd,
        label: bStart.toLocaleDateString('en-IN', { timeZone: IST_TIMEZONE, month: 'short', day: 'numeric' }),
        fullLabel: bStart.toLocaleDateString('en-IN', { timeZone: IST_TIMEZONE, month: 'short', day: 'numeric', year: 'numeric' }),
        messages: 0,
        emails: 0,
        meetings: 0,
        newUsers: 0
      });
    }
    return { startDate: fromISTShifted(startIST), buckets };
  }

  // yearly: 12 monthly buckets
  const startIST = new Date(Date.UTC(nowIST.getUTCFullYear(), nowIST.getUTCMonth() - 11, 1, 0, 0, 0, 0));
  for (let i = 0; i < 12; i++) {
    const bStartIST = new Date(Date.UTC(startIST.getUTCFullYear(), startIST.getUTCMonth() + i, 1, 0, 0, 0, 0));
    const bEndIST = new Date(Date.UTC(startIST.getUTCFullYear(), startIST.getUTCMonth() + i + 1, 1, 0, 0, 0, 0));
    const bStart = fromISTShifted(bStartIST);
    const bEnd = fromISTShifted(bEndIST);
    buckets.push({
      start: bStart,
      end: bEnd,
      label: bStart.toLocaleDateString('en-IN', { timeZone: IST_TIMEZONE, month: 'short' }),
      fullLabel: bStart.toLocaleDateString('en-IN', { timeZone: IST_TIMEZONE, month: 'long', year: 'numeric' }),
      messages: 0,
      emails: 0,
      meetings: 0,
      newUsers: 0
    });
  }
  return { startDate: fromISTShifted(startIST), buckets };
};

const incrementBucket = (buckets, dateVal, field) => {
  if (!dateVal) return;
  const ts = new Date(dateVal).getTime();
  if (Number.isNaN(ts)) return;
  for (const b of buckets) {
    if (ts >= b.start.getTime() && ts < b.end.getTime()) {
      b[field] += 1;
      return;
    }
  }
};

// Return platform-wide user, email, chat, report, analytics, and health stats for admins
export const getPlatformActivity = async (req, res) => {
  try {
    const rawPeriod = String(req.query.period || 'daily').toLowerCase();
    const period = ['daily', 'weekly', 'monthly', 'yearly'].includes(rawPeriod)
      ? rawPeriod
      : 'daily';

    const { startDate, buckets } = buildAnalyticsBuckets(period);

    const allUsers = await getAllUsers(req.firebaseToken);
    const totalUsers = allUsers.length;
    const activeUsers = allUsers.filter(
      (u) => ['user', 'admin'].includes(u.role) && u.status !== 'banned'
    ).length;
    const pendingUsers = allUsers.filter((u) => u.role === 'pending').length;
    const adminUsers = allUsers.filter((u) => u.role === 'admin').length;
    const bannedUsers = allUsers.filter((u) => u.status === 'banned').length;

    const todayIST = toISTShifted();
    todayIST.setUTCHours(0, 0, 0, 0);
    const today = fromISTShifted(todayIST);

    const [
      totalEmails,
      emailsToday,
      totalMessages,
      messagesToday,
      totalChats,
      groupChats,
      totalReports,
      pendingReports,
      totalMeetings,
      periodMessages,
      periodEmails,
      periodChats,
      periodMeetings,
      periodReportsCount,
      groupChatDocs,
      chatbotAgg
    ] = await Promise.all([
      Email.countDocuments(),
      Email.countDocuments({ createdAt: { $gte: today } }),
      Message.countDocuments(),
      Message.countDocuments({ createdAt: { $gte: today } }),
      Chat.countDocuments(),
      Chat.countDocuments({ isGroupChat: true }),
      Report.countDocuments(),
      Report.countDocuments({ status: 'pending' }),
      Meeting.countDocuments(),
      Message.find({ createdAt: { $gte: startDate } })
        .select('sender chat createdAt isDeleted isEdited isForwarded attachments.name')
        .lean(),
      Email.find({ createdAt: { $gte: startDate } })
        .select('sender createdAt isDraft isScheduled isSpam')
        .lean(),
      Chat.find({ createdAt: { $gte: startDate } })
        .select('isGroupChat createdAt')
        .lean(),
      Meeting.find({ createdAt: { $gte: startDate } })
        .select('hostId createdAt')
        .lean(),
      Report.countDocuments({ createdAt: { $gte: startDate } }),
      Chat.find({ isGroupChat: true }).select('_id').lean(),
      ChatbotQuery.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }])
    ]);

    const directChats = totalChats - groupChats;
    const groupChatIdSet = new Set(groupChatDocs.map((c) => c._id.toString()));

    const onlineMap = req.app.get('onlineUsers');
    const onlineUsersCount = onlineMap ? onlineMap.size : 0;

    // Build user lookup map for analytics
    const allUsersById = new Map();
    let newUsersCount = 0;
    for (const u of allUsers) {
      const uid = (u._id || u.id)?.toString();
      if (uid) allUsersById.set(uid, u);
      if (u.createdAt && new Date(u.createdAt) >= startDate) {
        newUsersCount += 1;
        incrementBucket(buckets, u.createdAt, 'newUsers');
      }
    }

    const activeCommunicators = new Set();
    const userActivityMap = new Map(); // uid -> { messages: 0, emails: 0 }
    const activeChatIds = new Set();
    const hourlyCounts = new Array(24).fill(0);

    let directMessages = 0;
    let groupMessages = 0;
    let textOnly = 0;
    let withAttachments = 0;
    let editedMessages = 0;
    let forwardedMessages = 0;
    let deletedMessages = 0;

    for (const m of periodMessages) {
      incrementBucket(buckets, m.createdAt, 'messages');
      if (m.createdAt) {
        hourlyCounts[toISTShifted(m.createdAt).getUTCHours()] += 1;
      }
      if (m.chat) {
        const cid = m.chat.toString();
        activeChatIds.add(cid);
        if (groupChatIdSet.has(cid)) groupMessages += 1;
        else directMessages += 1;
      }
      if (m.sender) {
        const sid = m.sender.toString();
        activeCommunicators.add(sid);
        const entry = userActivityMap.get(sid) || { messages: 0, emails: 0 };
        entry.messages += 1;
        userActivityMap.set(sid, entry);
      }
      if (m.isDeleted) {
        deletedMessages += 1;
      } else {
        if (Array.isArray(m.attachments) && m.attachments.length > 0) withAttachments += 1;
        else textOnly += 1;
        if (m.isEdited) editedMessages += 1;
        if (m.isForwarded) forwardedMessages += 1;
      }
    }

    let sentEmails = 0;
    let draftEmails = 0;
    let scheduledEmails = 0;
    let spamEmails = 0;

    for (const e of periodEmails) {
      incrementBucket(buckets, e.createdAt, 'emails');
      if (e.createdAt) {
        hourlyCounts[toISTShifted(e.createdAt).getUTCHours()] += 1;
      }
      if (e.sender) {
        const sid = e.sender.toString();
        activeCommunicators.add(sid);
        const entry = userActivityMap.get(sid) || { messages: 0, emails: 0 };
        entry.emails += 1;
        userActivityMap.set(sid, entry);
      }
      if (e.isSpam) spamEmails += 1;
      else if (e.isDraft) draftEmails += 1;
      else if (e.isScheduled) scheduledEmails += 1;
      else sentEmails += 1;
    }

    for (const mt of periodMeetings) {
      incrementBucket(buckets, mt.createdAt, 'meetings');
    }

    let peakHour = 0;
    let peakCount = 0;
    hourlyCounts.forEach((c, h) => {
      if (c > peakCount) {
        peakCount = c;
        peakHour = h;
      }
    });
    const peakHourLabel = `${String(peakHour).padStart(2, '0')}:00 - ${String((peakHour + 1) % 24).padStart(2, '0')}:00`;

    const topActiveUsers = Array.from(userActivityMap.entries())
      .map(([uid, counts]) => {
        const u = allUsersById.get(uid);
        return {
          _id: uid,
          name: u?.name || 'Unknown User',
          email: u?.email || '',
          avatar: u?.avatar || '',
          role: u?.role || 'user',
          messageCount: counts.messages,
          emailCount: counts.emails,
          totalActivity: counts.messages + counts.emails
        };
      })
      .sort((a, b) => b.totalActivity - a.totalActivity)
      .slice(0, 5);

    const chatbotSummary = { total: 0, solved: 0, pending: 0 };
    for (const row of chatbotAgg) {
      if (row._id === 'solved') chatbotSummary.solved = row.count;
      else if (row._id === 'pending') chatbotSummary.pending = row.count;
      chatbotSummary.total += row.count;
    }

    const recentUsers = allUsers.slice(0, 8).map((u) =>
      pickUserFields(u, ['name', 'email', 'role', 'status', 'createdAt', 'avatar'])
    );

    const rawReports = await Report.find().sort({ createdAt: -1 }).limit(6).lean();
    const reportUserIds = rawReports.flatMap((r) => [r.reporter, r.reportedUser]);
    const usersMap = await getUsersMap(reportUserIds, req.firebaseToken);

    const recentReports = rawReports.map((r) => ({
      ...r,
      reporter: pickUserFields(usersMap.get(r.reporter?.toString()), ['name', 'email']) || {
        _id: r.reporter,
        name: 'Deleted User',
        email: ''
      },
      reportedUser: pickUserFields(usersMap.get(r.reportedUser?.toString()), [
        'name',
        'email',
        'status'
      ]) || {
        _id: r.reportedUser,
        name: 'Deleted User',
        email: '',
        status: 'deleted'
      }
    }));

    const systemHealth = {
      status: 'operational',
      uptimeSeconds: Math.floor(process.uptime()),
      memoryUsageMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
      nodeVersion: process.version,
      serverTime: new Date().toISOString()
    };

    return res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        activeUsers,
        pendingUsers,
        adminUsers,
        bannedUsers,
        totalEmails,
        emailsToday,
        totalMessages,
        messagesToday,
        totalChats,
        groupChats,
        directChats,
        totalReports,
        pendingReports,
        totalMeetings,
        onlineUsersCount
      },
      analytics: {
        period,
        startDate: startDate.toISOString(),
        periodStats: {
          messagesCount: periodMessages.length,
          emailsCount: periodEmails.length,
          chatsCreated: periodChats.length,
          meetingsCount: periodMeetings.length,
          newUsersCount,
          activeCommunicatorsCount: activeCommunicators.size,
          attachmentsMessagesCount: withAttachments,
          reportsCount: periodReportsCount
        },
        timeline: buckets.map(({ label, fullLabel, messages, emails, meetings, newUsers }) => ({
          label,
          fullLabel,
          messages,
          emails,
          meetings,
          newUsers
        })),
        insights: {
          directVsGroup: {
            directChats,
            groupChats,
            directMessages,
            groupMessages
          },
          messageTypes: {
            textOnly,
            withAttachments,
            edited: editedMessages,
            forwarded: forwardedMessages,
            deleted: deletedMessages
          },
          emailBreakdown: {
            sent: sentEmails,
            drafts: draftEmails,
            scheduled: scheduledEmails,
            spam: spamEmails
          },
          peakActivityHour: {
            hour: peakHour,
            count: peakCount,
            label: peakCount > 0 ? peakHourLabel : 'No activity yet'
          },
          avgMessagesPerActiveChat:
            activeChatIds.size > 0
              ? Number((periodMessages.length / activeChatIds.size).toFixed(1))
              : 0,
          topActiveUsers,
          chatbot: chatbotSummary
        }
      },
      systemHealth,
      recentUsers,
      recentReports
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Error fetching platform activity'
    });
  }
};

// Permanently delete a user account (excluding the admin's own account)
export const deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;

    if (userId.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own account'
      });
    }

    const user = await getUserById(userId, req.firebaseToken);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    await deleteFirebaseUser(userId, req.firebaseToken);

    const io = req.app.get('io');
    if (io) {
      io.emit('user_deleted', { userId });
    }

    return res.status(200).json({
      success: true,
      message: `User ${user.name} was permanently removed`
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Error deleting user'
    });
  }
};

// Update a user's status between active, banned, or suspended
export const toggleUserBan = async (req, res) => {
  try {
    const { userId } = req.params;
    const { status } = req.body;

    if (!status || !['active', 'banned', 'suspended'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be active, banned, or suspended'
      });
    }

    if (userId.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot change your own account status'
      });
    }

    const user = await updateUser(userId, { status }, req.firebaseToken);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const formatted = formatUser(user);
    const io = req.app.get('io');
    if (io) {
      io.emit('user_updated', formatted);
    }

    return res.status(200).json({
      success: true,
      message: `User status changed to ${status}`,
      user: formatted
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Error updating user status'
    });
  }
};
