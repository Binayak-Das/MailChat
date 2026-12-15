
const HIGH_RISK_PHRASES = [
  'lottery',
  'jackpot',
  'sweepstakes',
  'lucky draw',
  'lucky winner',
  'bumper prize',
  'prize money',
  'cash prize',
  'winning amount',
  'you have won',
  'you won',
  "you've won",
  'claim your prize',
  'claim your reward',
  'claim prize',
  'congratulations! you won',
  'nigerian prince',
  'wire transfer immediately',
  'verify your bank account',
  'bank account details',
  'urgent: account suspended',
  'click here immediately',
  '100% free money',
  'free money',
  'free iphone',
  'act now or lose',
  'crypto giveaway',
  'double your bitcoin',
  'double your money',
  'send your password',
  'share your otp',
  'social security number required',
  'inheritance fund',
  'unclaimed funds'
];

const HIGH_RISK_PATTERNS = [
  {
    regex: /\b(win|won|claim|prize|bonus|reward|jackpot|lottery|cash)\b.{0,40}\b(\d[\d,.]*\s*(lacs?|lakhs?|crores?|cr|million|billion|k|usd|inr|rs\.?)|(\$|₹|€|£)\s*\d[\d,.]*)/i,
    reason: 'Suspicious prize/cash winning claim'
  },
  {
    regex: /\b(\d[\d,.]*\s*(lacs?|lakhs?|crores?)|(\$|₹|€|£)\s*\d[\d,.]*).{0,40}\b(win|won|prize|lottery|jackpot|claim|reward|free)\b/i,
    reason: 'Suspicious monetary offer'
  }
];

const MEDIUM_RISK_KEYWORDS = [
  'guaranteed income',
  'make money fast',
  'work from home $',
  'no credit check',
  'risk-free trial',
  'limited time offer',
  'unsubscribe here',
  'winner selected',
  'cash bonus',
  'instant approval',
  'miracle cure',
  'congratulations',
  'redeem now',
  'loan approved',
  'exclusive cash',
  'urgent action required'
];

export const detectSpam = ({ subject = '', body = '' } = {}) => {
  const cleanSubject = String(subject || '').trim();
  const cleanBody = String(body || '').trim();
  const combined = `${cleanSubject} ${cleanBody}`.toLowerCase();

  let score = 0;
  const reasons = [];

  for (const phrase of HIGH_RISK_PHRASES) {
    if (combined.includes(phrase)) {
      score += 2;
      reasons.push(`Spam keyword detected ("${phrase}")`);
      break;
    }
  }

  for (const { regex, reason } of HIGH_RISK_PATTERNS) {
    if (regex.test(combined)) {
      score += 2;
      if (!reasons.includes(reason)) {
        reasons.push(reason);
      }
      break;
    }
  }

  let mediumHits = 0;
  for (const kw of MEDIUM_RISK_KEYWORDS) {
    if (combined.includes(kw)) {
      mediumHits += 1;
    }
  }
  if (mediumHits >= 2) {
    score += 2;
    reasons.push('Multiple promotional/spam keywords detected');
  } else if (mediumHits === 1) {
    score += 1;
  }

  // Excessive exclamation marks (e.g. 4+ consecutive or 8+ total)
  if (/!{4,}/.test(cleanSubject) || (combined.match(/!/g) || []).length >= 8) {
    score += 1;
    reasons.push('Excessive punctuation');
  }

  // Mostly uppercase subject (at least 12 letters and >85% uppercase)
  const letters = cleanSubject.replace(/[^a-zA-Z]/g, '');
  if (letters.length >= 12) {
    const upperCount = (letters.match(/[A-Z]/g) || []).length;
    if (upperCount / letters.length >= 0.85) {
      score += 1;
      reasons.push('Excessive uppercase in subject');
    }
  }

  // Multiple suspicious external links
  const urlMatches = combined.match(/https?:\/\/[^\s]+/g) || [];
  if (urlMatches.length >= 5) {
    score += 1;
    reasons.push('High density of external links');
  }

  const isSpam = score >= 2;
  return {
    isSpam,
    score,
    reason: isSpam ? reasons.join('; ') : ''
  };
};
