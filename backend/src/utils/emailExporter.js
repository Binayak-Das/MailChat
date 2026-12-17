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

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const escapeCsv = (val = '') => {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const decodeBase64Attachment = (dataStr = '') => {
  const raw = String(dataStr || '');
  const commaIdx = raw.indexOf(',');
  const base64Part = raw.startsWith('data:') && commaIdx !== -1
    ? raw.slice(commaIdx + 1)
    : raw;
  return {
    base64: base64Part,
    buffer: Buffer.from(base64Part, 'base64')
  };
};

const resolveEmailDate = (e) => {
  if (e.isDraft) return e.updatedAt || e.createdAt;
  if (e.isScheduled && e.scheduledAt) return e.scheduledAt;
  return e.sentAt || e.createdAt;
};

const formatIsoReadable = (dateVal) => {
  const d = new Date(dateVal || Date.now());
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
};

const buildEmlContent = (email) => {
  const dateIso = new Date(resolveEmailDate(email) || Date.now()).toUTCString();
  const boundary = `----=_MailChat_${email._id || Date.now()}`;
  const fromHeader = `${email.senderName || 'User'} <${email.senderEmail || 'unknown@mailchat'}>`;
  const toHeader = `${email.recipientName || ''} <${email.recipientEmail || ''}>`.trim();
  const attachments = Array.isArray(email.attachments) ? email.attachments : [];

  const headers = [
    `From: ${fromHeader}`,
    `To: ${toHeader}`,
    `Subject: ${email.subject || '(No Subject)'}`,
    `Date: ${dateIso}`,
    `Message-ID: <${email._id}@mailchat.local>`,
    `MIME-Version: 1.0`
  ];

  if (attachments.length === 0) {
    headers.push('Content-Type: text/plain; charset="utf-8"');
    headers.push('Content-Transfer-Encoding: 8bit');
    return `${headers.join('\r\n')}\r\n\r\n${email.body || ''}\r\n`;
  }

  headers.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
  const parts = [
    `--${boundary}\r\nContent-Type: text/plain; charset="utf-8"\r\nContent-Transfer-Encoding: 8bit\r\n\r\n${email.body || ''}\r\n`
  ];

  for (const att of attachments) {
    const safeName = sanitizeFilename(att.name, 'attachment');
    const mime = att.type || 'application/octet-stream';
    const { base64 } = decodeBase64Attachment(att.data);
    const wrappedBase64 = base64.match(/.{1,76}/g)?.join('\r\n') || '';
    parts.push(
      `--${boundary}\r\nContent-Type: ${mime}; name="${safeName}"\r\nContent-Disposition: attachment; filename="${safeName}"\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrappedBase64}\r\n`
    );
  }

  parts.push(`--${boundary}--\r\n`);
  return `${headers.join('\r\n')}\r\n\r\n${parts.join('')}`;
};

const buildReadableTxt = (email) => {
  const attachments = Array.isArray(email.attachments) ? email.attachments : [];
  const lines = [
    `Subject: ${email.subject || '(No Subject)'}`,
    `From: ${email.senderName || ''} <${email.senderEmail || ''}>`,
    `To: ${email.recipientName || ''} <${email.recipientEmail || ''}>`,
    `Date: ${formatIsoReadable(resolveEmailDate(email))}`,
    `Category: ${email.category || 'Direct Mail'}`,
    `Attachments: ${attachments.length}`,
    ...(attachments.length > 0
      ? attachments.map((a, idx) => `  ${idx + 1}. ${a.name} (${a.type || 'file'}, ${a.size || 0} bytes)`)
      : []),
    '------------------------------------------------------------',
    '',
    email.body || ''
  ];
  return lines.join('\n');
};

const buildEmailHtmlSection = (email, attachmentLinks = null) => {
  const attachments = Array.isArray(email.attachments) ? email.attachments : [];
  const attHtml = attachments.length
    ? `<div class="attachments"><strong>Attachments (${attachments.length}):</strong><ul>${attachments
        .map((a, idx) => {
          const isImg = (a.type || '').startsWith('image/');
          const linkedPath = Array.isArray(attachmentLinks) ? attachmentLinks[idx] : null;
          const imgSrc = linkedPath || a.data;
          const label = linkedPath
            ? `<a href="${escapeHtml(linkedPath)}">${escapeHtml(a.name)}</a>`
            : escapeHtml(a.name);
          return `<li>${label} (${escapeHtml(a.type || 'file')})${
            isImg && imgSrc
              ? `<br/><img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(a.name)}" style="max-width:360px;max-height:240px;margin-top:6px;border-radius:8px;border:1px solid #e2e8f0;"/>`
              : ''
          }</li>`;
        })
        .join('')}</ul></div>`
    : '';

  return `
    <article class="email-card">
      <header class="email-header">
        <h2>${escapeHtml(email.subject || '(No Subject)')}</h2>
        <div class="meta">
          <div><strong>From:</strong> ${escapeHtml(email.senderName || '')} &lt;${escapeHtml(email.senderEmail || '')}&gt;</div>
          <div><strong>To:</strong> ${escapeHtml(email.recipientName || '')} &lt;${escapeHtml(email.recipientEmail || '')}&gt;</div>
          <div><strong>Date:</strong> ${escapeHtml(formatIsoReadable(resolveEmailDate(email)))}</div>
          <div><strong>Category:</strong> ${escapeHtml(email.category || 'Direct Mail')}</div>
        </div>
      </header>
      <div class="email-body">${escapeHtml(email.body || '').replace(/\n/g, '<br/>')}</div>
      ${attHtml}
    </article>
  `;
};

const wrapHtmlDocument = (title, sectionsHtml) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 24px; }
    .container { max-width: 860px; margin: 0 auto; }
    h1 { font-size: 20px; margin-bottom: 16px; color: #1e293b; }
    .email-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin-bottom: 18px; box-shadow: 0 1px 2px rgba(0,0,0,0.04); }
    .email-header h2 { margin: 0 0 10px 0; font-size: 16px; color: #0f172a; }
    .meta { font-size: 12px; color: #475569; line-height: 1.6; border-bottom: 1px solid #f1f5f9; padding-bottom: 10px; margin-bottom: 14px; }
    .email-body { font-size: 14px; line-height: 1.65; color: #1e293b; white-space: normal; word-break: break-word; }
    .attachments { margin-top: 16px; padding-top: 12px; border-top: 1px solid #f1f5f9; font-size: 12px; color: #334155; }
    .attachments ul { margin: 6px 0 0 18px; padding: 0; }
  </style>
</head>
<body>
  <div class="container">
    <h1>${escapeHtml(title)}</h1>
    ${sectionsHtml}
  </div>
</body>
</html>`;

export const buildEmailExportPayload = async (emails, format = 'zip', label = 'mailchat-export') => {
  const normalizedFormat = String(format || 'zip').toLowerCase();
  const timestamp = new Date().toISOString().slice(0, 10);
  const safeLabel = sanitizeFilename(label, 'mailchat-export').replace(/\s+/g, '-').toLowerCase();

  if (normalizedFormat === 'json') {
    const payload = {
      exportedAt: new Date().toISOString(),
      count: emails.length,
      emails: emails.map((e) => ({
        id: e._id,
        threadId: e.threadId || e._id,
        subject: e.subject || '',
        senderName: e.senderName || '',
        senderEmail: e.senderEmail || '',
        recipientName: e.recipientName || '',
        recipientEmail: e.recipientEmail || '',
        category: e.category || 'Direct Mail',
        date: formatIsoReadable(resolveEmailDate(e)),
        body: e.body || '',
        isDraft: Boolean(e.isDraft),
        isScheduled: Boolean(e.isScheduled),
        scheduledAt: e.scheduledAt || null,
        attachments: (e.attachments || []).map((a) => ({
          name: a.name,
          type: a.type,
          size: a.size,
          data: a.data
        }))
      }))
    };
    return {
      contentType: 'application/json; charset=utf-8',
      filename: `${safeLabel}-${timestamp}.json`,
      data: Buffer.from(JSON.stringify(payload, null, 2), 'utf-8')
    };
  }

  if (normalizedFormat === 'csv') {
    const header = [
      'ID',
      'Date (ISO)',
      'From Name',
      'From Email',
      'To Name',
      'To Email',
      'Subject',
      'Category',
      'Attachments Count',
      'Attachment Names',
      'Body'
    ].join(',');
    const rows = emails.map((e) => {
      const atts = Array.isArray(e.attachments) ? e.attachments : [];
      return [
        escapeCsv(e._id),
        escapeCsv(formatIsoReadable(resolveEmailDate(e))),
        escapeCsv(e.senderName),
        escapeCsv(e.senderEmail),
        escapeCsv(e.recipientName),
        escapeCsv(e.recipientEmail),
        escapeCsv(e.subject),
        escapeCsv(e.category || 'Direct Mail'),
        escapeCsv(atts.length),
        escapeCsv(atts.map((a) => a.name).join('; ')),
        escapeCsv(e.body || '')
      ].join(',');
    });
    return {
      contentType: 'text/csv; charset=utf-8',
      filename: `${safeLabel}-${timestamp}.csv`,
      data: Buffer.from(`\uFEFF${[header, ...rows].join('\r\n')}`, 'utf-8')
    };
  }

  if (normalizedFormat === 'html') {
    const sections = emails.map(buildEmailHtmlSection).join('\n');
    const html = wrapHtmlDocument(`MailChat Export (${emails.length} ${emails.length === 1 ? 'email' : 'emails'})`, sections);
    return {
      contentType: 'text/html; charset=utf-8',
      filename: `${safeLabel}-${timestamp}.html`,
      data: Buffer.from(html, 'utf-8')
    };
  }

  if (normalizedFormat === 'eml') {
    const emlText = emails.map(buildEmlContent).join('\r\n\r\n');
    return {
      contentType: 'message/rfc822; charset=utf-8',
      filename: `${safeLabel}-${timestamp}.eml`,
      data: Buffer.from(emlText, 'utf-8')
    };
  }

  // Default: ZIP archive containing mails (.txt, .html) + deduplicated attachments folder
  const zip = new JSZip();
  const rootAttFolder = zip.folder('attachments');
  const usedNames = new Map();
  const hashToFilename = new Map();

  emails.forEach((email, idx) => {
    const indexPrefix = String(idx + 1).padStart(3, '0');
    const subjSlug = sanitizeFilename(email.subject || 'no-subject', 'no-subject').replace(/\s+/g, '_');
    const shortId = String(email._id || idx).slice(-6);
    const folderName = `emails/${indexPrefix}_${subjSlug}_${shortId}`;
    const folder = zip.folder(folderName);

    const attachments = Array.isArray(email.attachments) ? email.attachments : [];
    const attachmentLinks = [];

    if (attachments.length > 0) {
      for (const att of attachments) {
        if (!att || !att.data) {
          attachmentLinks.push('');
          continue;
        }
        const { buffer } = decodeBase64Attachment(att.data);
        const hash = crypto.createHash('sha1').update(buffer).digest('hex');

        let finalName = hashToFilename.get(hash);
        if (!finalName) {
          const baseName = sanitizeFilename(att.name, 'attachment');
          const count = usedNames.get(baseName) || 0;
          usedNames.set(baseName, count + 1);
          finalName = count === 0 ? baseName : `${count}_${baseName}`;
          hashToFilename.set(hash, finalName);

          const skipCompression = isAlreadyCompressed(att.type, finalName);
          rootAttFolder.file(finalName, buffer, {
            compression: skipCompression ? 'STORE' : 'DEFLATE',
            ...(skipCompression ? {} : { compressionOptions: { level: 1 } })
          });
        }

        attachmentLinks.push(`../../attachments/${finalName}`);
      }
    }

    folder.file('message.txt', buildReadableTxt(email), {
      compression: 'DEFLATE',
      compressionOptions: { level: 1 }
    });
    folder.file(
      'message.html',
      wrapHtmlDocument(email.subject || 'Email', buildEmailHtmlSection(email, attachmentLinks)),
      {
        compression: 'DEFLATE',
        compressionOptions: { level: 1 }
      }
    );
  });

  const zipBuffer = await zip.generateAsync({
    type: 'nodebuffer',
    streamFiles: true
  });

  return {
    contentType: 'application/zip',
    filename: `${safeLabel}-${timestamp}.zip`,
    data: zipBuffer
  };
};
