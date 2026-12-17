// Returns the backend API base URL based on the current environment
const getApiBaseUrl = () => {
  if (typeof window !== 'undefined' && window.location.hostname) {
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return 'http://localhost:5000/api';
    }
  }
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/$/, '');
  }
  return 'https://mailchat-server.onrender.com/api';
};

const API_BASE_URL = getApiBaseUrl();

// Syncs a Firebase user token with the backend auth endpoint
export async function firebaseAuthSync({ idToken, name, mode, email, avatar }) {
  const response = await fetch(`${API_BASE_URL}/auth/firebase`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${idToken}`
    },
    body: JSON.stringify({ idToken, name, mode, email, avatar })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Authentication failed');
  }
  return data;
}

// Registers a new user with name, email, and password
export async function registerUser({ name, email, password }) {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ name, email, password })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Registration failed');
  }
  return data;
}

// Logs in a user with email and password
export async function loginUser({ email, password }) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, password })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Authentication failed');
  }
  return data;
}

// Fetches the currently authenticated user's profile
export async function getCurrentUser(token) {
  const response = await fetch(`${API_BASE_URL}/auth/me`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const err = new Error(data?.message || `Failed to fetch user (${response.status})`);
    err.status = response.status;
    throw err;
  }
  return data;
}

// Updates the current user's name or avatar
export async function updateProfile(token, { name, avatar }) {
  const response = await fetch(`${API_BASE_URL}/auth/profile`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ name, avatar })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to update profile');
  }
  return data;
}

// Uploads a new profile picture for the current user
export async function uploadProfileAvatar(token, image) {
  const response = await fetch(`${API_BASE_URL}/auth/profile/avatar`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ image })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to upload profile picture');
  }
  return data;
}

// Removes the current user's profile picture
export async function removeProfileAvatar(token) {
  const response = await fetch(`${API_BASE_URL}/auth/profile/avatar`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to remove profile picture');
  }
  return data;
}

// Fetches all users (for admin user management)
export async function getAllUsers(token) {
  const response = await fetch(`${API_BASE_URL}/auth/users`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch users');
  }
  return data;
}

// Updates a user's role (e.g. user or admin)
export async function updateUserRole(token, userId, role) {
  const response = await fetch(`${API_BASE_URL}/auth/users/${userId}/role`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ role })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to update user role');
  }
  return data;
}

// Sends a password reset OTP to the user's email
export async function sendPasswordResetOtp(email) {
  const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email })
  });

  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.message || 'Failed to send recovery OTP');
    error.isGoogleAccount = !!data.isGoogleAccount;
    throw error;
  }
  return data;
}

// Verifies the password reset OTP code
export async function verifyPasswordResetOtp(email, otp) {
  const response = await fetch(`${API_BASE_URL}/auth/verify-otp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, otp })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'OTP verification failed');
  }
  return data;
}

// Resets the user's password using a verified OTP or reset token
export async function resetPassword({ email, otp, resetToken, newPassword }) {
  const response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, otp, resetToken, newPassword })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to reset password');
  }
  return data;
}

// Sends a new email with optional attachments, category, draftId, and optional scheduledAt
export async function sendEmail({ to, subject, body, attachments = [], category, draftId, threadId, replyTo, scheduledAt }, token) {
  const response = await fetch(`${API_BASE_URL}/emails/send`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ to, subject, body, attachments, category, draftId, threadId, replyTo, scheduledAt })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to deliver email');
  }
  return data;
}

// Saves or updates an email draft
export async function saveDraft({ draftId, to, subject, body, attachments = [], category }, token) {
  const url = draftId
    ? `${API_BASE_URL}/emails/drafts/${draftId}`
    : `${API_BASE_URL}/emails/drafts`;
  const response = await fetch(url, {
    method: draftId ? 'PUT' : 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ to, subject, body, attachments, category })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to save draft');
  }
  return data;
}

