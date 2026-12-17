import { useState, useEffect, useRef, useCallback, Fragment } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { cookieStorage } from '../../services/storage';
import UserAvatar from '../common/UserAvatar';
import {
  MessageSquare,
  Users,
  Search,
  Send,
  Plus,
  Smile,
  MoreVertical,
  ArrowLeft,
  X,
  Check,
  CheckCheck,
  UserPlus,
  UserMinus,
  LogOut,
  Edit2,
  Trash2,
  Reply,
  Forward,
  ShieldAlert,
  UserX,
  UserCheck,
  Paperclip,
  Image as ImageIcon,
  FileText,
  Download,
  Maximize2,
  Loader2,
  Info,
  CornerUpLeft,
  AlertTriangle,
  Video,
  Copy,
  ExternalLink,
  Bot,
  ChevronDown,
  ChevronUp,
  Mic,
  MicOff
} from 'lucide-react';
import { HARDCODED_QA, getChatbotReply } from '../chatbot/chatbotData';
import {
  fetchChats,
  accessOrCreateChat,
  getChatUsers,
  createGroupChat,
  renameGroupChat,
  addMemberToGroup,
  removeMemberFromGroup,
  fetchMessages,
  sendMessage,
  editMessage,
  deleteMessage,
  forwardMessage,
  logChatbotQuery,
  getMyChatbotQueries,
  lookupChatbotSolution,
  markMessagesRead,
  toggleMessageReaction,
  getContacts,
  addContact,
  removeContact,
  searchContacts,
  getBlockedUsers,
  blockUser,
  unblockUser,
  createReport,
  getPresenceStatus,
  createMeeting,
  shareMeetingToChats,
  exportChat
} from '../../services/api';
import { getSocket, initSocket } from '../../services/socket';
import { playWhatsAppNotificationSound } from '../../services/sound';
import { sendDesktopNotification } from '../../services/pushNotification';

const EMOJI_CATEGORIES = [
  {
    name: 'Smileys',
    icon: '😊',
    emojis: [
      '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '🙃', '😉', '😊', '😇',
      '🥰', '😍', '🤩', '😘', '😗', '😚', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗',
      '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '🤥',
      '😌', '😔', '😪', '😴', '😷', '🤒', '🤕', '🥳', '😎', '🤓', '🧐', '😕', '😟',
      '🙁', '😮', '😯', '😲', '😳', '🥺', '😦', '😧', '😨', '😰', '😥', '😢', '😭'
    ]
  },
  {
    name: 'Gestures',
    icon: '👍',
    emojis: [
      '👍', '👎', '👏', '🙌', '👐', '🤝', '✌️', '🤞', '🤟', '🤘', '👌', '🤌', '🤏',
      '👈', '👉', '👆', '👇', '☝️', '✋', '🤚', '🖐️', '🖖', '👋', '🤙', '💪', '🦾',
      '✍️', '🙏', '🦶', '🦵', '👂', '🦻', '👃', '🧠', '🫀', '🫁', '👀', '👁️'
    ]
  },
  {
    name: 'Reactions',
    icon: '❤️',
    emojis: [
      '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞',
      '💓', '💗', '💖', '💘', '💝', '💟', '🔥', '✨', '🌟', '💫', '⭐', '💥', '💯',
      '🎉', '🎊', '🏆', '🥇', '🥈', '🥉', '🚀', '⚡', '☀️', '🌈', '💎', '🎯', '💡'
    ]
  },
  {
    name: 'Work',
    icon: '💼',
    emojis: [
      '✉️', '📩', '📨', '📧', '📤', '📥', '📦', '🏷️', '📌', '📍', '📎', '📏', '📐',
      '📑', '📊', '📈', '📉', '📜', '📋', '📅', '📆', '🗂️', '📁', '📂', '🗄️', '💼',
      '💻', '🖥️', '📱', '🔒', '🔑', '💡', '⏰', '⏳', '⌛', '🔔', '📣', '📢', '🔍'
    ]
  }
];

// Formats a byte count into a readable file size (e.g. KB, MB)
const formatFileSize = (bytes) => {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

// Formats a user's last seen timestamp into a friendly string
const formatLastSeen = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '';

  const now = new Date();

  const hours = date.getHours();
  const minutes = date.getMinutes();
  const ampm = hours >= 12 ? 'pm' : 'am';
  const hour12 = hours % 12 || 12;
  const minutePad = minutes < 10 ? `0${minutes}` : minutes;
  const timeStr = `${hour12}:${minutePad}${ampm}`;

  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  if (isToday) {
    return `today at ${timeStr}`;
  }
  if (isYesterday) {
    return `yesterday at ${timeStr}`;
  }

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthStr = monthNames[date.getMonth()];
  const day = date.getDate();

  if (date.getFullYear() === now.getFullYear()) {
    return `${monthStr} ${day} at ${timeStr}`;
  }
  return `${monthStr} ${day}, ${date.getFullYear()} at ${timeStr}`;
};

// Returns a YYYY-MM-DD key in local time for grouping messages by date
const getLocalDateKey = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Formats a message date into "Today", "Yesterday", or a short date
const formatChatDateLabel = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const key = getLocalDateKey(d);
  const todayKey = getLocalDateKey(now);
  if (key === todayKey) return 'Today';

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (key === getLocalDateKey(yesterday)) return 'Yesterday';

  return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
};

// Formats a chat's latest message timestamp for the sidebar list
const formatChatListTimestamp = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const key = getLocalDateKey(d);
  if (key === getLocalDateKey(now)) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (key === getLocalDateKey(yesterday)) return 'Yesterday';

  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

// Renders modal content into document.body using a React portal
const ModalPortal = ({ children }) => {
  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
};

