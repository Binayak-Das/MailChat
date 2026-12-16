const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'at', 'by', 'for', 'from',
  'in', 'into', 'of', 'on', 'to', 'with', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'should', 'could', 'can', 'may',
  'might', 'must', 'shall', 'this', 'that', 'these', 'those', 'it', 'its', 'i', 'me', 'my', 'we',
  'our', 'you', 'your', 'he', 'him', 'his', 'she', 'her', 'they', 'them', 'their', 'what', 'which',
  'who', 'whom', 'where', 'why', 'how', 'all', 'any', 'both', 'each', 'few', 'more', 'most',
  'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very',
  'just', 'about', 'above', 'after', 'again', 'against', 'between', 'during', 'before', 'below',
  'here', 'there', 'up', 'down', 'out', 'off', 'over', 'under', 'also', 'hi', 'hello', 'hey',
  'dear', 'thanks', 'thank', 'regards', 'best', 'sincerely', 'cheers', 'please', 'ok', 'okay'
]);

const ACTION_CUES = /\b(please|need to|needs to|must|should|action|deadline|due|by (monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|eod|end of day|next week|\d{1,2})|confirm|approve|review|send|share|schedule|update|fix|follow up|let'?s|will send|will share|agreed|decided|next step)\b/i;

const GREETING_OR_SIGNOFF = /^(hi|hello|hey|dear\s+\w+|good\s+(morning|afternoon|evening)|thanks|thank you|regards|best regards|warm regards|sincerely|cheers|sent from my)/i;

// Strip quoted reply blocks, forwarded headers, and signatures to isolate new message content
const cleanEmailBody = (rawBody = '') => {
  const text = String(rawBody || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\r\n/g, '\n');

  const lines = text.split('\n');
  const kept = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (
      /^On .+ wrote:$/i.test(trimmed) ||
      /^---------- Forwarded message ---------/i.test(trimmed) ||
      /^-----Original Message-----/i.test(trimmed) ||
      /^From:\s.+@/i.test(trimmed)
    ) {
      break;
    }
    if (trimmed === '--' || trimmed === '---') {
      break;
    }
    if (trimmed.startsWith('>')) {
      continue;
    }
    kept.push(trimmed);
  }

  return kept.join(' ').replace(/\s+/g, ' ').trim();
};

const splitSentences = (text = '') => {
  return String(text)
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12 && !GREETING_OR_SIGNOFF.test(s));
};

const tokenize = (text = '') => {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
};