// Fetches emails for a specific folder (e.g. inbox, sent, trash)
export async function getEmails(token, folder = 'inbox') {
  const response = await fetch(`${API_BASE_URL}/emails?folder=${folder}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch emails');
  }
  return data;
}

// Moves an email to trash or deletes it permanently
export async function deleteEmail(token, emailId, permanent = false) {
  const url = permanent
    ? `${API_BASE_URL}/emails/${emailId}?permanent=true`
    : `${API_BASE_URL}/emails/${emailId}`;

  const response = await fetch(url, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to delete email');
  }
  return data;
}

// Restores a deleted email from trash
export async function restoreEmail(token, emailId) {
  const response = await fetch(`${API_BASE_URL}/emails/${emailId}/restore`, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to restore email');
  }
  return data;
}

// Permanently deletes all emails in the trash folder
export async function emptyTrash(token) {
  const response = await fetch(`${API_BASE_URL}/emails/trash/empty`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to empty trash');
  }
  return data;
}

// Marks or unmarks an email as spam
export async function toggleSpamEmail(token, emailId, isSpam, reason = '') {
  const response = await fetch(`${API_BASE_URL}/emails/${emailId}/spam`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ isSpam, reason })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to update spam status');
  }
  return data;
}

// Permanently deletes all emails in the spam folder
export async function emptySpam(token) {
  const response = await fetch(`${API_BASE_URL}/emails/spam/empty`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to empty spam');
  }
  return data;
}

// Reschedules a pending scheduled email to a new date and time
export async function rescheduleEmail(token, emailId, scheduledAt) {
  const response = await fetch(`${API_BASE_URL}/emails/${emailId}/reschedule`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ scheduledAt })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to reschedule email');
  }
  return data;
}

// Exports selected emails, a thread, or a folder in zip/json/csv/html/eml format
export async function exportEmails(token, { emailIds = [], folder = 'inbox', format = 'zip', includeThread = false } = {}) {
  const response = await fetch(`${API_BASE_URL}/emails/export`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ emailIds, folder, format, includeThread })
  });

  if (!response.ok) {
    let errMsg = 'Failed to export emails';
    try {
      const data = await response.json();
      errMsg = data.message || errMsg;
    } catch {
      // ignore JSON parse error on non-JSON failure
    }
    throw new Error(errMsg);
  }

  const blob = await response.blob();
  const headerName = response.headers.get('X-Export-Filename');
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/i);
  const filename = headerName || (match && match[1]) || `mailchat-export.${format}`;
  return { blob, filename };
}

// Generates an AI summary of an email conversation thread
export async function summarizeEmailThread(token, emailId) {
  const response = await fetch(`${API_BASE_URL}/emails/${emailId}/summarize`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to summarize email thread');
  }
  return data;
}

// Toggles the starred status of an email
export async function toggleStarEmail(token, emailId) {
  const response = await fetch(`${API_BASE_URL}/emails/${emailId}/star`, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to star email');
  }
  return data;
}

// Marks an email as read
export async function markEmailAsRead(token, emailId) {
  const response = await fetch(`${API_BASE_URL}/emails/${emailId}/read`, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to mark email read');
  }
  return data;
}

// Checks if a recipient email address exists on the platform
export async function checkRecipientEmail(token, email) {
  const response = await fetch(`${API_BASE_URL}/emails/check-recipient?email=${encodeURIComponent(email)}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to check recipient');
  }
  return data;
}

// Fetches the full conversation thread for an email
export async function getEmailThread(token, emailId) {
  const response = await fetch(`${API_BASE_URL}/emails/${emailId}/thread`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch email thread');
  }
  return data;
}

// Fetches all notifications for the current user
export async function getNotifications(token) {
  const response = await fetch(`${API_BASE_URL}/notifications`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch notifications');
  }
  return data;
}

// Marks all notifications as read for the current user
export async function markNotificationsAsRead(token) {
  const response = await fetch(`${API_BASE_URL}/notifications/mark-all-read`, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to mark notifications read');
  }
  return data;
}