// Real-time chat workspace supporting 1:1 chats, groups, contacts, and MailChat AI
export default function ChatModule({ user, showToast, onUnreadCountChange }) {
  const navigate = useNavigate();
  const token = cookieStorage.getItem('mailchat_token');
  const currentUserId = user?._id || user?.id;
  const [startingMeet, setStartingMeet] = useState(false);

  const [chats, setChats] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingChats, setLoadingChats] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [sidebarTab, setSidebarTab] = useState('chats');
  const [chatTab, setChatTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);

  const [replyingTo, setReplyingTo] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [forwardingMessage, setForwardingMessage] = useState(null);
  const [showForwardModal, setShowForwardModal] = useState(false);
  const [forwardTargetIds, setForwardTargetIds] = useState([]);
  const [forwardSearch, setForwardSearch] = useState('');
  const [forwardLoading, setForwardLoading] = useState(false);

  const [activeMessageActionId, setActiveMessageActionId] = useState(null);
  const [chatHeaderMenuOpen, setChatHeaderMenuOpen] = useState(false);

  const [savedContacts, setSavedContacts] = useState([]);
  const [blockedUsersList, setBlockedUsersList] = useState([]);
  const [contactSearchQuery, setContactSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [showAddContactModal, setShowAddContactModal] = useState(false);

  const [reportingUser, setReportingUser] = useState(null);
  const [reportReason, setReportReason] = useState('Spam');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  const [attachments, setAttachments] = useState([]);
  const [previewMedia, setPreviewMedia] = useState(null);
  const fileInputRef = useRef(null);
  const imageInputRef = useRef(null);

  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [selectedEmojiCat, setSelectedEmojiCat] = useState('Smileys');
  const [emojiSearch, setEmojiSearch] = useState('');
  const emojiPickerRef = useRef(null);
  const messageInputRef = useRef(null);

  const [onlineUsers, setOnlineUsers] = useState([]);
  const [userStatuses, setUserStatuses] = useState({});
  const [typingUsers, setTypingUsers] = useState(new Set());
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  const [showNewDirectModal, setShowNewDirectModal] = useState(false);
  const [showNewGroupModal, setShowNewGroupModal] = useState(false);
  const [showGroupInfoModal, setShowGroupInfoModal] = useState(false);

  const [contacts, setContacts] = useState([]);
  const [contactSearch, setContactSearch] = useState('');

  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

  const [isEditingName, setIsEditingName] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [addingMemberUserId, setAddingMemberUserId] = useState('');

  // Default MailChat AI assistant state (persisted in localStorage + MongoDB)
  const MAILCHAT_AI_CHAT_ID = 'mailchat-ai-assistant';
  const [aiMessages, setAiMessages] = useState(() => {
    try {
      if (currentUserId) {
        const saved = localStorage.getItem(`mailchat_ai_msgs_${currentUserId}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return [
      {
        _id: 'ai-welcome',
        id: 'ai-welcome',
        sender: { _id: 'mailchat-ai', id: 'mailchat-ai', name: 'MailChat AI' },
        content:
          'Hi! I am MailChat AI. Pick a suggested question below or type your own!',
        readBy: [],
        deliveredTo: [],
        reactions: [],
        createdAt: new Date().toISOString()
      }
    ];
  });
  const [aiTyping, setAiTyping] = useState(false);
  const [showAiSuggestions, setShowAiSuggestions] = useState(true);
  const aiTypingTimerRef = useRef(null);
  const [isListening, setIsListening] = useState(false);
  const speechRecognitionRef = useRef(null);

  const [exportingChat, setExportingChat] = useState(false);
  const [showMessageSearch, setShowMessageSearch] = useState(false);
  const [messageSearchQuery, setMessageSearchQuery] = useState('');
  const [activeSearchMatchIndex, setActiveSearchMatchIndex] = useState(-1);
  const [focusedSearchMsgId, setFocusedSearchMsgId] = useState(null);
  const messageSearchInputRef = useRef(null);

  const processedReceivedMsgIdsRef = useRef(new Set());

  const messagesEndRef = useRef(null);
  const activeChatRef = useRef(activeChat);
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);

  useEffect(() => {
    activeChatRef.current = activeChat;
  }, [activeChat]);

  useEffect(() => {
    // Closes open emoji pickers and action menus when clicking outside
    const handleClickOutside = (e) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target)) {
        setShowEmojiPicker(false);
      }
      if (!e.target.closest('.message-action-menu-container')) {
        setActiveMessageActionId(null);
      }
      if (!e.target.closest('.chat-header-menu-container')) {
        setChatHeaderMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Smoothly scrolls the message list to the bottom
  const scrollToBottom = (behavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  useEffect(() => {
    if (!currentUserId) return;
    try {
      localStorage.setItem(`mailchat_ai_msgs_${currentUserId}`, JSON.stringify(aiMessages));
    } catch {
      // Ignore storage errors
    }
  }, [aiMessages, currentUserId]);

  useEffect(() => {
    return () => {
      if (aiTypingTimerRef.current) {
        clearTimeout(aiTypingTimerRef.current);
      }
      if (speechRecognitionRef.current) {
        try {
          speechRecognitionRef.current.stop();
        } catch {
          // Ignore stop errors on unmount
        }
      }
    };
  }, []);

  // Stops active browser speech-to-text recognition
  const stopVoiceRecognition = useCallback(() => {
    if (speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      speechRecognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  // Starts or stops voice-to-text dictation in the message input
  const handleToggleVoiceRecognition = async () => {
    if (isListening) {
      stopVoiceRecognition();
      return;
    }

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      showToast?.('Voice recognition requires a secure HTTPS connection.', 'error');
      return;
    }

    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      showToast?.('Voice recognition is not supported in this browser. Try Chrome or Edge.', 'error');
      return;
    }

    // Ensure microphone permission is granted before starting SpeechRecognition
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        micStream.getTracks().forEach((t) => t.stop());
      } catch (err) {
        if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
          showToast?.('No microphone was found on this device.', 'error');
        } else {
          showToast?.('Microphone permission denied for voice recognition.', 'error');
        }
        return;
      }
    }

    // Configures and starts the Web Speech API recognition instance
    const startRecognition = (useDefaultLang = false) => {
      if (speechRecognitionRef.current) {
        try {
          speechRecognitionRef.current.abort();
        } catch {
          // Ignore abort errors
        }
        speechRecognitionRef.current = null;
      }

      const recognition = new SpeechRecognition();
      if (!useDefaultLang && navigator?.language) {
        recognition.lang = navigator.language;
      }
      recognition.interimResults = true;
      recognition.continuous = false;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += event.results[i][0]?.transcript || '';
        }
        setMessageInput(transcript.trimStart());
      };

      recognition.onerror = (event) => {
        const errCode = event?.error;
        if (errCode === 'language-not-supported' && !useDefaultLang) {
          startRecognition(true);
          return;
        }
        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          showToast?.('Microphone permission denied for voice recognition.', 'error');
        } else if (errCode === 'audio-capture') {
          showToast?.('No microphone found or microphone is in use.', 'error');
        } else if (errCode === 'network') {
          showToast?.('Speech recognition service unavailable. Check your connection or try Chrome/Edge.', 'error');
        } else if (errCode === 'no-speech') {
          showToast?.('No speech was detected. Please try again.', 'info');
        } else if (errCode && errCode !== 'aborted') {
          showToast?.(`Voice recognition failed (${errCode}). Please try again.`, 'error');
        }
        setIsListening(false);
        speechRecognitionRef.current = null;
      };

      recognition.onend = () => {
        setIsListening(false);
        speechRecognitionRef.current = null;
        messageInputRef.current?.focus();
      };

      speechRecognitionRef.current = recognition;
      recognition.start();
    };

    try {
      startRecognition(false);
    } catch {
      setIsListening(false);
      speechRecognitionRef.current = null;
      showToast?.('Could not start voice recognition.', 'error');
    }
  };

  // Extracts display name, online status, avatar, and partner info for a chat
  const getChatDetails = useCallback((chat) => {
    if (!chat) return { name: 'Chat', isOnline: false, subtitle: '', avatarInitials: 'CH', partner: null };

    if (chat.isAiChat) {
      return {
        name: 'MailChat AI',
        isOnline: true,
        subtitle: '',
        avatarInitials: 'AI',
        isGroup: false,
        isAiChat: true,
        partner: null
      };
    }

    if (chat.isGroupChat) {
      return {
        name: chat.chatName || 'Group Chat',
        isOnline: false,
        subtitle: `${chat.users?.length || 0} members`,
        avatarInitials: (chat.chatName || 'GP').slice(0, 2).toUpperCase(),
        isGroup: true,
        partner: null
      };
    }

    const partner = chat.users?.find((u) => (u._id || u.id || u).toString() !== currentUserId?.toString());
    const pid = partner ? (partner._id || partner.id || partner).toString() : '';
    const isOnline = pid ? onlineUsers.includes(pid) : false;
    const name = partner?.name || 'Direct Message';
    const statusInfo = pid ? userStatuses[pid] : null;
    const lastSeenDate = statusInfo?.lastSeen || partner?.lastSeen;
    const subtitle = isOnline
      ? 'Online'
      : lastSeenDate
        ? `Last seen ${formatLastSeen(lastSeenDate)}`
        : partner?.email || 'Offline';

    return {
      name,
      isOnline,
      subtitle,
      avatar: partner?.avatar || '',
      avatarInitials: name.slice(0, 2).toUpperCase(),
      partner,
      isGroup: false
    };
  }, [currentUserId, onlineUsers, userStatuses]);

  // Fetches all chat conversations and updates the unread message count
  const loadChats = useCallback(async (silent = false) => {
    if (!token) return;
    if (!silent) setLoadingChats(true);
    try {
      const data = await fetchChats(token);
      if (data.chats) {
        setChats(data.chats);
        const totalUnread = data.chats.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
        if (onUnreadCountChange) onUnreadCountChange(totalUnread);
      }
    } catch (err) {
      console.error('Error fetching chats:', err);
    } finally {
      if (!silent) setLoadingChats(false);
    }
  }, [token, onUnreadCountChange]);

  useEffect(() => {
    if (!chats) return;
    const totalUnread = chats.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
    if (onUnreadCountChange) onUnreadCountChange(totalUnread);
  }, [chats, onUnreadCountChange]);

  // Loads saved contacts and blocked users from the backend
  const loadContactsData = useCallback(async () => {
    if (!token) return;
    try {
      const [contactsRes, blockedRes] = await Promise.all([
        getContacts(token),
        getBlockedUsers(token)
      ]);
      if (contactsRes.contacts) setSavedContacts(contactsRes.contacts);
      if (blockedRes.blockedUsers) setBlockedUsersList(blockedRes.blockedUsers);
    } catch (err) {
      console.error('Error fetching contacts / blocked list:', err);
    }
  }, [token]);

  // Searches and loads users available for direct chats or group creation
  const loadAllUsersForGroup = useCallback(async (search = '') => {
    if (!token) return;
    try {
      const data = await getChatUsers(token, search);
      if (data.users) setContacts(data.users);
    } catch (err) {
      console.error('Failed to load users for group:', err);
    }
  }, [token]);

  useEffect(() => {
    loadChats();
    loadContactsData();
    loadAllUsersForGroup('');

    if (token) {
      getPresenceStatus(token)
        .then((res) => {
          if (res?.onlineUsers) setOnlineUsers(res.onlineUsers);
          if (res?.userStatuses) setUserStatuses(res.userStatuses);
        })
        .catch(() => { });
    }
  }, [loadChats, loadContactsData, loadAllUsersForGroup, token]);

  useEffect(() => {
    if (!user || !token) return;

    const socket = initSocket(user);
    socket.emit('get_online_users');

    // Requests the online users list once the socket connects
    const handleConnected = () => {
      socket.emit('get_online_users');
    };

    // Updates the list of currently online user IDs
    const handleOnlineUsers = (usersList) => {
      setOnlineUsers(usersList);
    };

    // Updates a user's online/offline status and last-seen timestamp
    const handleUserPresence = (data) => {
      if (data?.onlineUsers) {
        setOnlineUsers(data.onlineUsers);
      }
      if (data?.userId) {
        setUserStatuses((prev) => ({
          ...prev,
          [data.userId]: {
            isOnline: data.status === 'online',
            lastSeen: data.lastSeen || new Date()
          }
        }));
      }
    };

    // Joins a newly created chat room and adds it to the chat list
    const handleNewChat = (newChat) => {
      if (!newChat) return;
      const newChatId = (newChat._id || newChat.id)?.toString();
      if (newChatId) {
        socket.emit('join_chat', newChatId);
      }
      setChats((prev) => {
        const exists = prev.some((c) => (c._id || c.id)?.toString() === newChatId);
        if (exists) {
          return prev.map((c) => ((c._id || c.id)?.toString() === newChatId ? newChat : c));
        }
        return [newChat, ...prev];
      });
      loadChats(true);
    };

    // Handles an incoming chat message, plays alerts, and updates unread counts
    const handleMessageReceived = (newMessage) => {
      if (!newMessage) return;
      const senderId = (newMessage.sender?._id || newMessage.sender?.id || newMessage.sender)?.toString();
      if (senderId && senderId === currentUserId?.toString()) return;

      const msgChatId = (newMessage.chat?._id || newMessage.chat?.id || newMessage.chat)?.toString();
      const currentActiveId = activeChatRef.current?._id?.toString();
      const newMsgId = (newMessage._id || newMessage.id)?.toString();

      if (newMsgId) {
        if (processedReceivedMsgIdsRef.current.has(newMsgId)) {
          return;
        }
        processedReceivedMsgIdsRef.current.add(newMsgId);
        if (processedReceivedMsgIdsRef.current.size > 200) {
          const first = processedReceivedMsgIdsRef.current.values().next().value;
          processedReceivedMsgIdsRef.current.delete(first);
        }
      }

      if (currentActiveId === msgChatId) {
        setMessages((prev) => {
          if (prev.some((m) => (m._id || m.id)?.toString() === newMsgId)) return prev;
          return [...prev, newMessage];
        });
        setTimeout(() => scrollToBottom(), 50);

        socket.emit('mark_messages_read', { chatId: msgChatId });
        markMessagesRead(token, msgChatId).catch(() => { });
      } else {
        const audioPref = cookieStorage.getItem('mailchat_pref_audio_alerts');
        if (audioPref !== 'false') playWhatsAppNotificationSound();
        const senderName = newMessage.sender?.name || 'Someone';
        const snippet = newMessage.content || (newMessage.attachments?.length ? 'Sent an attachment' : 'New message');
        sendDesktopNotification(`Message from ${senderName}`, {
          body: snippet,
          tag: `chat-${msgChatId}`
        });
        showToast?.(`Message from ${senderName}: ${snippet}`, 'info');
      }

      socket.emit('message_delivered_ack', {
        messageId: newMsgId,
        senderId,
        chatId: msgChatId
      });

      setChats((prevChats) => {
        const chatIndex = prevChats.findIndex((c) => (c._id || c.id)?.toString() === msgChatId);
        const isCurrentlyActive = currentActiveId === msgChatId;
        if (chatIndex > -1) {
          const currentUnread = prevChats[chatIndex].unreadCount || 0;
          const updatedChat = {
            ...prevChats[chatIndex],
            latestMessage: newMessage,
            unreadCount: isCurrentlyActive ? 0 : currentUnread + 1,
            updatedAt: new Date().toISOString()
          };
          const rest = prevChats.filter((_, idx) => idx !== chatIndex);
          return [updatedChat, ...rest];
        } else {
          loadChats(true);
          const newChatObj = typeof newMessage.chat === 'object' && newMessage.chat !== null
            ? { ...newMessage.chat, latestMessage: newMessage, unreadCount: isCurrentlyActive ? 0 : 1, updatedAt: new Date().toISOString() }
            : null;
          return newChatObj ? [newChatObj, ...prevChats] : prevChats;
        }
      });
    };

    // Updates an existing chat in the list when group details change
    const handleChatUpdated = (updatedChat) => {
      if (!updatedChat) return;
      const cid = (updatedChat._id || updatedChat.id)?.toString();
      if (cid) {
        socket.emit('join_chat', cid);
      }
      setChats((prev) => {
        const exists = prev.some((c) => (c._id || c.id)?.toString() === cid);
        if (exists) {
          return prev.map((c) => ((c._id || c.id)?.toString() === cid ? { ...c, ...updatedChat } : c));
        }
        return [updatedChat, ...prev];
      });
      loadChats(true);
    };

    // Marks a sent message as delivered when the recipient receives it
    const handleMessageDelivered = ({ messageId, userId }) => {
      setMessages((prev) =>
        prev.map((m) => {
          if ((m._id || m.id)?.toString() === messageId?.toString()) {
            const delivered = Array.isArray(m.deliveredTo) ? m.deliveredTo : [];
            const exists = delivered.some((u) => (u._id || u.id || u)?.toString() === userId?.toString());
            return exists ? m : { ...m, deliveredTo: [...delivered, userId] };
          }
          return m;
        })
      );
    };

    // Marks messages in the active chat as read when the recipient views them
    const handleMessagesRead = ({ chatId, userId }) => {
      if (activeChatRef.current?._id?.toString() === chatId?.toString()) {
        setMessages((prev) =>
          prev.map((m) => {
            const readBy = Array.isArray(m.readBy) ? m.readBy : [];
            const exists = readBy.some((u) => (u._id || u.id || u)?.toString() === userId?.toString());
            return exists ? m : { ...m, readBy: [...readBy, userId] };
          })
        );
      }
    };

    // Replaces an edited message in the current conversation view
    const handleMessageUpdated = (updatedMessage) => {
      const updatedId = (updatedMessage._id || updatedMessage.id)?.toString();
      setMessages((prev) =>
        prev.map((m) => ((m._id || m.id)?.toString() === updatedId ? updatedMessage : m))
      );
    };

    // Marks a deleted message as removed in the current conversation view
    const handleMessageDeleted = ({ messageId }) => {
      setMessages((prev) =>
        prev.map((m) => {
          if ((m._id || m.id)?.toString() === messageId?.toString()) {
            return {
              ...m,
              isDeleted: true,
              content: 'This message was deleted',
              attachments: []
            };
          }
          return m;
        })
      );
    };

    // Shows notifications and updates the list on group membership changes
    const handleGroupActivity = ({ title, message, chat }) => {
      const audioPref = cookieStorage.getItem('mailchat_pref_audio_alerts');
      if (audioPref !== 'false') playWhatsAppNotificationSound();
      showToast?.(`${title}: ${message}`, 'info');
      sendDesktopNotification(title, { body: message });
      if (chat) {
        setChats((prev) => {
          const cid = (chat._id || chat.id)?.toString();
          const exists = prev.some((c) => (c._id || c.id)?.toString() === cid);
          return exists ? prev.map((c) => ((c._id || c.id)?.toString() === cid ? chat : c)) : [chat, ...prev];
        });
      }
    };

    // Adds a user's name to the typing indicator for the active chat
    const handleTyping = ({ room, user: typingUser }) => {
      if (room === activeChatRef.current?._id?.toString()) {
        if (typingUser?.name && typingUser?.id !== currentUserId) {
          setTypingUsers((prev) => new Set([...prev, typingUser.name]));
        }
      }
    };

    // Removes a user's name from the typing indicator
    const handleStopTyping = ({ room, user: typingUser }) => {
      if (room === activeChatRef.current?._id?.toString()) {
        if (typingUser?.name) {
          setTypingUsers((prev) => {
            const next = new Set(prev);
            next.delete(typingUser.name);
            return next;
          });
        }
      }
    };

    // Updates emoji reactions on a message in real time
    const handleReactionUpdated = (updatedMessage) => {
      setMessages((prev) =>
        prev.map((m) => ((m._id || m.id) === (updatedMessage._id || updatedMessage.id) ? updatedMessage : m))
      );
    };

    // Refreshes contacts and blocked list when block status changes
    const handleBlockStatusChanged = () => {
      loadContactsData();
    };

    // Syncs a user's updated name or avatar across chats, contacts, and messages
    const handleUserUpdated = (updatedUser) => {
      const uid = (updatedUser?._id || updatedUser?.id || updatedUser?.uid || '').toString();
      if (!uid) return;
      // Updates a user object if its ID matches the updated user
      const patchUser = (u) => {
        if (!u || typeof u !== 'object') return u;
        const id = (u._id || u.id || u.uid || '').toString();
        return id === uid ? { ...u, name: updatedUser.name, avatar: updatedUser.avatar || '' } : u;
      };
      setChats((prev) =>
        prev.map((c) => ({
          ...c,
          users: Array.isArray(c.users) ? c.users.map(patchUser) : c.users,
          groupAdmin: patchUser(c.groupAdmin)
        }))
      );
      setActiveChat((prev) =>
        prev
          ? {
            ...prev,
            users: Array.isArray(prev.users) ? prev.users.map(patchUser) : prev.users,
            groupAdmin: patchUser(prev.groupAdmin)
          }
          : prev
      );
      setContacts((prev) => prev.map(patchUser));
      setMessages((prev) =>
        prev.map((m) => ({
          ...m,
          sender: patchUser(m.sender)
        }))
      );
    };

    socket.on('connected', handleConnected);
    socket.on('online_users', handleOnlineUsers);
    socket.on('user_presence', handleUserPresence);
    socket.on('message_received', handleMessageReceived);
    socket.on('message_delivered', handleMessageDelivered);
    socket.on('messages_read', handleMessagesRead);
    socket.on('message_updated', handleMessageUpdated);
    socket.on('message_deleted', handleMessageDeleted);
    socket.on('group_activity', handleGroupActivity);
    socket.on('new_chat', handleNewChat);
    socket.on('chat_updated', handleChatUpdated);
    socket.on('typing', handleTyping);
    socket.on('stop_typing', handleStopTyping);
    socket.on('reaction_updated', handleReactionUpdated);
    socket.on('block_status_changed', handleBlockStatusChanged);
    socket.on('user_updated', handleUserUpdated);

    const appendAdminSolution = (prev, queryRecord) => {
      if (!queryRecord || !queryRecord.adminSolution) return prev;
      const adminMsgId = `ai-admin-${queryRecord._id}`;
      const existingIdx = prev.findIndex((m) => m._id === adminMsgId || m.id === adminMsgId);

      const next = [...prev];
      const qTrimmed = (queryRecord.query || '').trim();
      let targetQueryMsg = [...next]
        .reverse()
        .find(
          (m) =>
            (m.sender?._id || m.sender?.id)?.toString() === currentUserId?.toString() &&
            (m.content || '').trim() === qTrimmed
        );

      // If the original query isn't in current sessionStorage, reconstruct it so the reply links to it
      if (!targetQueryMsg) {
        const qId = `ai-q-${queryRecord._id}`;
        const bId = `ai-b-${queryRecord._id}`;
        targetQueryMsg = {
          _id: qId,
          id: qId,
          sender: {
            _id: currentUserId,
            id: currentUserId,
            name: user?.name || 'You',
            email: user?.email || '',
            avatar: user?.avatar || '',
            role: user?.role || 'user'
          },
          content: queryRecord.query,
          readBy: [currentUserId],
          deliveredTo: [currentUserId],
          reactions: [],
          createdAt: queryRecord.createdAt
        };
        next.push(targetQueryMsg);
        if (queryRecord.botResponse) {
          next.push({
            _id: bId,
            id: bId,
            sender: { _id: 'mailchat-ai', id: 'mailchat-ai', name: 'MailChat AI' },
            content: queryRecord.botResponse,
            readBy: [],
            deliveredTo: [],
            reactions: [],
            createdAt: queryRecord.createdAt
          });
        }
      }

      const adminMsg = {
        _id: adminMsgId,
        id: adminMsgId,
        isAdminSolution: true,
        sender: {
          _id: 'mailchat-ai',
          id: 'mailchat-ai',
          name: queryRecord.solvedByName
            ? `Admin (${queryRecord.solvedByName})`
            : 'Administrator'
        },
        replyTo: {
          _id: targetQueryMsg._id,
          id: targetQueryMsg.id || targetQueryMsg._id,
          content: queryRecord.query,
          sender: { name: user?.name || 'You' }
        },
        content: queryRecord.adminSolution,
        readBy: [],
        deliveredTo: [],
        reactions: [],
        createdAt: queryRecord.solvedAt || queryRecord.updatedAt || new Date().toISOString()
      };

      if (existingIdx !== -1) {
        next[existingIdx] = adminMsg;
      } else {
        next.push(adminMsg);
      }
      return next;
    };

    const handleChatbotQuerySolved = ({ queryRecord }) => {
      if (!queryRecord || !queryRecord.adminSolution) return;
      setAiMessages((prev) => appendAdminSolution(prev, queryRecord));
    };
    socket.on('chatbot_query_solved', handleChatbotQuerySolved);

    return () => {
      socket.off('connected', handleConnected);
      socket.off('online_users', handleOnlineUsers);
      socket.off('user_presence', handleUserPresence);
      socket.off('message_received', handleMessageReceived);
      socket.off('message_delivered', handleMessageDelivered);
      socket.off('messages_read', handleMessagesRead);
      socket.off('message_updated', handleMessageUpdated);
      socket.off('message_deleted', handleMessageDeleted);
      socket.off('group_activity', handleGroupActivity);
      socket.off('new_chat', handleNewChat);
      socket.off('chat_updated', handleChatUpdated);
      socket.off('typing', handleTyping);
      socket.off('stop_typing', handleStopTyping);
      socket.off('reaction_updated', handleReactionUpdated);
      socket.off('block_status_changed', handleBlockStatusChanged);
      socket.off('user_updated', handleUserUpdated);
      socket.off('chatbot_query_solved', handleChatbotQuerySolved);
    };
  }, [user, token, currentUserId, loadChats, loadContactsData, showToast]);

  // Load full MailChat AI chat history from the backend so it persists across refreshes
  useEffect(() => {
    if (!token || !currentUserId) return;
    let cancelled = false;
    getMyChatbotQueries(token)
      .then((res) => {
        if (cancelled || !Array.isArray(res?.queries)) return;
        const ordered = [...res.queries].sort(
          (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
        );
        if (ordered.length === 0) return;

        const welcomeMsg = {
          _id: 'ai-welcome',
          id: 'ai-welcome',
          sender: { _id: 'mailchat-ai', id: 'mailchat-ai', name: 'MailChat AI' },
          content:
            'Hi! I am MailChat AI. Pick a suggested question below or type your own!',
          readBy: [],
          deliveredTo: [],
          reactions: [],
          createdAt: ordered[0].createdAt || new Date().toISOString()
        };

        const rebuilt = [welcomeMsg];
        for (const q of ordered) {
          const qId = `ai-q-${q._id}`;
          const bId = `ai-b-${q._id}`;
          const userMsg = {
            _id: qId,
            id: qId,
            sender: {
              _id: currentUserId,
              id: currentUserId,
              name: user?.name || 'You',
              email: user?.email || '',
              avatar: user?.avatar || '',
              role: user?.role || 'user'
            },
            content: q.query,
            readBy: [currentUserId],
            deliveredTo: [currentUserId],
            reactions: [],
            createdAt: q.createdAt
          };
          rebuilt.push(userMsg);

          if (q.botResponse) {
            rebuilt.push({
              _id: bId,
              id: bId,
              sender: { _id: 'mailchat-ai', id: 'mailchat-ai', name: 'MailChat AI' },
              content: q.botResponse,
              readBy: [],
              deliveredTo: [],
              reactions: [],
              createdAt: q.createdAt
            });
          }

          if (q.adminSolution && q.adminSolution.trim()) {
            rebuilt.push({
              _id: `ai-admin-${q._id}`,
              id: `ai-admin-${q._id}`,
              isAdminSolution: true,
              sender: {
                _id: 'mailchat-ai',
                id: 'mailchat-ai',
                name: q.solvedByName ? `Admin (${q.solvedByName})` : 'Administrator'
              },
              replyTo: {
                _id: qId,
                id: qId,
                content: q.query,
                sender: { name: user?.name || 'You' }
              },
              content: q.adminSolution,
              readBy: [],
              deliveredTo: [],
              reactions: [],
              createdAt: q.solvedAt || q.updatedAt || q.createdAt
            });
          }
        }

        setAiMessages(rebuilt);
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, [token, currentUserId, user?.name, user?.email, user?.avatar, user?.role]);

  const activeChatId = (activeChat?._id || activeChat?.id)?.toString();
  const isCurrentAiChat = Boolean(activeChat?.isAiChat || activeChatId === MAILCHAT_AI_CHAT_ID);

  useEffect(() => {
    if (!isCurrentAiChat) {
      stopVoiceRecognition();
    }
  }, [isCurrentAiChat, stopVoiceRecognition]);

  useEffect(() => {
    if (!activeChatId || !token) {
      setMessages([]);
      return;
    }

    if (activeChatId === MAILCHAT_AI_CHAT_ID) {
      setMessages(aiMessages);
      setTypingUsers(new Set());
      setAttachments([]);
      setReplyingTo(null);
      setEditingMessage(null);
      setShowEmojiPicker(false);
      setLoadingMessages(false);
      setTimeout(() => scrollToBottom('auto'), 50);
      return;
    }

    const socket = getSocket();
    socket.emit('join_chat', activeChatId);
    socket.emit('mark_messages_read', { chatId: activeChatId });
    markMessagesRead(token, activeChatId).catch(() => { });

    setChats((prev) =>
      prev.map((c) =>
        (c._id || c.id)?.toString() === activeChatId ? { ...c, unreadCount: 0 } : c
      )
    );

    setTypingUsers(new Set());
    setAttachments([]);
    setReplyingTo(null);
    setEditingMessage(null);
    setShowEmojiPicker(false);

    let isMounted = true;
    // Fetches message history for the selected chat
    const loadMessages = async () => {
      setLoadingMessages(true);
      try {
        const data = await fetchMessages(token, activeChatId);
        if (isMounted && data.messages) {
          setMessages(data.messages);
          setTimeout(() => scrollToBottom('auto'), 50);
        }
      } catch (err) {
        console.error('Failed to load messages:', err);
      } finally {
        if (isMounted) setLoadingMessages(false);
      }
    };

    loadMessages();

    setChats((prev) =>
      prev.map((c) => ((c._id || c.id)?.toString() === activeChatId ? { ...c, unreadCount: 0 } : c))
    );

    return () => {
      isMounted = false;
      socket.emit('leave_chat', activeChatId);
    };
  }, [activeChatId, token]);

  useEffect(() => {
    if (isCurrentAiChat) {
      setMessages(aiMessages);
      setTimeout(() => scrollToBottom('auto'), 30);
    }
  }, [isCurrentAiChat, aiMessages]);

  // Reads selected attachment files (up to 10MB) into base64 data
  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const maxSingleSize = 10 * 1024 * 1024;
    const validFiles = files.filter((f) => {
      if (f.size > maxSingleSize) {
        showToast?.(`"${f.name}" exceeds 10MB limit`, 'error');
        return false;
      }
      return true;
    });

    validFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        setAttachments((prev) => [
          ...prev,
          {
            name: file.name,
            size: file.size,
            type: file.type || 'application/octet-stream',
            data: reader.result
          }
        ]);
      };
      reader.readAsDataURL(file);
    });

    if (e.target) e.target.value = '';
  };

  // Removes a staged attachment before sending
  const removeAttachment = (idxToRemove) => {
    setAttachments((prev) => prev.filter((_, idx) => idx !== idxToRemove));
  };

  // Inserts an emoji at the cursor position in the message input
  const handleInsertEmoji = (emoji) => {
    const input = messageInputRef.current;
    if (!input) {
      setMessageInput((prev) => prev + emoji);
      return;
    }
    const start = input.selectionStart ?? messageInput.length;
    const end = input.selectionEnd ?? messageInput.length;
    const nextText = messageInput.substring(0, start) + emoji + messageInput.substring(end);
    setMessageInput(nextText);

    setTimeout(() => {
      input.focus();
      input.setSelectionRange(start + emoji.length, start + emoji.length);
    }, 0);
  };

  // Updates message input and emits typing/stop-typing socket events
  const handleInputChange = (e) => {
    setMessageInput(e.target.value);

    if (!activeChat) return;
    const socket = getSocket();
    const chatId = activeChat._id || activeChat.id;

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit('typing', {
        room: chatId,
        user: { id: currentUserId, name: user?.name || 'Someone' }
      });
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('stop_typing', {
        room: chatId,
        user: { id: currentUserId, name: user?.name || 'Someone' }
      });
      isTypingRef.current = false;
    }, 2000);
  };

  const activeChatDetails = getChatDetails(activeChat);

  const isCurrentChatBlocked = Boolean(
    !activeChat?.isGroupChat &&
    activeChatDetails.partner &&
    blockedUsersList.some(
      (b) => (b._id || b.id || b).toString() === (activeChatDetails.partner._id || activeChatDetails.partner.id || activeChatDetails.partner).toString()
    )
  );

  // Exports the active chat conversation as a ZIP archive (.txt transcript + attachments folder)
  const handleExportChat = async () => {
    if (!activeChat?._id || !token || exportingChat || isCurrentAiChat) return;
    setChatHeaderMenuOpen(false);
    setExportingChat(true);
    try {
      const { blob, filename } = await exportChat(token, activeChat._id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      if (showToast) showToast(`Exported ${filename}`, 'success');
    } catch (err) {
      if (showToast) showToast(err.message || 'Failed to export chat', 'error');
    } finally {
      setExportingChat(false);
    }
  };

  const trimmedMsgSearch = messageSearchQuery.trim().toLowerCase();
  const searchMatchedMessageIds = trimmedMsgSearch
    ? messages
      .filter((m) => {
        if (m.isDeleted) return false;
        const textMatch = (m.content || '').toLowerCase().includes(trimmedMsgSearch);
        const attMatch = Array.isArray(m.attachments)
          ? m.attachments.some((a) => (a.name || '').toLowerCase().includes(trimmedMsgSearch))
          : false;
        return textMatch || attMatch;
      })
      .map((m) => (m._id || m.id)?.toString())
      .filter(Boolean)
    : [];

  const scrollToSearchMatch = useCallback((index, matchIds) => {
    if (!matchIds || matchIds.length === 0) {
      setActiveSearchMatchIndex(-1);
      setFocusedSearchMsgId(null);
      return;
    }
    const clamped = Math.max(0, Math.min(index, matchIds.length - 1));
    const targetId = matchIds[clamped];
    setActiveSearchMatchIndex(clamped);
    setFocusedSearchMsgId(targetId);
    requestAnimationFrame(() => {
      const el = document.getElementById(`msg-${targetId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }, []);

  useEffect(() => {
    setShowMessageSearch(false);
    setMessageSearchQuery('');
    setActiveSearchMatchIndex(-1);
    setFocusedSearchMsgId(null);
  }, [activeChatId]);

  useEffect(() => {
    if (!trimmedMsgSearch) {
      setActiveSearchMatchIndex(-1);
      setFocusedSearchMsgId(null);
      return;
    }
    if (searchMatchedMessageIds.length > 0) {
      scrollToSearchMatch(searchMatchedMessageIds.length - 1, searchMatchedMessageIds);
    } else {
      setActiveSearchMatchIndex(-1);
      setFocusedSearchMsgId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trimmedMsgSearch]);

  useEffect(() => {
    if (showMessageSearch) {
      setTimeout(() => messageSearchInputRef.current?.focus(), 40);
    }
  }, [showMessageSearch]);

  const renderHighlightedText = (text) => {
    if (!trimmedMsgSearch || !text) return text;
    const escaped = trimmedMsgSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = String(text).split(regex);
    return parts.map((part, i) =>
      part.toLowerCase() === trimmedMsgSearch ? (
        <mark
          key={i}
          className="bg-amber-300 dark:bg-amber-500/40 text-slate-900 dark:text-white rounded px-0.5"
        >
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  // Sends a question to MailChat AI, reusing admin-provided solutions when out of scope
  const sendAiQuery = async (rawText) => {
    const trimmed = rawText.trim();
    if (!trimmed || aiTyping) return;

    const now = new Date().toISOString();
    const userMsg = {
      _id: `ai-user-${Date.now()}`,
      id: `ai-user-${Date.now()}`,
      sender: {
        _id: currentUserId,
        id: currentUserId,
        name: user?.name || 'You',
        email: user?.email || '',
        avatar: user?.avatar || '',
        role: user?.role || 'user'
      },
      content: trimmed,
      readBy: [currentUserId],
      deliveredTo: [currentUserId],
      reactions: [],
      createdAt: now
    };

    setAiMessages((prev) => [...prev, userMsg]);
    setMessageInput('');
    setShowEmojiPicker(false);
    setAiTyping(true);

    let reply = getChatbotReply(trimmed);
    if (reply.status === 'out_of_scope' && token) {
      try {
        const lookup = await lookupChatbotSolution(token, trimmed);
        if (lookup?.found && lookup.solution) {
          reply = { status: 'matched', text: lookup.solution };
        }
      } catch {
        // Fallback to default out_of_scope response
      }
    }

    if (token) {
      logChatbotQuery(token, {
        query: trimmed,
        botResponse: reply.text,
        botStatus: reply.status
      }).catch(() => { });
    }
    aiTypingTimerRef.current = setTimeout(() => {
      const botMsg = {
        _id: `ai-bot-${Date.now()}`,
        id: `ai-bot-${Date.now()}`,
        sender: { _id: 'mailchat-ai', id: 'mailchat-ai', name: 'MailChat AI' },
        content: reply.text,
        readBy: [],
        deliveredTo: [],
        reactions: [],
        createdAt: new Date().toISOString()
      };
      setAiMessages((prev) => [...prev, botMsg]);
      setAiTyping(false);
    }, 260);
  };

  // Sends a chat message (or routes to AI / edit save) with optimistic UI update
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (isCurrentAiChat) {
      sendAiQuery(messageInput);
      return;
    }
    if (isCurrentChatBlocked) {
      showToast?.('Cannot send messages to a blocked user', 'error');
      return;
    }

    if (editingMessage) {
      handleSaveEdit();
      return;
    }

    const hasContent = messageInput.trim().length > 0;
    const hasAttachments = attachments.length > 0;

    if ((!hasContent && !hasAttachments) || !activeChat || sendingMessage) return;

    const content = messageInput.trim();
    const outgoingAttachments = [...attachments];
    const replyTargetId = replyingTo ? (replyingTo._id || replyingTo.id) : null;
    const chatId = activeChat._id || activeChat.id;

    setMessageInput('');
    setAttachments([]);
    setReplyingTo(null);
    setShowEmojiPicker(false);

    const socket = getSocket();
    if (isTypingRef.current) {
      socket.emit('stop_typing', {
        room: chatId,
        user: { id: currentUserId, name: user?.name || 'Someone' }
      });
      isTypingRef.current = false;
    }

    const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const optimisticMsg = {
      _id: tempId,
      id: tempId,
      sender: {
        _id: currentUserId,
        id: currentUserId,
        name: user?.name || 'You',
        email: user?.email || '',
        avatar: user?.avatar || '',
        role: user?.role || 'user'
      },
      content,
      attachments: outgoingAttachments,
      chat: chatId,
      replyTo: replyingTo || null,
      readBy: [currentUserId],
      deliveredTo: [],
      reactions: [],
      createdAt: new Date().toISOString(),
      isOptimistic: true
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    setTimeout(() => scrollToBottom(), 20);

    try {
      const data = await sendMessage(token, {
        chatId,
        content,
        attachments: outgoingAttachments,
        replyTo: replyTargetId
      });

      if (data.message) {
        const newMsgId = (data.message._id || data.message.id)?.toString();
        setMessages((prev) => {
          const withoutTemp = prev.filter((m) => (m._id || m.id) !== tempId);
          if (withoutTemp.some((m) => (m._id || m.id)?.toString() === newMsgId)) {
            return withoutTemp;
          }
          return [...withoutTemp, data.message];
        });
        setTimeout(() => scrollToBottom(), 20);

        setChats((prevChats) => {
          const chatIndex = prevChats.findIndex((c) => (c._id || c.id) === chatId);
          if (chatIndex > -1) {
            const updated = {
              ...prevChats[chatIndex],
              latestMessage: data.message,
              updatedAt: new Date().toISOString()
            };
            const rest = prevChats.filter((_, idx) => idx !== chatIndex);
            return [updated, ...rest];
          }
          return prevChats;
        });
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => (m._id || m.id) !== tempId));
      console.error('Failed to send message:', err);
      showToast?.(err.message || 'Failed to send message', 'error');
    }
  };

  // Puts a message into edit mode in the input box
  const handleStartEdit = (message) => {
    setEditingMessage(message);
    setMessageInput(message.content || '');
    setReplyingTo(null);
    setActiveMessageActionId(null);
    setTimeout(() => messageInputRef.current?.focus(), 50);
  };

  // Cancels editing a message and clears the input
  const handleCancelEdit = () => {
    setEditingMessage(null);
    setMessageInput('');
  };

  // Saves the edited message text to the server and broadcasts the update
  const handleSaveEdit = async () => {
    if (!editingMessage) return;
    if (!messageInput.trim()) {
      showToast?.('Message content cannot be empty', 'error');
      return;
    }

    try {
      const data = await editMessage(token, editingMessage._id || editingMessage.id, messageInput.trim());
      if (data.message) {
        setMessages((prev) =>
          prev.map((m) => ((m._id || m.id) === (editingMessage._id || editingMessage.id) ? data.message : m))
        );
        const socket = getSocket();
        socket.emit('message_updated', data.message);
        showToast?.('Message updated', 'success');
      }
      setEditingMessage(null);
      setMessageInput('');
    } catch (err) {
      showToast?.(err.message || 'Failed to edit message', 'error');
    }
  };

  // Deletes a message after confirmation and broadcasts the deletion
  const handleDeleteMessage = async (messageId) => {
    if (!window.confirm('Are you sure you want to delete this message?')) return;
    try {
      await deleteMessage(token, messageId);
      setMessages((prev) =>
        prev.map((m) =>
          (m._id || m.id) === messageId
            ? { ...m, isDeleted: true, content: 'This message was deleted', attachments: [] }
            : m
        )
      );
      const socket = getSocket();
      socket.emit('message_deleted', { messageId, chatId: activeChat?._id || activeChat?.id });
      showToast?.('Message deleted', 'success');
      setActiveMessageActionId(null);
    } catch (err) {
      showToast?.(err.message || 'Failed to delete message', 'error');
    }
  };

  // Sets a message as the target for a threaded reply
  const handleStartReply = (message) => {
    setReplyingTo(message);
    setEditingMessage(null);
    setActiveMessageActionId(null);
    setTimeout(() => messageInputRef.current?.focus(), 50);
  };

  // Opens the forward modal for a selected message
  const handleStartForward = (message) => {
    setForwardingMessage(message);
    setForwardTargetIds([]);
    setForwardSearch('');
    setShowForwardModal(true);
    setActiveMessageActionId(null);
  };

  // Forwards the selected message to all chosen target chats
  const handleExecuteForward = async () => {
    if (!forwardingMessage || forwardTargetIds.length === 0) return;
    setForwardLoading(true);
    try {
      await forwardMessage(token, forwardingMessage._id || forwardingMessage.id, forwardTargetIds);
      showToast?.('Message forwarded successfully', 'success');
      setShowForwardModal(false);
      setForwardingMessage(null);
      setForwardTargetIds([]);
      loadChats(true);
    } catch (err) {
      showToast?.(err.message || 'Failed to forward message', 'error');
    } finally {
      setForwardLoading(false);
    }
  };

  // Toggles an emoji reaction on a message and broadcasts it
  const handleReaction = async (messageId, emoji) => {
    try {
      const data = await toggleMessageReaction(token, messageId, emoji);
      if (data.message) {
        setMessages((prev) =>
          prev.map((m) => ((m._id || m.id) === messageId ? data.message : m))
        );
        const socket = getSocket();
        socket.emit('message_reaction', {
          chatId: activeChat?._id || activeChat?.id,
          message: data.message
        });
      }
    } catch (err) {
      console.error('Failed to toggle reaction:', err);
    }
  };

  // Adds a user to the saved contacts list
  const handleAddContact = async (targetUserId) => {
    try {
      const res = await addContact(token, targetUserId);
      setSavedContacts(res.contacts || []);
      showToast?.(res.message || 'Contact added', 'success');
    } catch (err) {
      showToast?.(err.message || 'Failed to add contact', 'error');
    }
  };

  // Removes a user from the saved contacts list
  const handleRemoveContact = async (targetUserId) => {
    try {
      const res = await removeContact(token, targetUserId);
      setSavedContacts(res.contacts || []);
      showToast?.('Contact removed', 'success');
    } catch (err) {
      showToast?.(err.message || 'Failed to remove contact', 'error');
    }
  };

  // Blocks a user after confirmation
  const handleBlockUser = async (targetUserId) => {
    if (!window.confirm('Block this user? You will not receive messages from them.')) return;
    try {
      const res = await blockUser(token, targetUserId);
      showToast?.(res.message || 'User blocked', 'success');
      loadContactsData();
      setChatHeaderMenuOpen(false);
    } catch (err) {
      showToast?.(err.message || 'Failed to block user', 'error');
    }
  };

  // Unblocks a previously blocked user
  const handleUnblockUser = async (targetUserId) => {
    try {
      const res = await unblockUser(token, targetUserId);
      showToast?.(res.message || 'User unblocked', 'success');
      loadContactsData();
      setChatHeaderMenuOpen(false);
    } catch (err) {
      showToast?.(err.message || 'Failed to unblock user', 'error');
    }
  };

  // Opens the report-user modal for the selected user
  const handleOpenReportModal = (targetUser) => {
    setReportingUser(targetUser);
    setReportReason('Spam');
    setReportDetails('');
    setChatHeaderMenuOpen(false);
  };

  // Submits a moderation report against the selected user
  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!reportingUser) return;
    setSubmittingReport(true);
    try {
      const targetId = reportingUser._id || reportingUser.id;
      await createReport(token, {
        reportedUserId: targetId,
        reason: reportReason,
        details: reportDetails
      });
      showToast?.('Account report submitted to admin', 'success');
      setReportingUser(null);
    } catch (err) {
      showToast?.(err.message || 'Failed to report account', 'error');
    } finally {
      setSubmittingReport(false);
    }
  };

  // Searches users by name or email for adding contacts
  const handleSearchUsers = async (q) => {
    setContactSearchQuery(q);
    if (!q.trim()) {
      setSearchResults([]);
      return;
    }
    setSearchingUsers(true);
    try {
      const res = await searchContacts(token, q.trim());
      setSearchResults(res.users || []);
    } catch (err) {
      console.error('Error searching contacts:', err);
    } finally {
      setSearchingUsers(false);
    }
  };

  // Opens the modal to start a new 1-on-1 chat
  const openNewDirectModal = () => {
    setContactSearch('');
    loadAllUsersForGroup('');
    setShowNewDirectModal(true);
  };

  // Opens the modal to create a new group chat
  const openNewGroupModal = () => {
    setContactSearch('');
    setSelectedMembers([]);
    setGroupName('');
    setGroupDescription('');
    loadAllUsersForGroup('');
    setShowNewGroupModal(true);
  };

  // Opens or creates a 1-on-1 chat with the selected user
  const handleStartDirectChat = async (targetUserId) => {
    try {
      const data = await accessOrCreateChat(token, targetUserId);
      if (data.chat) {
        const socket = getSocket();
        if (socket) {
          socket.emit('new_chat', data.chat);
          socket.emit('join_chat', data.chat._id || data.chat.id);
        }
        setChats((prev) => {
          const exists = prev.some((c) => (c._id || c.id) === (data.chat._id || data.chat.id));
          return exists ? prev : [data.chat, ...prev];
        });
        setActiveChat(data.chat);
        setMobileChatOpen(true);
        setShowNewDirectModal(false);
        showToast?.('Conversation opened', 'success');
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to open conversation', 'error');
    }
  };

  // Creates a new group chat with the selected members
  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!groupName.trim()) {
      showToast?.('Please enter a group name', 'error');
      return;
    }
    if (selectedMembers.length < 1) {
      showToast?.('Please select at least 1 member for the group', 'error');
      return;
    }

    setCreatingGroup(true);
    try {
      const data = await createGroupChat(token, {
        name: groupName.trim(),
        users: selectedMembers,
        description: groupDescription.trim()
      });

      if (data.chat) {
        const socket = getSocket();
        if (socket) {
          socket.emit('new_chat', data.chat);
          socket.emit('group_updated', data.chat);
          socket.emit('join_chat', data.chat._id || data.chat.id);
        }
        setChats((prev) => [data.chat, ...prev]);
        setActiveChat(data.chat);
        setMobileChatOpen(true);
        setShowNewGroupModal(false);
        showToast?.(`Group "${data.chat.chatName}" created!`, 'success');
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to create group', 'error');
    } finally {
      setCreatingGroup(false);
    }
  };

  // Renames the currently active group chat
  const handleRenameGroup = async () => {
    if (!newGroupName.trim() || !activeChat) return;
    if (!isGroupAdmin && user?.role !== 'admin') {
      showToast?.('Only group admin can rename the group', 'error');
      return;
    }
    try {
      const data = await renameGroupChat(token, {
        chatId: activeChat._id || activeChat.id,
        chatName: newGroupName.trim()
      });
      if (data.chat) {
        setActiveChat(data.chat);
        setChats((prev) =>
          prev.map((c) => ((c._id || c.id) === (data.chat._id || data.chat.id) ? data.chat : c))
        );
        const socket = getSocket();
        socket.emit('group_updated', data.chat);
        setIsEditingName(false);
        showToast?.('Group name updated', 'success');
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to rename group', 'error');
    }
  };

  // Adds a selected user to the active group chat
  const handleAddMemberToGroup = async () => {
    if (!addingMemberUserId || !activeChat) return;
    try {
      const data = await addMemberToGroup(token, {
        chatId: activeChat._id || activeChat.id,
        userId: addingMemberUserId
      });
      if (data.chat) {
        setActiveChat(data.chat);
        setChats((prev) =>
          prev.map((c) => ((c._id || c.id) === (data.chat._id || data.chat.id) ? data.chat : c))
        );
        const socket = getSocket();
        socket.emit('group_updated', data.chat);
        setAddingMemberUserId('');
        showToast?.('Member added to group', 'success');
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to add member', 'error');
    }
  };

  // Removes a member from the active group chat
  const handleRemoveMember = async (userIdToRemove) => {
    if (!activeChat) return;
    try {
      const data = await removeMemberFromGroup(token, {
        chatId: activeChat._id || activeChat.id,
        userId: userIdToRemove
      });
      if (data.chat) {
        setActiveChat(data.chat);
        setChats((prev) =>
          prev.map((c) => ((c._id || c.id) === (data.chat._id || data.chat.id) ? data.chat : c))
        );
        const socket = getSocket();
        socket.emit('group_updated', data.chat);
        showToast?.('Member removed', 'success');
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to remove member', 'error');
    }
  };

  // Removes the current user from the active group chat
  const handleLeaveGroup = async () => {
    if (!activeChat) return;
    if (!window.confirm('Are you sure you want to leave this group?')) return;
    try {
      await removeMemberFromGroup(token, {
        chatId: activeChat._id || activeChat.id,
        userId: currentUserId
      });
      setChats((prev) => prev.filter((c) => (c._id || c.id) !== (activeChat._id || activeChat.id)));
      setActiveChat(null);
      setShowGroupInfoModal(false);
      showToast?.('You left the group', 'info');
    } catch (err) {
      showToast?.(err.message || 'Failed to leave group', 'error');
    }
  };

  const isGroupAdmin =
    activeChat?.isGroupChat &&
    (activeChat.groupAdmin?._id || activeChat.groupAdmin)?.toString() === currentUserId?.toString();

  const latestAiMessage = aiMessages[aiMessages.length - 1] || null;
  const mailchatAiChat = {
    _id: MAILCHAT_AI_CHAT_ID,
    id: MAILCHAT_AI_CHAT_ID,
    isAiChat: true,
    isGroupChat: false,
    chatName: 'MailChat AI',
    unreadCount: 0,
    updatedAt: latestAiMessage?.createdAt || new Date().toISOString(),
    latestMessage: latestAiMessage
  };

  const filteredChats = [
    ...('mailchat ai'.includes(searchQuery.toLowerCase()) ? [mailchatAiChat] : []),
    ...chats.filter((c) => {
      const details = getChatDetails(c);
      const matchesSearch = details.name.toLowerCase().includes(searchQuery.toLowerCase());
      if (chatTab === 'direct') return matchesSearch && !c.isGroupChat;
      if (chatTab === 'groups') return matchesSearch && c.isGroupChat;
      return matchesSearch;
    })
  ];

  const displayedEmojis = EMOJI_CATEGORIES.find((c) => c.name === selectedEmojiCat)
    ?.emojis.filter((e) => (emojiSearch ? e.includes(emojiSearch) : true)) || [];

  const nonMemberContacts = contacts.filter((c) => {
    const cid = (c._id || c.id).toString();
    return !activeChat?.users?.some((u) => (u._id || u.id || u).toString() === cid);
  });

  const partnerUser = activeChatDetails.partner;
  const isPartnerSaved = Boolean(
    partnerUser &&
    savedContacts.some((c) => (c._id || c.id || c).toString() === (partnerUser._id || partnerUser.id || partnerUser).toString())
  );

  return (
    <div className="flex h-full w-full bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs relative">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        className="hidden"
        multiple
      />
      <input
        type="file"
        ref={imageInputRef}
        onChange={handleFileSelect}
        accept="image/*,video/*"
        className="hidden"
        multiple
      />

      <div
        className={`w-full md:w-80 lg:w-96 flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 ${mobileChatOpen ? 'hidden md:flex' : 'flex'
          }`}
      >
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setSidebarTab('chats')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${sidebarTab === 'chats'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/60'
                }`}
            >
              Chats
            </button>
            <button
              type="button"
              onClick={() => {
                setSidebarTab('contacts');
                loadContactsData();
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${sidebarTab === 'contacts'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/60'
                }`}
            >
              Contacts
            </button>
            <button
              type="button"
              onClick={() => {
                setSidebarTab('blocked');
                loadContactsData();
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${sidebarTab === 'blocked'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/60'
                }`}
            >
              Blocked
            </button>
          </div>

          <div className="flex items-center gap-1">
            {sidebarTab === 'chats' && (
              <>
                <button
                  type="button"
                  onClick={openNewDirectModal}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-600 cursor-pointer transition-colors"
                  title="New Direct Chat"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={openNewGroupModal}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-purple-50 hover:text-purple-600 cursor-pointer transition-colors"
                  title="Create Group Chat"
                >
                  <Users className="w-4 h-4" />
                </button>
              </>
            )}
            {sidebarTab === 'contacts' && (
              <button
                type="button"
                onClick={() => {
                  setContactSearchQuery('');
                  setSearchResults([]);
                  setShowAddContactModal(true);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold flex items-center gap-1 hover:bg-blue-700 transition-colors cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            )}
          </div>
        </div>

        {sidebarTab === 'chats' && (
          <>
            <div className="p-3 border-b border-slate-200 dark:border-slate-800">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search chats or members..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="flex items-center gap-1.5 mt-2">
                {['all', 'direct', 'groups'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setChatTab(tab)}
                    className={`flex-1 py-1 text-xs font-semibold rounded-lg capitalize transition-colors cursor-pointer ${chatTab === tab
                      ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 font-bold'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 p-1.5">
              {loadingChats ? (
                <div className="py-12 flex flex-col items-center justify-center text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-600 mb-2" />
                  <span className="text-xs font-medium">Loading conversations...</span>
                </div>
              ) : filteredChats.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-center p-4 text-slate-400">
                  <MessageSquare className="w-8 h-8 mb-2 opacity-40" />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">No chats found</span>
                  <p className="text-[11px] text-slate-400 mt-0.5">Start a direct chat or create a team group</p>
                </div>
              ) : (
                filteredChats.map((chat) => {
                  const details = getChatDetails(chat);
                  const isActive = (activeChat?._id || activeChat?.id) === (chat._id || chat.id);
                  const lastMsg = chat.latestMessage;
                  const lastTime = formatChatListTimestamp(lastMsg?.createdAt || chat.updatedAt);

                  const lastSenderId = (lastMsg?.sender?._id || lastMsg?.sender?.id || lastMsg?.sender)?.toString();
                  const isLastMsgMine = Boolean(
                    lastMsg && !lastMsg.isDeleted && lastSenderId && lastSenderId === currentUserId?.toString()
                  );
                  let lastDeliveryStatus = null;
                  if (isLastMsgMine) {
                    lastDeliveryStatus = 'sent';
                    if (chat.isAiChat) {
                      lastDeliveryStatus = 'read';
                    } else if (chat.isGroupChat) {
                      if (lastMsg.readBy?.length > 1) lastDeliveryStatus = 'read';
                      else if (lastMsg.deliveredTo?.length > 1) lastDeliveryStatus = 'delivered';
                    } else {
                      const pid = details.partner
                        ? (details.partner._id || details.partner.id || details.partner).toString()
                        : null;
                      if (pid && lastMsg.readBy?.some((u) => (u._id || u.id || u).toString() === pid)) {
                        lastDeliveryStatus = 'read';
                      } else if (pid && lastMsg.deliveredTo?.some((u) => (u._id || u.id || u).toString() === pid)) {
                        lastDeliveryStatus = 'delivered';
                      }
                    }
                  }

                  return (
                    <button
                      key={chat._id || chat.id}
                      type="button"
                      onClick={() => {
                        setActiveChat(chat);
                        setMobileChatOpen(true);
                      }}
                      className={`w-full p-2.5 rounded-xl text-left flex items-start gap-3 transition-colors cursor-pointer ${isActive
                        ? 'bg-blue-50/90 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100'
                        : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200'
                        }`}
                    >
                      <div className="relative shrink-0 mt-0.5">
                        {chat.isAiChat ? (
                          <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-xs">
                            <Bot className="w-5 h-5" />
                          </div>
                        ) : chat.isGroupChat ? (
                          <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs bg-purple-100 dark:bg-purple-950 text-purple-600 dark:text-purple-400">
                            <Users className="w-5 h-5" />
                          </div>
                        ) : (
                          <UserAvatar
                            src={details.avatar}
                            name={details.name}
                            fallback={details.avatarInitials}
                            className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 text-xs"
                          />
                        )}
                        {!chat.isGroupChat && (
                          <span
                            className={`w-2.5 h-2.5 rounded-full absolute -bottom-0.5 -right-0.5 border-2 border-white dark:border-slate-900 ${details.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                              }`}
                          />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                            <span className="truncate">{details.name}</span>
                            {chat.isAiChat && (
                              <span className="px-1.5 py-0.2 rounded-md bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 text-[9px] font-extrabold uppercase tracking-wider shrink-0">
                                AI
                              </span>
                            )}
                          </span>
                          <span className="text-[10px] text-slate-400 shrink-0 font-medium">{lastTime}</span>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1 min-w-0">
                            {lastDeliveryStatus === 'read' && (
                              <CheckCheck
                                className="w-3.5 h-3.5 shrink-0 text-sky-400"
                                strokeWidth={2.5}
                                title="Read"
                              />
                            )}
                            {lastDeliveryStatus === 'delivered' && (
                              <CheckCheck
                                className="w-3.5 h-3.5 shrink-0 text-slate-400"
                                strokeWidth={2.5}
                                title="Delivered"
                              />
                            )}
                            {lastDeliveryStatus === 'sent' && (
                              <Check
                                className="w-3.5 h-3.5 shrink-0 text-slate-400"
                                strokeWidth={2.5}
                                title="Sent"
                              />
                            )}
                            <span className="truncate">
                              {lastMsg?.isDeleted
                                ? 'Message was deleted'
                                : lastMsg?.content
                                  ? lastMsg.content
                                  : lastMsg?.attachments?.length
                                    ? `📎 Media (${lastMsg.attachments.length})`
                                    : 'No messages yet'}
                            </span>
                          </p>
                          {chat.unreadCount > 0 && (
                            <span className="px-1.5 py-0.2 bg-blue-600 text-white font-extrabold text-[10px] rounded-full shrink-0">
                              {chat.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}

        {sidebarTab === 'contacts' && (
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {savedContacts.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center text-center p-4 text-slate-400">
                <UserPlus className="w-8 h-8 mb-2 opacity-40" />
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">No saved contacts</span>
                <p className="text-[11px] text-slate-400 mt-1 max-w-[200px]">
                  Click the "Add" button above to find users and add them to your contacts
                </p>
              </div>
            ) : (
              savedContacts.map((contact) => {
                const cid = (contact._id || contact.id).toString();
                const isOnline = onlineUsers.includes(cid);
                return (
                  <div
                    key={cid}
                    className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative shrink-0">
                        <UserAvatar
                          src={contact.avatar}
                          name={contact.name}
                          fallback="CT"
                          className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 text-xs"
                        />
                        <span
                          className={`w-2 h-2 rounded-full absolute -bottom-0.5 -right-0.5 border-2 border-white dark:border-slate-900 ${isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {contact.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {contact.email}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartDirectChat(cid)}
                        className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 hover:bg-blue-100 text-xs font-semibold cursor-pointer"
                        title="Open Chat"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveContact(cid)}
                        className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 text-xs cursor-pointer"
                        title="Remove Contact"
                      >
                        <UserMinus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {sidebarTab === 'blocked' && (
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {blockedUsersList.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center text-center p-4 text-slate-400">
                <ShieldAlert className="w-8 h-8 mb-2 opacity-40 text-emerald-500" />
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">No blocked users</span>
                <p className="text-[11px] text-slate-400 mt-1">Users you block will appear here</p>
              </div>
            ) : (
              blockedUsersList.map((blocked) => {
                const bid = (blocked._id || blocked.id).toString();
                return (
                  <div
                    key={bid}
                    className="p-2.5 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {blocked.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {blocked.email}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUnblockUser(bid)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer shadow-xs"
                    >
                      Unblock
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      <div
        className={`flex-1 flex-col h-full bg-white dark:bg-slate-900 overflow-hidden relative ${mobileChatOpen ? 'flex' : 'hidden md:flex'
          }`}
      >
        {!activeChat ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-50/40 dark:bg-slate-950/20">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3 shadow-xs">
              <MessageSquare className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Chats</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1.5 leading-relaxed">
              Select a conversation from the left to start messaging, manage contacts, and collaborate seamlessly.
            </p>
            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={openNewDirectModal}
                className="px-4 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Start Direct Chat</span>
              </button>
              <button
                type="button"
                onClick={openNewGroupModal}
                className="px-4 py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Users className="w-4 h-4" />
                <span>Create Group</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="p-3.5 sm:p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-slate-950/30 relative">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileChatOpen(false)}
                  className="md:hidden p-1.5 -ml-1 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>

                <div className="relative shrink-0">
                  {isCurrentAiChat ? (
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center font-bold text-xs sm:text-sm bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-xs">
                      <Bot className="w-5 h-5" />
                    </div>
                  ) : activeChat.isGroupChat ? (
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center font-bold text-xs sm:text-sm bg-purple-100 dark:bg-purple-950 text-purple-600 dark:text-purple-400">
                      <Users className="w-5 h-5" />
                    </div>
                  ) : (
                    <UserAvatar
                      src={activeChatDetails.avatar}
                      name={activeChatDetails.name}
                      fallback={activeChatDetails.avatarInitials}
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 text-xs sm:text-sm"
                    />
                  )}
                  {!activeChat.isGroupChat && (
                    <span
                      className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full absolute -bottom-0.5 -right-0.5 border-2 border-white dark:border-slate-900 ${activeChatDetails.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                        }`}
                    />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                    <span className="truncate">{activeChatDetails.name}</span>
                  </div>
                  <div className={`text-xs truncate font-medium ${!activeChat.isGroupChat && activeChatDetails.isOnline
                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                    }`}>
                    {activeChat.isGroupChat
                      ? `${activeChat.users?.length || 0} participants`
                      : activeChatDetails.subtitle}
                  </div>
                </div>
              </div>

              {isCurrentAiChat ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMessageSearch((prev) => {
                        if (prev) {
                          setMessageSearchQuery('');
                          setFocusedSearchMsgId(null);
                        }
                        return !prev;
                      });
                    }}
                    className={`p-2 rounded-xl transition-colors cursor-pointer ${showMessageSearch
                        ? 'bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    title="Search messages"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMessageSearch((prev) => {
                        if (prev) {
                          setMessageSearchQuery('');
                          setFocusedSearchMsgId(null);
                        }
                        return !prev;
                      });
                    }}
                    className={`p-2 rounded-xl transition-colors cursor-pointer ${showMessageSearch
                        ? 'bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    title="Search messages in chat"
                  >
                    <Search className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={startingMeet || isCurrentChatBlocked}
                    onClick={async () => {
                      if (!activeChat?._id || !token || startingMeet) return;
                      setStartingMeet(true);
                      try {
                        const title = activeChat.isGroupChat
                          ? `${activeChat.chatName || 'Group'} Meet`
                          : `${user?.name || 'MailChat'} & ${activeChatDetails.name} Meet`;
                        const created = await createMeeting(token, { title });
                        const code = created.meeting?.meetingCode;
                        if (code) {
                          const meetingUrl = `${window.location.origin}/meet/${code}`;
                          const shared = await shareMeetingToChats(token, code, {
                            chatIds: [activeChat._id],
                            meetingUrl
                          });
                          if (shared.messages?.[0]) {
                            setMessages((prev) => [...prev, shared.messages[0]]);
                            setChats((prev) =>
                              prev.map((c) =>
                                c._id === activeChat._id ? { ...c, latestMessage: shared.messages[0] } : c
                              )
                            );
                          }
                          if (showToast) showToast('Meet link shared! Joining meeting...', 'success');
                          navigate(`/meet/${code}`);
                        }
                      } catch (err) {
                        if (showToast) showToast(err.message || 'Failed to start Meet', 'error');
                      } finally {
                        setStartingMeet(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                    title="Start & share Google Meet in this chat"
                  >
                    {startingMeet ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Video className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden sm:inline">Meet</span>
                  </button>

                  {activeChat.isGroupChat && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewGroupName(activeChat.chatName || '');
                        setIsEditingName(false);
                        setAddingMemberUserId('');
                        loadAllUsersForGroup('');
                        setShowGroupInfoModal(true);
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <Info className="w-4 h-4 text-purple-600" />
                      <span className="hidden sm:inline">Group Info</span>
                    </button>
                  )}

                  <div className="relative chat-header-menu-container">
                    <button
                      type="button"
                      onClick={() => setChatHeaderMenuOpen(!chatHeaderMenuOpen)}
                      className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="More options"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>

                    {chatHeaderMenuOpen && (
                      <div className="absolute right-0 mt-1 w-52 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 p-1 animate-in fade-in zoom-in-95">
                        {activeChat.isGroupChat ? (
                          <button
                            type="button"
                            onClick={handleExportChat}
                            disabled={exportingChat}
                            className="w-full px-3 py-2 text-left text-xs font-semibold rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                          >
                            {exportingChat ? (
                              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                            ) : (
                              <Download className="w-4 h-4 text-blue-600" />
                            )}
                            <span>{exportingChat ? 'Exporting Chat...' : 'Export Chat'}</span>
                          </button>
                        ) : partnerUser ? (
                          <>
                            {isPartnerSaved ? (
                              <button
                                type="button"
                                onClick={() => {
                                  handleRemoveContact(partnerUser._id || partnerUser.id);
                                  setChatHeaderMenuOpen(false);
                                }}
                                className="w-full px-3 py-2 text-left text-xs font-semibold rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center gap-2 cursor-pointer"
                              >
                                <UserMinus className="w-4 h-4 text-slate-500" />
                                <span>Remove from Contacts</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  handleAddContact(partnerUser._id || partnerUser.id);
                                  setChatHeaderMenuOpen(false);
                                }}
                                className="w-full px-3 py-2 text-left text-xs font-semibold rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center gap-2 cursor-pointer"
                              >
                                <UserPlus className="w-4 h-4 text-blue-600" />
                                <span>Add to Contacts</span>
                              </button>
                            )}

                            {isCurrentChatBlocked ? (
                              <button
                                type="button"
                                onClick={() => handleUnblockUser(partnerUser._id || partnerUser.id)}
                                className="w-full px-3 py-2 text-left text-xs font-semibold rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600 flex items-center gap-2 cursor-pointer"
                              >
                                <UserCheck className="w-4 h-4" />
                                <span>Unblock User</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleBlockUser(partnerUser._id || partnerUser.id)}
                                className="w-full px-3 py-2 text-left text-xs font-semibold rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 flex items-center gap-2 cursor-pointer"
                              >
                                <UserX className="w-4 h-4" />
                                <span>Block User</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={handleExportChat}
                              disabled={exportingChat}
                              className="w-full px-3 py-2 text-left text-xs font-semibold rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                            >
                              {exportingChat ? (
                                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                              ) : (
                                <Download className="w-4 h-4 text-blue-600" />
                              )}
                              <span>{exportingChat ? 'Exporting Chat...' : 'Export Chat'}</span>
                            </button>

                            <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                            <button
                              type="button"
                              onClick={() => handleOpenReportModal(partnerUser)}
                              className="w-full px-3 py-2 text-left text-xs font-semibold rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-700 dark:text-amber-400 flex items-center gap-2 cursor-pointer"
                            >
                              <AlertTriangle className="w-4 h-4 text-amber-600" />
                              <span>Report Account</span>
                            </button>
                          </>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {showMessageSearch && (
              <div className="px-3 sm:px-5 py-2.5 bg-slate-50 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
                <div className="relative flex-1 flex items-center">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                  <input
                    ref={messageSearchInputRef}
                    type="text"
                    value={messageSearchQuery}
                    onChange={(e) => setMessageSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (e.shiftKey) {
                          if (activeSearchMatchIndex < searchMatchedMessageIds.length - 1) {
                            scrollToSearchMatch(activeSearchMatchIndex + 1, searchMatchedMessageIds);
                          }
                        } else if (activeSearchMatchIndex > 0) {
                          scrollToSearchMatch(activeSearchMatchIndex - 1, searchMatchedMessageIds);
                        }
                      } else if (e.key === 'Escape') {
                        setShowMessageSearch(false);
                        setMessageSearchQuery('');
                        setFocusedSearchMsgId(null);
                      }
                    }}
                    placeholder="Search messages in this chat..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>

                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap min-w-[60px] text-center">
                  {trimmedMsgSearch
                    ? searchMatchedMessageIds.length > 0
                      ? `${activeSearchMatchIndex + 1} of ${searchMatchedMessageIds.length}`
                      : '0 results'
                    : ''}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={searchMatchedMessageIds.length === 0 || activeSearchMatchIndex <= 0}
                    onClick={() => scrollToSearchMatch(activeSearchMatchIndex - 1, searchMatchedMessageIds)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    title="Earlier message (Up)"
                    aria-label="Earlier message"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={
                      searchMatchedMessageIds.length === 0 ||
                      activeSearchMatchIndex >= searchMatchedMessageIds.length - 1
                    }
                    onClick={() => scrollToSearchMatch(activeSearchMatchIndex + 1, searchMatchedMessageIds)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    title="Later message (Down)"
                    aria-label="Later message"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMessageSearch(false);
                      setMessageSearchQuery('');
                      setFocusedSearchMsgId(null);
                    }}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                    title="Close search"
                    aria-label="Close search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {isCurrentChatBlocked && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border-b border-rose-200 dark:border-rose-900/60 flex items-center justify-between text-xs text-rose-800 dark:text-rose-200 font-semibold px-4">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>You have blocked this contact. Unblock to send and receive messages.</span>
                </div>
                {partnerUser && (
                  <button
                    type="button"
                    onClick={() => handleUnblockUser(partnerUser._id || partnerUser.id)}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 text-rose-700 font-bold hover:bg-rose-100 cursor-pointer text-[11px]"
                  >
                    Unblock
                  </button>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {loadingMessages ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400">
                  <Loader2 className="w-7 h-7 animate-spin text-blue-600 mb-2" />
                  <span className="text-xs font-semibold">Loading messages...</span>
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-2 text-slate-400">
                    <MessageSquare className="w-6 h-6" />
                  </div>
                  <div className="text-sm font-bold text-slate-700 dark:text-slate-300">No Messages Yet</div>
                  <div className="text-xs text-slate-400 max-w-xs mt-1">
                    Say hello or share a file to start the conversation!
                  </div>
                </div>
              ) : (
                messages.map((m, idx) => {
                  const msgId = m._id || m.id;
                  const currentDateKey = getLocalDateKey(m.createdAt);
                  const prevDateKey = idx > 0 ? getLocalDateKey(messages[idx - 1]?.createdAt) : '';
                  const showDateSeparator = Boolean(currentDateKey && currentDateKey !== prevDateKey);
                  const dateLabel = showDateSeparator ? formatChatDateLabel(m.createdAt) : '';
                  const senderId = (m.sender?._id || m.sender?.id || m.sender)?.toString();
                  const isMe = senderId === currentUserId?.toString();
                  const senderName = isMe ? 'You' : m.sender?.name || 'Teammate';
                  const time = m.createdAt
                    ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : 'Just now';

                  const singleReaction = m.reactions && m.reactions.length > 0 ? m.reactions[0] : null;
                  const isMyReaction =
                    singleReaction &&
                    (singleReaction.user?._id || singleReaction.user)?.toString() === currentUserId?.toString();

                  let deliveryStatus = 'sent';
                  if (isMe) {
                    if (isCurrentAiChat) {
                      deliveryStatus = 'read';
                    } else if (activeChat.isGroupChat) {
                      if (m.readBy?.length > 1) deliveryStatus = 'read';
                      else if (m.deliveredTo?.length > 1) deliveryStatus = 'delivered';
                    } else {
                      const pid = partnerUser ? (partnerUser._id || partnerUser.id || partnerUser).toString() : null;
                      if (pid && m.readBy?.some((u) => (u._id || u.id || u).toString() === pid)) {
                        deliveryStatus = 'read';
                      } else if (pid && m.deliveredTo?.some((u) => (u._id || u.id || u).toString() === pid)) {
                        deliveryStatus = 'delivered';
                      }
                    }
                  }

                  return (
                    <Fragment key={msgId}>
                      {showDateSeparator && dateLabel && (
                        <div className="flex justify-center my-2">
                          <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-slate-200/80 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 shadow-xs">
                            {dateLabel}
                          </span>
                        </div>
                      )}
                      <div
                        id={`msg-${msgId}`}
                        className={`flex gap-2.5 relative group ${isMe ? 'flex-row-reverse' : 'flex-row'}`}
                      >
                        {!isMe && (
                          <UserAvatar
                            src={m.sender?.avatar}
                            name={senderName}
                            fallback="U"
                            className="w-8 h-8 rounded-xl text-white text-xs shadow-xs bg-slate-600 dark:bg-slate-700"
                          />
                        )}

                        <div className={`max-w-[85%] sm:max-w-md md:max-w-lg relative ${isMe ? 'items-end text-right' : 'items-start text-left'}`}>
                          {!m.isDeleted && !isCurrentAiChat && (
                            <div
                              className={`absolute -top-3.5 ${isMe ? 'right-0' : 'left-0'
                                } hidden group-hover:flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-md z-20 backdrop-blur-sm`}
                            >
                              {['👍', '❤️', '😂', '😮', '😢', '🔥'].map((emoji) => {
                                const isSelected = singleReaction?.emoji === emoji;
                                return (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => handleReaction(msgId, emoji)}
                                    className={`hover:scale-125 transition-transform p-0.5 rounded-full text-xs leading-none cursor-pointer ${isSelected ? 'bg-blue-100 dark:bg-blue-900/60 scale-110' : ''
                                      }`}
                                    title={isSelected ? `Remove ${emoji}` : `React ${emoji}`}
                                  >
                                    {emoji}
                                  </button>
                                );
                              })}

                              <div className="w-px h-3 bg-slate-200 dark:bg-slate-700 mx-0.5" />

                              <button
                                type="button"
                                onClick={() => handleStartReply(m)}
                                className="p-1 rounded-full text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                title="Reply"
                              >
                                <Reply className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleStartForward(m)}
                                className="p-1 rounded-full text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                title="Forward"
                              >
                                <Forward className="w-3.5 h-3.5" />
                              </button>

                              {(isMe || user?.role === 'admin') && (
                                <div className="relative message-action-menu-container">
                                  <button
                                    type="button"
                                    onClick={() => setActiveMessageActionId(activeMessageActionId === msgId ? null : msgId)}
                                    className="p-1 rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                    title="More options"
                                  >
                                    <MoreVertical className="w-3.5 h-3.5" />
                                  </button>

                                  {activeMessageActionId === msgId && (
                                    <div className="absolute right-0 mt-1 w-36 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 p-1">
                                      {isMe && !m.isDeleted && (
                                        <button
                                          type="button"
                                          onClick={() => handleStartEdit(m)}
                                          className="w-full px-2.5 py-1.5 text-left text-xs font-semibold rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center gap-2 cursor-pointer"
                                        >
                                          <Edit2 className="w-3.5 h-3.5" />
                                          <span>Edit</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteMessage(msgId)}
                                        className="w-full px-2.5 py-1.5 text-left text-xs font-semibold rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 flex items-center gap-2 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>Delete</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          <div className={`flex items-center gap-2 mb-1 text-xs ${isMe ? 'justify-end' : 'justify-start'}`}>
                            <span className="font-bold text-slate-900 dark:text-white">{senderName}</span>
                            {m.isAdminSolution && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                                Admin Solution
                              </span>
                            )}
                            <span className="text-slate-400 text-[11px]">{time}</span>
                            {m.isEdited && !m.isDeleted && (
                              <span className="text-[10px] text-slate-400 italic">(edited)</span>
                            )}
                          </div>

                          {m.isForwarded && (
                            <div className={`flex items-center gap-1 text-[11px] text-slate-400 italic mb-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
                              <Forward className="w-3 h-3" />
                              <span>Forwarded</span>
                            </div>
                          )}

                          {m.replyTo && (
                            <div
                              onClick={() => {
                                const targetEl = document.getElementById(`msg-${m.replyTo._id || m.replyTo.id}`);
                                if (targetEl) {
                                  targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                  targetEl.classList.add('bg-blue-50/80', 'dark:bg-blue-950/40', 'rounded-xl', 'p-1', 'transition-all');
                                  setTimeout(() => {
                                    targetEl.classList.remove('bg-blue-50/80', 'dark:bg-blue-950/40');
                                  }, 1500);
                                }
                              }}
                              className={`mb-1.5 p-2 rounded-xl text-xs border-l-4 cursor-pointer transition-colors max-w-sm ${isMe
                                ? 'bg-emerald-700/40 border-white/60 text-white text-left'
                                : 'bg-slate-200/80 dark:bg-slate-800/80 border-blue-500 text-slate-800 dark:text-slate-200 text-left'
                                }`}
                            >
                              <div className="font-bold text-[11px] flex items-center gap-1">
                                <CornerUpLeft className="w-3 h-3 opacity-70" />
                                <span>{m.replyTo.sender?.name || 'User'}</span>
                              </div>
                              <div className="truncate text-[11px] opacity-85 mt-0.5">
                                {m.replyTo.content || (m.replyTo.attachments?.length ? '📎 Attachment' : 'Message')}
                              </div>
                            </div>
                          )}

                          {m.attachments && m.attachments.length > 0 && !m.isDeleted && (
                            <div className={`space-y-2 mb-1.5 flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                              {m.attachments.map((att, aIdx) => {
                                const isImage = att.type?.startsWith('image/');
                                const isVideo = att.type?.startsWith('video/');
                                if (isImage) {
                                  return (
                                    <div
                                      key={aIdx}
                                      className="relative group/media rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-700/80 max-w-xs sm:max-w-sm bg-black/5 cursor-pointer shadow-xs"
                                      onClick={() => setPreviewMedia(att)}
                                    >
                                      <img
                                        src={att.data}
                                        alt={att.name}
                                        className="w-full max-h-72 object-cover hover:scale-[1.01] transition-transform duration-200"
                                      />
                                      <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/media:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setPreviewMedia(att);
                                          }}
                                          className="p-2 rounded-xl bg-black/60 hover:bg-black/80 text-white cursor-pointer"
                                        >
                                          <Maximize2 className="w-4 h-4" />
                                        </button>
                                        <a
                                          href={att.data}
                                          download={att.name}
                                          onClick={(e) => e.stopPropagation()}
                                          className="p-2 rounded-xl bg-black/60 hover:bg-black/80 text-white cursor-pointer"
                                        >
                                          <Download className="w-4 h-4" />
                                        </a>
                                      </div>
                                    </div>
                                  );
                                }

                                if (isVideo) {
                                  return (
                                    <div key={aIdx} className="rounded-2xl overflow-hidden max-w-xs sm:max-w-sm shadow-xs border border-slate-200 dark:border-slate-700">
                                      <video src={att.data} controls className="w-full max-h-64 rounded-2xl" />
                                    </div>
                                  );
                                }

                                if (att.type?.startsWith('audio/')) {
                                  return (
                                    <div key={aIdx} className="rounded-2xl p-2.5 max-w-xs sm:max-w-sm shadow-xs border border-slate-200 dark:border-slate-700 bg-black/5 dark:bg-white/5">
                                      <p className="text-xs truncate font-medium mb-1.5 opacity-90">{att.name}</p>
                                      <audio src={att.data} controls className="w-full h-9 rounded-xl" />
                                    </div>
                                  );
                                }

                                return (
                                  <div
                                    key={aIdx}
                                    className={`flex items-center justify-between gap-3 p-3 rounded-2xl border max-w-xs sm:max-w-sm shadow-xs ${isMe
                                      ? 'bg-emerald-600 dark:bg-emerald-700 text-white border-emerald-500'
                                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100'
                                      }`}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div
                                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isMe ? 'bg-white/20 text-white' : 'bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400'
                                          }`}
                                      >
                                        <FileText className="w-5 h-5" />
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-xs font-bold truncate">{att.name}</div>
                                        <div className={`text-[10px] ${isMe ? 'text-emerald-100' : 'text-slate-400'}`}>
                                          {formatFileSize(att.size)}
                                        </div>
                                      </div>
                                    </div>

                                    <a
                                      href={att.data}
                                      download={att.name}
                                      className={`p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer ${isMe ? 'hover:bg-white/20 text-white' : 'hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
                                        }`}
                                    >
                                      <Download className="w-4 h-4" />
                                    </a>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {isMe && !m.content && m.attachments?.length > 0 && !m.isDeleted && (
                            <div className="flex items-center justify-end gap-1 mb-1 text-[11px]">
                              {deliveryStatus === 'read' && (
                                <CheckCheck
                                  className="w-4 h-4 shrink-0"
                                  strokeWidth={2.5}
                                  style={{ color: '#00e5ff', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.3))' }}
                                  title="Read"
                                />
                              )}
                              {deliveryStatus === 'delivered' && (
                                <CheckCheck
                                  className="w-4 h-4 shrink-0"
                                  strokeWidth={2.5}
                                  style={{ color: '#ffffff', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.3))' }}
                                  title="Delivered"
                                />
                              )}
                              {deliveryStatus === 'sent' && (
                                <Check
                                  className="w-4 h-4 shrink-0"
                                  strokeWidth={2.5}
                                  style={{ color: 'rgba(255, 255, 255, 0.85)', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.3))' }}
                                  title="Sent"
                                />
                              )}
                            </div>
                          )}

                          {m.isDeleted ? (
                            <div className="px-4 py-2.5 rounded-2xl text-xs italic text-slate-400 bg-slate-100/70 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 flex items-center gap-2">
                              <Trash2 className="w-3.5 h-3.5 opacity-50" />
                              <span>This message was deleted</span>
                            </div>
                          ) : (
                            m.content && (
                              <div
                                className={`px-4 py-2.5 rounded-2xl text-sm sm:text-base leading-relaxed break-words whitespace-pre-wrap relative ${isMe
                                  ? 'bg-emerald-600 dark:bg-emerald-700 text-white rounded-tr-xs shadow-xs'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700/80 rounded-tl-xs'
                                  }`}
                              >
                                {(() => {
                                  const rawContent = (m.content || '').trim();
                                  const invite = m.meetingInvite?.meetingCode
                                    ? m.meetingInvite
                                    : (() => {
                                      const match = rawContent.match(/\/meet\/([a-z0-9]+-[a-z0-9]+-[a-z0-9]+)/i);
                                      if (!match) return null;
                                      return {
                                        meetingCode: match[1].toLowerCase(),
                                        title: 'MailChat Video Meet',
                                        hostName: m.sender?.name || 'Participant',
                                        meetingUrl: `${window.location.origin}/meet/${match[1].toLowerCase()}`
                                      };
                                    })();

                                  const isAutoInviteText = Boolean(
                                    invite &&
                                    (/^(?:📹\s*)?Join MailChat Meet:/i.test(rawContent) ||
                                      /^https?:\/\/\S+\/meet\/[a-z0-9-]+$/i.test(rawContent))
                                  );

                                  const joinUrl = invite ? `/meet/${invite.meetingCode}` : '';
                                  const fullUrl = invite ? `${window.location.origin}${joinUrl}` : '';

                                  return (
                                    <>
                                      {!isAutoInviteText && <div>{renderHighlightedText(m.content)}</div>}

                                      {invite && (
                                        <div
                                          className={`${!isAutoInviteText ? 'mt-2.5' : ''} p-3 rounded-xl border min-w-[230px] sm:min-w-[260px] ${isMe
                                            ? 'bg-emerald-700/60 border-emerald-400/40 text-white'
                                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white shadow-xs'
                                            }`}
                                        >
                                          <div className="flex items-center gap-2.5 mb-2.5">
                                            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                                              <Video className="w-4.5 h-4.5" />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                              <div className="text-xs sm:text-sm font-extrabold truncate leading-tight">
                                                {invite.title || 'MailChat Meet'}
                                              </div>
                                              <div
                                                className={`text-[11px] font-mono mt-0.5 ${isMe ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'
                                                  }`}
                                              >
                                                Code: {invite.meetingCode}
                                              </div>
                                            </div>
                                          </div>
                                          <div className="flex items-center gap-2">
                                            <button
                                              type="button"
                                              onClick={() => navigate(joinUrl)}
                                              className="flex-1 py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                                            >
                                              <ExternalLink className="w-3.5 h-3.5" />
                                              <span>Join Meet</span>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                navigator.clipboard?.writeText(fullUrl);
                                                if (showToast) showToast('Meet link copied!', 'success');
                                              }}
                                              className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${isMe
                                                ? 'border-emerald-400/40 hover:bg-emerald-600 text-white'
                                                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                                                }`}
                                              title="Copy Meet link"
                                            >
                                              <Copy className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        </div>
                                      )}
                                    </>
                                  );
                                })()}

                                {isMe && (
                                  <div className="flex items-center justify-end gap-1 mt-1 text-[11px]">
                                    {deliveryStatus === 'read' && (
                                      <CheckCheck
                                        className="w-4 h-4 shrink-0"
                                        strokeWidth={2.5}
                                        style={{ color: '#00e5ff', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.3))' }}
                                        title="Read"
                                      />
                                    )}
                                    {deliveryStatus === 'delivered' && (
                                      <CheckCheck
                                        className="w-4 h-4 shrink-0"
                                        strokeWidth={2.5}
                                        style={{ color: '#ffffff', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.3))' }}
                                        title="Delivered"
                                      />
                                    )}
                                    {deliveryStatus === 'sent' && (
                                      <Check
                                        className="w-4 h-4 shrink-0"
                                        strokeWidth={2.5}
                                        style={{ color: 'rgba(255, 255, 255, 0.85)', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.3))' }}
                                        title="Sent"
                                      />
                                    )}
                                  </div>
                                )}
                              </div>
                            )
                          )}

                          {singleReaction?.emoji && !m.isDeleted && (
                            <div className={`flex mt-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
                              <button
                                type="button"
                                onClick={() => handleReaction(msgId, singleReaction.emoji)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border shadow-xs transition-all cursor-pointer ${isMyReaction
                                  ? 'bg-blue-50 dark:bg-blue-950/70 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                                  }`}
                                title={isMyReaction ? 'Click to remove reaction' : `Reacted with ${singleReaction.emoji}`}
                              >
                                <span className="text-sm leading-none">{singleReaction.emoji}</span>
                                <span className="text-[11px] font-bold">1</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </Fragment>
                  );
                })
              )}

              {typingUsers.size > 0 && (
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 italic py-1 animate-pulse">
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce" />
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce [animation-delay:0.2s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce [animation-delay:0.4s]" />
                  </div>
                  <span>{Array.from(typingUsers).join(', ')} is typing...</span>
                </div>
              )}

              {isCurrentAiChat && aiTyping && (
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 italic py-1">
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce" />
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce [animation-delay:0.2s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce [animation-delay:0.4s]" />
                  </div>
                  <span>MailChat AI is thinking...</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {isCurrentAiChat && (
              <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/70 px-3 sm:px-4 py-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAiSuggestions((prev) => !prev)}
                  className="w-full flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 py-0.5 cursor-pointer"
                >
                  <span>Suggested Questions ({HARDCODED_QA.length})</span>
                  {showAiSuggestions ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5" />
                  )}
                </button>
                {showAiSuggestions && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-0.5">
                    {HARDCODED_QA.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={aiTyping}
                        onClick={() => sendAiQuery(item.question)}
                        className="text-left text-[11px] px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:border-blue-400 dark:hover:text-blue-400 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {item.question}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 shrink-0 relative">
              {showEmojiPicker && (
                <div
                  ref={emojiPickerRef}
                  className="absolute bottom-full mb-3 left-4 right-4 sm:left-4 sm:right-auto sm:w-84 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-40 overflow-hidden flex flex-col max-h-80 animate-in fade-in slide-in-from-bottom-2"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/80 p-1.5">
                    <div className="flex items-center gap-1 overflow-x-auto">
                      {EMOJI_CATEGORIES.map((cat) => (
                        <button
                          key={cat.name}
                          type="button"
                          onClick={() => {
                            setSelectedEmojiCat(cat.name);
                            setEmojiSearch('');
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${selectedEmojiCat === cat.name
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                            }`}
                        >
                          <span>{cat.icon}</span>
                          <span className="text-[11px] hidden sm:inline">{cat.name}</span>
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowEmojiPicker(false)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer ml-1"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={emojiSearch}
                        onChange={(e) => setEmojiSearch(e.target.value)}
                        placeholder="Search emoji..."
                        className="w-full pl-8 pr-2.5 py-1 text-xs rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-2 grid grid-cols-7 sm:grid-cols-8 gap-1">
                    {displayedEmojis.map((emoji, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleInsertEmoji(emoji)}
                        className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-lg hover:scale-115 transition-transform cursor-pointer"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {replyingTo && (
                <div className="mb-2 p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 flex items-center justify-between animate-in fade-in">
                  <div className="flex items-center gap-2 min-w-0">
                    <Reply className="w-4 h-4 text-blue-600 shrink-0" />
                    <div className="text-xs min-w-0">
                      <span className="font-bold text-blue-900 dark:text-blue-200">
                        Replying to {replyingTo.sender?.name || 'User'}:
                      </span>{' '}
                      <span className="text-slate-600 dark:text-slate-300 truncate">
                        {replyingTo.content || (replyingTo.attachments?.length ? 'Attachment' : '')}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {editingMessage && (
                <div className="mb-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900 flex items-center justify-between animate-in fade-in">
                  <div className="flex items-center gap-2 min-w-0">
                    <Edit2 className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="text-xs font-bold text-amber-900 dark:text-amber-200">Editing message</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="text-xs font-bold text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              )}

              <form
                onSubmit={handleSendMessage}
                className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xs overflow-hidden focus-within:border-blue-600 transition-colors"
              >
                {attachments.length > 0 && (
                  <div className="p-2.5 bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex items-center gap-2 overflow-x-auto">
                    {attachments.map((att, idx) => {
                      const isImg = att.type?.startsWith('image/');
                      return (
                        <div
                          key={idx}
                          className="relative group shrink-0 flex items-center gap-2 p-1.5 pr-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-xs shadow-xs"
                        >
                          {isImg ? (
                            <img src={att.data} alt={att.name} className="w-8 h-8 object-cover rounded-lg" />
                          ) : (
                            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 flex items-center justify-center shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                          )}
                          <div className="max-w-[100px] sm:max-w-[130px] min-w-0">
                            <div className="truncate font-semibold text-slate-800 dark:text-slate-200 text-xs">{att.name}</div>
                            <div className="text-[10px] text-slate-400">{formatFileSize(att.size)}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeAttachment(idx)}
                            className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-800 hover:bg-rose-500 hover:text-white text-slate-500 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="p-3">
                  <input
                    ref={messageInputRef}
                    type="text"
                    value={messageInput}
                    onChange={handleInputChange}
                    disabled={isCurrentChatBlocked}
                    placeholder={
                      isCurrentChatBlocked
                        ? 'Cannot message blocked contact...'
                        : editingMessage
                          ? 'Update message...'
                          : attachments.length > 0
                            ? 'Add a caption...'
                            : `Message ${activeChatDetails.name}...`
                    }
                    className="w-full text-sm sm:text-base bg-transparent border-none text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>

                <div className="px-3 py-2 bg-slate-50 dark:bg-slate-950/80 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    {isCurrentAiChat ? (
                      <button
                        type="button"
                        disabled={aiTyping}
                        onClick={handleToggleVoiceRecognition}
                        className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors disabled:opacity-40 ${isListening
                          ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 animate-pulse'
                          : 'hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                          }`}
                        title={isListening ? 'Stop voice recognition' : 'Voice recognition'}
                      >
                        {isListening ? (
                          <>
                            <MicOff className="w-4 h-4" />
                            <span>Listening...</span>
                          </>
                        ) : (
                          <>
                            <Mic className="w-4 h-4" />
                            <span className="hidden sm:inline">Voice</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={isCurrentChatBlocked}
                          onClick={() => fileInputRef.current?.click()}
                          className="p-1.5 rounded-lg hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer transition-colors disabled:opacity-40"
                          title="Attach file"
                        >
                          <Paperclip className="w-4.5 h-4.5" />
                        </button>

                        <button
                          type="button"
                          disabled={isCurrentChatBlocked}
                          onClick={() => imageInputRef.current?.click()}
                          className="p-1.5 rounded-lg hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer transition-colors disabled:opacity-40"
                          title="Upload Photo / Video"
                        >
                          <ImageIcon className="w-4.5 h-4.5" />
                        </button>

                        <button
                          type="button"
                          disabled={isCurrentChatBlocked}
                          onClick={() => setShowEmojiPicker((prev) => !prev)}
                          className={`p-1.5 rounded-lg hover:text-amber-500 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer transition-colors disabled:opacity-40 ${showEmojiPicker ? 'text-amber-500 bg-slate-200 dark:bg-slate-800' : ''
                            }`}
                          title="Emoji Picker"
                        >
                          <Smile className="w-4.5 h-4.5" />
                        </button>

                        <button
                          type="button"
                          disabled={isCurrentChatBlocked || startingMeet}
                          onClick={async () => {
                            if (!activeChat?._id || !token || startingMeet) return;
                            setStartingMeet(true);
                            try {
                              const title = activeChat.isGroupChat
                                ? `${activeChat.chatName || 'Group'} Meet`
                                : `${user?.name || 'MailChat'} & ${activeChatDetails.name} Meet`;
                              const created = await createMeeting(token, { title });
                              const code = created.meeting?.meetingCode;
                              if (code) {
                                const meetingUrl = `${window.location.origin}/meet/${code}`;
                                const shared = await shareMeetingToChats(token, code, {
                                  chatIds: [activeChat._id],
                                  meetingUrl
                                });
                                if (shared.messages?.[0]) {
                                  setMessages((prev) => [...prev, shared.messages[0]]);
                                  setChats((prev) =>
                                    prev.map((c) =>
                                      c._id === activeChat._id ? { ...c, latestMessage: shared.messages[0] } : c
                                    )
                                  );
                                }
                                if (showToast) showToast('Meet invite sent to chat!', 'success');
                              }
                            } catch (err) {
                              if (showToast) showToast(err.message || 'Failed to create Meet link', 'error');
                            } finally {
                              setStartingMeet(false);
                            }
                          }}
                          className="p-1.5 rounded-lg hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer transition-colors disabled:opacity-40"
                          title="Send Google Meet Invite Link"
                        >
                          <Video className="w-4.5 h-4.5" />
                        </button>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-[11px] text-slate-400 hidden sm:inline">
                      Press Enter ↵ to send
                    </span>
                    <button
                      type="submit"
                      disabled={
                        isCurrentChatBlocked ||
                        (!messageInput.trim() && attachments.length === 0) ||
                        sendingMessage
                      }
                      className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer transition-all"
                    >
                      {sendingMessage ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : editingMessage ? (
                        <span>Update</span>
                      ) : (
                        <>
                          <span>Send</span>
                          <Send className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </>
        )}
      </div>

      {previewMedia && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in"
            onClick={() => setPreviewMedia(null)}
          >
            <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
              <img src={previewMedia.data} alt={previewMedia.name} className="max-h-[80vh] max-w-full rounded-2xl object-contain shadow-2xl" />
              <div className="mt-3 flex items-center gap-4">
                <span className="text-white text-xs font-semibold">{previewMedia.name} ({formatFileSize(previewMedia.size)})</span>
                <a
                  href={previewMedia.data}
                  download={previewMedia.name}
                  className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>Download</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewMedia(null)}
                  className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {showForwardModal && forwardingMessage && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Forward className="w-5 h-5 text-blue-600" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Forward Message</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowForwardModal(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3 border-b border-slate-200 dark:border-slate-800">
                <input
                  type="text"
                  value={forwardSearch}
                  onChange={(e) => setForwardSearch(e.target.value)}
                  placeholder="Search chats to forward to..."
                  className="w-full px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {chats
                  .filter((c) => getChatDetails(c).name.toLowerCase().includes(forwardSearch.toLowerCase()))
                  .map((chat) => {
                    const cid = chat._id || chat.id;
                    const details = getChatDetails(chat);
                    const isSelected = forwardTargetIds.includes(cid);
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => {
                          setForwardTargetIds((prev) =>
                            prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid]
                          );
                        }}
                        className={`w-full p-2.5 rounded-xl text-left flex items-center justify-between transition-colors cursor-pointer ${isSelected
                          ? 'bg-blue-50 dark:bg-blue-950/60 border border-blue-300 dark:border-blue-800'
                          : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                          }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar
                            src={details.isGroup || details.isAiChat ? '' : details.avatar}
                            name={details.name}
                            fallback={details.avatarInitials}
                            className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 text-xs"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {details.name}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">{details.subtitle}</div>
                          </div>
                        </div>
                        <div
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${isSelected
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'border-slate-300 dark:border-slate-700'
                            }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                        </div>
                      </button>
                    );
                  })}
              </div>

              <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950">
                <span className="text-xs text-slate-500">{forwardTargetIds.length} destination(s) selected</span>
                <button
                  type="button"
                  disabled={forwardTargetIds.length === 0 || forwardLoading}
                  onClick={handleExecuteForward}
                  className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  {forwardLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>Forward</span>}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {showAddContactModal && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-blue-600" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Add Contact</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddContactModal(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3 border-b border-slate-200 dark:border-slate-800">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={contactSearchQuery}
                    onChange={(e) => handleSearchUsers(e.target.value)}
                    placeholder="Search user by name or email..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {searchingUsers ? (
                  <div className="py-8 flex items-center justify-center text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin text-blue-600 mr-2" />
                    <span className="text-xs">Searching users...</span>
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    {contactSearchQuery ? 'No users matching search' : 'Type to search platform users'}
                  </div>
                ) : (
                  searchResults.map((usr) => {
                    const uid = usr._id || usr.id;
                    const alreadySaved = savedContacts.some((c) => (c._id || c.id).toString() === uid.toString());
                    return (
                      <div
                        key={uid}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {usr.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {usr.email}
                          </div>
                        </div>
                        {alreadySaved ? (
                          <span className="text-xs font-bold text-emerald-600 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40">
                            Added
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleAddContact(uid)}
                            className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer shadow-xs"
                          >
                            Add Contact
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex justify-end bg-slate-50 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => setShowAddContactModal(false)}
                  className="px-4 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {reportingUser && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Report Account</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setReportingUser(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitReport} className="p-4 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Reported User
                  </label>
                  <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white">
                    {reportingUser.name} ({reportingUser.email})
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Reason for Report
                  </label>
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-amber-600"
                  >
                    <option value="Spam">Spam</option>
                    <option value="Harassment">Harassment or abusive behavior</option>
                    <option value="Inappropriate Content">Inappropriate content</option>
                    <option value="Suspicious Activity">Suspicious activity or scam</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Additional Details
                  </label>
                  <textarea
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    rows={3}
                    placeholder="Provide context or description of the incident..."
                    className="w-full p-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-amber-600"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setReportingUser(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReport}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs"
                  >
                    {submittingReport ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>Submit Report</span>}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {showNewDirectModal && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Start Direct Chat</h3>
                <button
                  type="button"
                  onClick={() => setShowNewDirectModal(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3 border-b border-slate-200 dark:border-slate-800">
                <input
                  type="text"
                  value={contactSearch}
                  onChange={(e) => {
                    setContactSearch(e.target.value);
                    loadAllUsersForGroup(e.target.value);
                  }}
                  placeholder="Search colleagues..."
                  className="w-full px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {contacts.map((contact) => {
                  const cid = contact._id || contact.id;
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => handleStartDirectChat(cid)}
                      className="w-full p-2.5 rounded-xl text-left flex items-center gap-2.5 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      <UserAvatar
                        src={contact.avatar}
                        name={contact.name}
                        fallback="CT"
                        className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 text-xs"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">
                          {contact.name}
                        </div>
                        <div className="text-[11px] text-slate-400 dark:text-slate-400 truncate">{contact.email}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {showNewGroupModal && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Create Group Chat</h3>
                <button
                  type="button"
                  onClick={() => setShowNewGroupModal(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateGroup} className="p-4 flex-1 overflow-y-auto space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Group Name *
                  </label>
                  <input
                    type="text"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="e.g., Marketing Team"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={groupDescription}
                    onChange={(e) => setGroupDescription(e.target.value)}
                    placeholder="Brief purpose of the group..."
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Select Members ({selectedMembers.length} selected)
                  </label>
                  <div className="max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl p-2 space-y-1">
                    {contacts.map((contact) => {
                      const cid = contact._id || contact.id;
                      const isSelected = selectedMembers.includes(cid);
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => {
                            setSelectedMembers((prev) =>
                              prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid]
                            );
                          }}
                          className={`w-full p-2.5 rounded-xl text-left flex items-center justify-between text-xs cursor-pointer transition-colors ${isSelected
                            ? 'bg-purple-100 dark:bg-purple-950/70 text-purple-900 dark:text-purple-200 font-bold'
                            : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <UserAvatar
                              src={contact.avatar}
                              name={contact.name}
                              fallback="CT"
                              className="w-7 h-7 rounded-lg bg-purple-100 dark:bg-purple-950 text-purple-600 text-xs"
                            />
                            <div className="min-w-0">
                              <div className="font-bold truncate">{contact.name}</div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{contact.email}</div>
                            </div>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0 ml-2" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewGroupModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingGroup || !groupName.trim() || selectedMembers.length === 0}
                    className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white font-bold text-xs"
                  >
                    {creatingGroup ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Group'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {showGroupInfoModal && activeChat?.isGroupChat && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-950 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">Group Details</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {activeChat.users?.length || 0} participants in this group
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGroupInfoModal(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-5">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Group Name
                  </div>
                  {isEditingName && (isGroupAdmin || user?.role === 'admin') ? (
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        type="text"
                        value={newGroupName}
                        onChange={(e) => setNewGroupName(e.target.value)}
                        className="flex-1 px-3 py-1.5 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={handleRenameGroup}
                        className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs cursor-pointer shadow-xs transition-colors"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditingName(false)}
                        className="px-2.5 py-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div className="text-base font-extrabold text-slate-900 dark:text-white">
                        {activeChat.chatName}
                      </div>
                      {(isGroupAdmin || user?.role === 'admin') && (
                        <button
                          type="button"
                          onClick={() => {
                            setNewGroupName(activeChat.chatName || '');
                            setIsEditingName(true);
                          }}
                          className="p-1 text-slate-400 hover:text-purple-600 cursor-pointer"
                          title="Rename Group"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                  {activeChat.groupDescription && (
                    <div className="text-xs text-slate-500 mt-2">{activeChat.groupDescription}</div>
                  )}
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <UserPlus className="w-3.5 h-3.5 text-purple-600" />
                    <span>Add Member to Group</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={addingMemberUserId}
                      onChange={(e) => setAddingMemberUserId(e.target.value)}
                      className="flex-1 px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    >
                      <option value="">Select a contact to add...</option>
                      {nonMemberContacts.map((contact) => (
                        <option key={contact._id || contact.id} value={contact._id || contact.id}>
                          {contact.name} ({contact.email})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleAddMemberToGroup}
                      disabled={!addingMemberUserId}
                      className="px-3.5 py-1.5 text-xs font-bold bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white rounded-xl shadow-xs"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Participants ({activeChat.users?.length || 0})
                    </span>
                    {isGroupAdmin && (
                      <span className="text-[11px] text-purple-600 font-semibold">You are Group Admin</span>
                    )}
                  </div>

                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {activeChat.users?.map((member) => {
                      const memberId = (member._id || member.id || member).toString();
                      const isMe = memberId === currentUserId?.toString();
                      const isMemberAdmin =
                        (activeChat.groupAdmin?._id || activeChat.groupAdmin)?.toString() === memberId;
                      const isOnline = onlineUsers.includes(memberId);

                      return (
                        <div
                          key={memberId}
                          className="p-2.5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="relative">
                              <UserAvatar
                                src={member.avatar}
                                name={member.name}
                                fallback="MB"
                                className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 text-xs"
                              />
                              <span
                                className={`w-2 h-2 rounded-full absolute -bottom-0.5 -right-0.5 border-2 border-white dark:border-slate-800 ${isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                                  }`}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                                <span>{member.name || 'Member'}</span>
                                {isMe && <span className="text-[10px] text-slate-400 font-normal">(You)</span>}
                                {isMemberAdmin && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300">
                                    Admin
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {member.email}
                              </div>
                            </div>
                          </div>

                          {isGroupAdmin && !isMe && (
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(memberId)}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 text-xs font-bold"
                            >
                              <UserMinus className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleLeaveGroup}
                  className="px-4 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Leave Group</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowGroupInfoModal(false)}
                  className="px-4 py-2 text-xs font-bold bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