const buildLocalSummary = (threadEmails, subject) => {
  const participants = [];
  const seenEmails = new Set();
  let attachmentCount = 0;
  let totalWords = 0;

  const cleanedMessages = threadEmails.map((msg, idx) => {
    const senderLabel = msg.senderName || msg.sender || msg.senderEmail || 'Participant';
    const senderKey = (msg.senderEmail || senderLabel).toLowerCase();
    if (!seenEmails.has(senderKey)) {
      seenEmails.add(senderKey);
      participants.push(senderLabel);
    }
    attachmentCount += Array.isArray(msg.attachments) ? msg.attachments.length : 0;

    const cleaned = cleanEmailBody(msg.body || msg.snippet || '');
    const words = cleaned.split(/\s+/).filter(Boolean);
    totalWords += words.length;

    return {
      index: idx,
      sender: senderLabel,
      cleaned,
      sentences: splitSentences(cleaned)
    };
  });

  // Build word frequency map across all cleaned messages
  const wordFreq = new Map();
  for (const m of cleanedMessages) {
    for (const token of tokenize(m.cleaned)) {
      wordFreq.set(token, (wordFreq.get(token) || 0) + 1);
    }
  }

  const allCandidates = [];
  const seenNormalized = new Set();

  cleanedMessages.forEach((msg) => {
    msg.sentences.forEach((sentence, sIdx) => {
      const norm = sentence.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!norm || seenNormalized.has(norm)) return;
      seenNormalized.add(norm);

      const tokens = tokenize(sentence);
      if (tokens.length === 0) return;

      let score = tokens.reduce((acc, t) => acc + (wordFreq.get(t) || 0), 0) / Math.sqrt(tokens.length);
      if (sIdx === 0) score *= 1.2; // Lead sentence bonus
      if (msg.index === 0 || msg.index === cleanedMessages.length - 1) score *= 1.15; // Opening & latest context
      if (ACTION_CUES.test(sentence)) score *= 1.3;
      if (sentence.endsWith('?')) score *= 1.15;
      if (tokens.length >= 6 && tokens.length <= 28) score *= 1.1;

      allCandidates.push({
        sentence,
        sender: msg.sender,
        msgIndex: msg.index,
        sIdx,
        score,
        isAction: ACTION_CUES.test(sentence) || sentence.endsWith('?')
      });
    });
  });

  const ranked = [...allCandidates].sort((a, b) => b.score - a.score);
  const topForOverview = ranked
    .slice(0, 3)
    .sort((a, b) => a.msgIndex - b.msgIndex || a.sIdx - b.sIdx);

  let overview = '';
  if (topForOverview.length > 0) {
    overview = topForOverview
      .map((item) => (participants.length > 1 ? `${item.sender} noted: ${item.sentence}` : item.sentence))
      .join(' ');
  } else {
    const fallbackText = cleanedMessages.map((m) => m.cleaned).filter(Boolean).join(' ').slice(0, 260);
    overview = fallbackText || `Conversation regarding "${subject || 'No Subject'}" with ${threadEmails.length} message(s).`;
  }

  const keyPoints = ranked
    .slice(0, 5)
    .sort((a, b) => a.msgIndex - b.msgIndex || a.sIdx - b.sIdx)
    .map((item) => (participants.length > 1 ? `${item.sender}: ${item.sentence}` : item.sentence));

  const actionItems = ranked
    .filter((item) => item.isAction)
    .slice(0, 4)
    .map((item) => (participants.length > 1 ? `${item.sender}: ${item.sentence}` : item.sentence));

  const readingTimeSaved = totalWords >= 120 ? `~${Math.max(1, Math.round(totalWords / 180))} min saved` : 'Quick summary';

  return {
    overview,
    keyPoints,
    actionItems,
    stats: {
      messageCount: threadEmails.length,
      participantCount: participants.length,
      participants,
      attachmentCount,
      wordCount: totalWords,
      readingTimeSaved
    },
    engine: 'built-in-ai'
  };
};

const tryExternalLlmSummary = async (threadEmails, subject) => {
  const transcript = threadEmails
    .map((m, idx) => {
      const cleaned = cleanEmailBody(m.body || m.snippet || '');
      return `[${idx + 1}] ${m.senderName || m.senderEmail}: ${cleaned}`;
    })
    .join('\n\n')
    .slice(0, 14000);

  const prompt = `Summarize this email conversation concisely in JSON with keys: "overview" (string, 2-3 sentences), "keyPoints" (array of 3-5 short strings), "actionItems" (array of 0-4 short strings for tasks/decisions/open questions).\n\nSubject: ${subject || '(No Subject)'}\n\n${transcript}`;

  if (process.env.GEMINI_API_KEY) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
        })
      }
    );
    if (res.ok) {
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (rawText) {
        const parsed = JSON.parse(rawText);
        return { ...parsed, engine: 'gemini' };
      }
    }
  }

  return null;
};

export const summarizeEmailConversation = async (threadEmails, subject) => {
  const local = buildLocalSummary(threadEmails, subject);

  if (process.env.GEMINI_API_KEY) {
    try {
      const llm = await tryExternalLlmSummary(threadEmails, subject);
      if (llm && llm.overview) {
        return {
          overview: llm.overview,
          keyPoints: Array.isArray(llm.keyPoints) ? llm.keyPoints : local.keyPoints,
          actionItems: Array.isArray(llm.actionItems) ? llm.actionItems : local.actionItems,
          stats: local.stats,
          engine: llm.engine
        };
      }
    } catch (err) {
      console.warn('External LLM summary failed, falling back to built-in summarizer:', err.message);
    }
  }

  return local;
};