// Fetches all chat conversations for the current user
export async function fetchChats(token) {
  const response = await fetch(`${API_BASE_URL}/chat`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch conversations');
  }
  return data;
}

// Opens an existing 1-on-1 chat or creates a new one with a user
export async function accessOrCreateChat(token, userId) {
  const response = await fetch(`${API_BASE_URL}/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ userId })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to access chat');
  }
  return data;
}

// Searches or lists users available to chat with
export async function getChatUsers(token, search = '') {
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  const response = await fetch(`${API_BASE_URL}/chat/users${query}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch contacts');
  }
  return data;
}

// Creates a new group chat with selected users
export async function createGroupChat(token, { name, users, description }) {
  const response = await fetch(`${API_BASE_URL}/chat/group`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ name, users, description })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to create group');
  }
  return data;
}

// Renames an existing group chat
export async function renameGroupChat(token, { chatId, chatName }) {
  const response = await fetch(`${API_BASE_URL}/chat/group/rename`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ chatId, chatName })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to rename group');
  }
  return data;
}

// Adds a user to a group chat
export async function addMemberToGroup(token, { chatId, userId }) {
  const response = await fetch(`${API_BASE_URL}/chat/group/add`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ chatId, userId })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to add member to group');
  }
  return data;
}

// Removes a user from a group chat
export async function removeMemberFromGroup(token, { chatId, userId }) {
  const response = await fetch(`${API_BASE_URL}/chat/group/remove`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ chatId, userId })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to remove member from group');
  }
  return data;
}

// Exports a chat conversation as a ZIP archive containing messages (.txt) and attachments folder
export async function exportChat(token, chatId) {
  const response = await fetch(`${API_BASE_URL}/chat/${encodeURIComponent(chatId)}/export`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  if (!response.ok) {
    let errMsg = 'Failed to export chat';
    try {
      const data = await response.json();
      errMsg = data.message || errMsg;
    } catch {
      // ignore non-JSON errors
    }
    throw new Error(errMsg);
  }

  const blob = await response.blob();
  const headerName = response.headers.get('X-Export-Filename');
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/i);
  const filename = headerName || (match && match[1]) || 'chat-export.zip';
  return { blob, filename };
}

// Fetches all messages in a chat conversation
export async function fetchMessages(token, chatId) {
  const response = await fetch(`${API_BASE_URL}/messages/${chatId}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch messages');
  }
  return data;
}

// Sends a new chat message with optional attachments or reply target
export async function sendMessage(token, { chatId, content, attachments = [], replyTo = null }) {
  const response = await fetch(`${API_BASE_URL}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ chatId, content, attachments, replyTo })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to send message');
  }
  return data;
}

// Edits the text of an existing chat message
export async function editMessage(token, messageId, content) {
  const response = await fetch(`${API_BASE_URL}/messages/${messageId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ content })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to edit message');
  }
  return data;
}

// Deletes a chat message
export async function deleteMessage(token, messageId) {
  const response = await fetch(`${API_BASE_URL}/messages/${messageId}`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to delete message');
  }
  return data;
}

// Forwards a message to one or more target chats
export async function forwardMessage(token, messageId, targetChatIds) {
  const response = await fetch(`${API_BASE_URL}/messages/forward`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ messageId, targetChatIds })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to forward message');
  }
  return data;
}

// Marks all messages in a chat as read
export async function markMessagesRead(token, chatId) {
  const response = await fetch(`${API_BASE_URL}/messages/read`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ chatId })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to mark messages as read');
  }
  return data;
}

// Marks a list of messages as delivered
export async function markMessagesDelivered(token, messageIds) {
  const response = await fetch(`${API_BASE_URL}/messages/delivered`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ messageIds })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to mark messages as delivered');
  }
  return data;
}

// Adds or removes an emoji reaction on a message
export async function toggleMessageReaction(token, messageId, emoji) {
  const response = await fetch(`${API_BASE_URL}/messages/${messageId}/reaction`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ emoji })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to update reaction');
  }
  return data;
}

// Fetches the current user's saved contacts
export async function getContacts(token) {
  const response = await fetch(`${API_BASE_URL}/contacts`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch contacts');
  }
  return data;
}

// Adds a user to the current user's contacts
export async function addContact(token, userId) {
  const response = await fetch(`${API_BASE_URL}/contacts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ userId })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to add contact');
  }
  return data;
}

