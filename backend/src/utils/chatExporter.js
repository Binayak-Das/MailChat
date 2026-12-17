import crypto from 'crypto';
import JSZip from 'jszip';

const COMPRESSED_EXT_RE = /\.(jpe?g|png|webp|gif|avif|mp4|mov|webm|mkv|mp3|wav|ogg|aac|m4a|pdf|zip|gz|7z|rar|docx|xlsx|pptx)$/i;

const isAlreadyCompressed = (mimeType = '', filename = '') => {
  const mime = String(mimeType).toLowerCase();
  if (
    (mime.startsWith('image/') && !mime.includes('svg')) ||
    mime.startsWith('video/') ||
    mime.startsWith('audio/') ||
    mime === 'application/pdf' ||
    mime === 'application/zip' ||
    mime === 'application/gzip'
  ) {
    return true;
  }
  return COMPRESSED_EXT_RE.test(String(filename));
};

const sanitizeFilename = (name, fallback = 'item') => {
  const cleaned = String(name || fallback)
    .replace(/[^\x20-\x7E]/g, '_')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned || fallback).slice(0, 80);
};

const decodeBase64Attachment = (dataStr = '') => {
  const raw = String(dataStr || '');
  const commaIdx = raw.indexOf(',');
  const base64Part = raw.startsWith('data:') && commaIdx !== -1
    ? raw.slice(commaIdx + 1)
    : raw;
  return Buffer.from(base64Part, 'base64');
};

const formatTimestamp = (dateVal) => {
  const d = new Date(dateVal || Date.now());
  if (Number.isNaN(d.getTime())) return new Date().toISOString();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const resolveChatTitle = (chat, currentUserId) => {
  if (!chat) return 'chat-export';
  if (chat.isGroupChat) {
    return chat.chatName || 'Group Chat';
  }
  const partner = Array.isArray(chat.users)
    ? chat.users.find((u) => (u._id || u.id || u)?.toString() !== currentUserId?.toString())
    : null;
  if (partner && typeof partner === 'object') {
    return partner.name || partner.email || chat.chatName || 'Direct Chat';
  }
  return chat.chatName || 'Direct Chat';
};

export const buildChatExportZip = async (chat, messages = [], currentUserId = '') => {
  const chatTitle = resolveChatTitle(chat, currentUserId);
  const safeSlug = sanitizeFilename(chatTitle, 'chat-export')
    .replace(/\s+/g, '-')
    .toLowerCase();
  const dateStamp = new Date().toISOString().slice(0, 10);

  const zip = new JSZip();
  const attachmentsFolder = zip.folder('attachments');
  const usedNames = new Map();
  const hashToFilename = new Map();

  const participants = Array.isArray(chat?.users)
    ? chat.users
        .map((u) => (typeof u === 'object' ? `${u.name || 'User'}${u.email ? ` <${u.email}>` : ''}` : String(u)))
        .join(', ')
    : 'Unknown';

  const headerLines = [
    '============================================================',
    `MailChat Conversation Export`,
    `Chat: ${chatTitle}`,
    `Type: ${chat?.isGroupChat ? 'Group Chat' : 'Direct Chat'}`,
    `Participants: ${participants}`,
    `Exported At: ${new Date().toISOString()}`,
    `Total Messages: ${messages.length}`,
    '============================================================',
    ''
  ];

  const messageLines = [];

  for (const msg of messages) {
    const timestamp = formatTimestamp(msg.createdAt);
    const senderName =
      typeof msg.sender === 'object'
        ? msg.sender?.name || msg.sender?.email || 'User'
        : String(msg.sender || 'User');

    if (msg.isDeleted) {
      messageLines.push(`[${timestamp}] ${senderName}: [This message was deleted]`);
      continue;
    }

    const tags = [];
    if (msg.isForwarded) tags.push('Forwarded');
    if (msg.isEdited) tags.push('Edited');
    const tagPrefix = tags.length > 0 ? `[${tags.join(', ')}] ` : '';

    const parts = [];

    if (msg.replyTo && typeof msg.replyTo === 'object') {
      const replySender =
        typeof msg.replyTo.sender === 'object'
          ? msg.replyTo.sender?.name || 'User'
          : 'User';
      const replyPreview = (msg.replyTo.content || (msg.replyTo.attachments?.length ? '[Attachment]' : 'Message'))
        .replace(/\r?\n/g, ' ')
        .slice(0, 80);
      parts.push(`(Replying to ${replySender}: "${replyPreview}")`);
    }

    if (msg.content && msg.content.trim()) {
      parts.push(msg.content.trim());
    }

    if (msg.meetingInvite?.meetingCode) {
      parts.push(
        `[Meeting Invite: ${msg.meetingInvite.title || 'MailChat Meet'} | Code: ${msg.meetingInvite.meetingCode}${
          msg.meetingInvite.meetingUrl ? ` | URL: ${msg.meetingInvite.meetingUrl}` : ''
        }]`
      );
    }

    const attachments = Array.isArray(msg.attachments) ? msg.attachments : [];
    const savedAttachmentRefs = [];

    for (const att of attachments) {
      if (!att || !att.data) continue;
      const buffer = decodeBase64Attachment(att.data);
      const hash = crypto.createHash('sha1').update(buffer).digest('hex');

      let finalName = hashToFilename.get(hash);
      if (!finalName) {
        const baseName = sanitizeFilename(att.name, 'attachment');
        const count = usedNames.get(baseName) || 0;
        usedNames.set(baseName, count + 1);
        finalName = count === 0 ? baseName : `${count}_${baseName}`;
        hashToFilename.set(hash, finalName);

        const skipCompression = isAlreadyCompressed(att.type, finalName);
        attachmentsFolder.file(finalName, buffer, {
          compression: skipCompression ? 'STORE' : 'DEFLATE',
          ...(skipCompression ? {} : { compressionOptions: { level: 3 } })
        });
      }

      savedAttachmentRefs.push(`attachments/${finalName}`);
    }

    if (savedAttachmentRefs.length > 0) {
      parts.push(`[Attachments: ${savedAttachmentRefs.join(', ')}]`);
    }

    const bodyText = parts.length > 0 ? parts.join(' ') : '[Empty message]';
    messageLines.push(`[${timestamp}] ${senderName}: ${tagPrefix}${bodyText}`);
  }

  const txtContent = [...headerLines, ...messageLines, ''].join('\n');
  zip.file(`${safeSlug || 'chat-messages'}.txt`, txtContent, {
    compression: 'DEFLATE',
    compressionOptions: { level: 3 }
  });

  const zipBuffer = await zip.generateAsync({
    type: 'nodebuffer',
    streamFiles: true
  });

  return {
    contentType: 'application/zip',
    filename: `${safeSlug}-${dateStamp}.zip`,
    data: zipBuffer
  };
};