// Removes a user from the current user's contacts
export async function removeContact(token, userId) {
  const response = await fetch(`${API_BASE_URL}/contacts/${userId}`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to remove contact');
  }
  return data;
}

// Searches users to add as contacts
export async function searchContacts(token, query = '') {
  const q = query ? `?query=${encodeURIComponent(query)}` : '';
  const response = await fetch(`${API_BASE_URL}/contacts/search${q}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to search contacts');
  }
  return data;
}

// Fetches the list of users blocked by the current user
export async function getBlockedUsers(token) {
  const response = await fetch(`${API_BASE_URL}/contacts/blocked`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch blocked users');
  }
  return data;
}

// Blocks a user so they cannot message the current user
export async function blockUser(token, userId) {
  const response = await fetch(`${API_BASE_URL}/contacts/block`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ userId })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to block user');
  }
  return data;
}

// Unblocks a previously blocked user
export async function unblockUser(token, userId) {
  const response = await fetch(`${API_BASE_URL}/contacts/unblock`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ userId })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to unblock user');
  }
  return data;
}

// Submits a moderation report against another user
export async function createReport(token, { reportedUserId, reason, details }) {
  const response = await fetch(`${API_BASE_URL}/reports`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ reportedUserId, reason, details })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to submit report');
  }
  return data;
}

// Fetches all moderation reports (for admins), optionally filtered by status
export async function getAllReports(token, status = 'all') {
  const q = status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
  const response = await fetch(`${API_BASE_URL}/reports${q}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch reports');
  }
  return data;
}

// Updates a moderation report's status or admin notes
export async function updateReport(token, reportId, data) {
  const response = await fetch(`${API_BASE_URL}/reports/${reportId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(data)
  });

  const resData = await response.json();
  if (!response.ok) {
    throw new Error(resData.message || 'Failed to update report');
  }
  return resData;
}

// Fetches platform-wide activity statistics for the admin dashboard
export async function getPlatformActivity(token, period = 'daily') {
  const response = await fetch(`${API_BASE_URL}/admin/activity?period=${encodeURIComponent(period)}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch platform activity');
  }
  return data;
}

// Permanently deletes a user account (admin only)
export async function adminDeleteUser(token, userId) {
  const response = await fetch(`${API_BASE_URL}/admin/users/${userId}`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to delete user');
  }
  return data;
}

// Bans or unbans a user account (admin only)
export async function adminToggleBan(token, userId, status) {
  const response = await fetch(`${API_BASE_URL}/admin/users/${userId}/status`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ status })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to update user status');
  }
  return data;
}

// Logs in or registers a user via Google OAuth
export async function googleAuthLogin({ credential, idToken, googleUser }) {
  const response = await fetch(`${API_BASE_URL}/auth/google`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ credential, idToken, googleUser })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Google authentication failed');
  }
  return data;
}

// Completes login by verifying a two-factor authentication OTP
export async function loginWith2FA({ tempToken, otp, email }) {
  const response = await fetch(`${API_BASE_URL}/auth/login-2fa`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ tempToken, otp, email })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Two-factor verification failed');
  }
  return data;
}

// Resends the two-factor authentication login OTP
export async function resend2faLoginOtp({ tempToken, email }) {
  const response = await fetch(`${API_BASE_URL}/auth/2fa/resend-login-otp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ tempToken, email })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to resend 2FA verification code');
  }
  return data;
}

// Checks whether two-factor authentication is enabled for the user
export async function get2faStatus(token) {
  const response = await fetch(`${API_BASE_URL}/auth/2fa/status`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch 2FA status');
  }
  return data;
}

// Sends an OTP to set up two-factor authentication
export async function send2faSetupOtp(token) {
  const response = await fetch(`${API_BASE_URL}/auth/2fa/send-setup-otp`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to send 2FA setup verification code');
  }
  return data;
}

// Enables two-factor authentication after verifying the setup OTP
export async function enable2fa(token, { otp }) {
  const response = await fetch(`${API_BASE_URL}/auth/2fa/enable`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ otp })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to enable Two-Factor Authentication');
  }
  return data;
}

// Disables two-factor authentication for the current user
export async function disable2fa(token) {
  const response = await fetch(`${API_BASE_URL}/auth/2fa/disable`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to disable Two-Factor Authentication');
  }
  return data;
}

// Fetches the online/offline presence status of users
export async function getPresenceStatus(token) {
  const response = await fetch(`${API_BASE_URL}/auth/presence`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch online presence status');
  }
  return data;
}

// Fetches WebRTC ICE server configuration for video meetings
export async function getIceServers(token) {
  const response = await fetch(`${API_BASE_URL}/meetings/ice-servers`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to load ICE servers');
  }
  return data;
}

// Creates a new video meeting room
export async function createMeeting(token, payload = {}) {
  const response = await fetch(`${API_BASE_URL}/meetings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to create meeting');
  }
  return data;
}

// Fetches meetings associated with the current user
export async function getMeetings(token) {
  const response = await fetch(`${API_BASE_URL}/meetings`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch meetings');
  }
  return data;
}

// Fetches details for a specific meeting by its code
export async function getMeetingByCode(token, code) {
  const response = await fetch(`${API_BASE_URL}/meetings/${encodeURIComponent(code)}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Meeting not found');
  }
  return data;
}

// Updates host settings for a meeting (e.g. lock or mute rules)
export async function updateMeetingSettings(token, code, settings) {
  const response = await fetch(`${API_BASE_URL}/meetings/${encodeURIComponent(code)}/settings`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(settings)
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to update meeting settings');
  }
  return data;
}

// Ends an active meeting for all participants
export async function endMeeting(token, code) {
  const response = await fetch(`${API_BASE_URL}/meetings/${encodeURIComponent(code)}/end`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to end meeting');
  }
  return data;
}

// Shares a meeting invite link to one or more chats
export async function shareMeetingToChats(token, code, payload) {
  const response = await fetch(`${API_BASE_URL}/meetings/${encodeURIComponent(code)}/share`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to share meeting link');
  }
  return data;
}

// Logs a user's MailChat AI query and bot response for admin review
export async function logChatbotQuery(token, { query, botResponse, botStatus }) {
  const response = await fetch(`${API_BASE_URL}/chatbot/queries`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ query, botResponse, botStatus })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to log chatbot query');
  }
  return data;
}

// Admin: fetches all users' chatbot queries and solved/pending counts
export async function getAdminChatbotQueries(token, status = 'all') {
  const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
  const response = await fetch(`${API_BASE_URL}/admin/chatbot-queries${qs}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch chatbot queries');
  }
  return data;
}

// Admin: submits a manual solution for a chatbot query and marks it solved
export async function solveAdminChatbotQuery(token, queryId, solution) {
  const response = await fetch(`${API_BASE_URL}/admin/chatbot-queries/${queryId}/solve`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ solution })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to save chatbot solution');
  }
  return data;
}

// Fetches the current user's MailChat AI query history (including admin solutions)
export async function getMyChatbotQueries(token) {
  const response = await fetch(`${API_BASE_URL}/chatbot/queries/my`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch chatbot history');
  }
  return data;
}

// Looks up an existing admin-provided solution for an out-of-scope question
export async function lookupChatbotSolution(token, queryText) {
  const response = await fetch(
    `${API_BASE_URL}/chatbot/lookup?q=${encodeURIComponent(queryText)}`,
    {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    }
  );

  const data = await response.json();
  if (!response.ok) {
    return { found: false };
  }
  return data;
}
