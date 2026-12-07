export const OUT_OF_SCOPE_RESPONSE =
  "Sorry, I don't have answers for this question. Please select one of the suggested questions or ask about MailChat features.";

export const RESTRICTED_RESPONSE =
  'Sorry, I cannot answer questions about admin controls, confidential information, or restricted system details.';

const RESTRICTED_KEYWORDS = [
  'admin',
  'administrator',
  'admin dashboard',
  'admin panel',
  'admin route',
  'admin password',
  'admin credential',
  'manage users',
  'user roles',
  'permissions',
  'reports',
  'confidential',
  'secret',
  'credentials',
  'api key',
  'jwt',
  'database',
  'backend',
  'server',
  'env',
  'private key',
  'audit log',
  'user data',
  'other user',
  'someone else',
  'source code'
];

export const BASIC_QA = [
  {
    id: 'greeting',
    greetingOnly: true,
    phrases: [
      'hi',
      'hii',
      'hiii',
      'hello',
      'helo',
      'helloo',
      'hey',
      'heyy',
      'heyyy',
      'hola',
      'yo',
      'greetings',
      'hi there',
      'hello there',
      'hey there',
      'hi mailchat',
      'hello mailchat',
      'hey mailchat',
      'hi mailchat ai',
      'hello mailchat ai',
      'hey mailchat ai',
      'good day',
      'howdy',
      'namaste',
      'salam',
      'assalamu alaikum'
    ],
    answer:
      "Hi there! I'm MailChat AI. How can I help you with MailChat today? You can ask me about emails, chats, meetings, settings, or pick one of the suggested questions."
  },
  {
    id: 'good-morning',
    greetingOnly: true,
    phrases: ['good morning', 'morning'],
    answer: 'Good morning! How can I help you with MailChat today?'
  },
  {
    id: 'good-afternoon',
    greetingOnly: true,
    phrases: ['good afternoon', 'afternoon'],
    answer: 'Good afternoon! How can I help you with MailChat today?'
  },
  {
    id: 'good-evening',
    greetingOnly: true,
    phrases: ['good evening', 'evening'],
    answer: 'Good evening! How can I help you with MailChat today?'
  },
  {
    id: 'good-night',
    greetingOnly: true,
    phrases: ['good night', 'goodnight'],
    answer: "Good night! If you need anything in MailChat later, I'll be right here."
  },
  {
    id: 'how-are-you',
    phrases: [
      'how are you',
      'how are u',
      'how r u',
      'how are you doing',
      "how's it going",
      'how is it going',
      'how are things',
      'how do you do',
      "what's up",
      'what is up',
      'wassup',
      'sup'
    ],
    answer: "I'm doing great, thanks for asking! How can I help you with MailChat today?"
  },
  {
    id: 'who-are-you',
    phrases: [
      'who are you',
      'who r u',
      'what are you',
      'what is your name',
      "what's your name",
      'whats your name',
      'tell me about yourself',
      'introduce yourself'
    ],
    answer:
      "I'm MailChat AI, your built-in assistant for MailChat. I can answer questions about emails, real-time chats, video meetings, notifications, and account settings."
  },
  {
    id: 'are-you-bot',
    phrases: [
      'are you a bot',
      'are you an ai',
      'are you ai',
      'are you human',
      'are you real',
      'are you a robot'
    ],
    answer:
      "I'm MailChat AI, an automated assistant built to help you navigate MailChat features and troubleshoot common questions."
  },
  {
    id: 'what-can-you-do',
    phrases: [
      'what can you do',
      'how can you help',
      'how can you help me',
      'what do you do',
      'help',
      'help me',
      'i need help'
    ],
    answer:
      'I can help you use MailChat! Ask me about sending or organizing emails, real-time direct and group chats, starting or joining video meetings, managing notifications, 2FA, or troubleshooting common issues.'
  },
  {
    id: 'nice-to-meet-you',
    phrases: ['nice to meet you', 'glad to meet you', 'pleased to meet you'],
    answer: 'Nice to meet you too! How can I help you with MailChat today?'
  },
  {
    id: 'thanks',
    phrases: [
      'thanks',
      'thank you',
      'thank u',
      'thx',
      'ty',
      'thanks a lot',
      'thank you very much',
      'thank you so much',
      'appreciate it'
    ],
    answer: "You're welcome! Let me know if there's anything else I can help you with."
  },
  {
    id: 'acknowledgment',
    greetingOnly: true,
    phrases: [
      'ok',
      'okay',
      'k',
      'got it',
      'alright',
      'sure',
      'cool',
      'nice',
      'great',
      'awesome',
      'perfect',
      'sounds good',
      'understood'
    ],
    answer: 'Glad to hear that! Feel free to ask if you have any other questions about MailChat.'
  },
  {
    id: 'goodbye',
    phrases: [
      'bye',
      'goodbye',
      'good bye',
      'see you',
      'see ya',
      'cya',
      'later',
      'take care',
      'farewell',
      'talk to you later',
      'ttyl'
    ],
    answer: 'Goodbye! Have a great day, and reach out anytime if you need help with MailChat.'
  },
  {
    id: 'user-wellbeing',
    greetingOnly: true,
    phrases: [
      'i am fine',
      "i'm fine",
      'i am good',
      "i'm good",
      'doing good',
      'doing well',
      'all good',
      'pretty good',
      'not bad',
      'great thanks',
      'fine thanks'
    ],
    answer: "That's great to hear! What can I help you with in MailChat today?"
  },
  {
    id: 'bot-day',
    phrases: [
      'how is your day',
      "how's your day",
      'how was your day',
      'how have you been'
    ],
    answer:
      'My day is going wonderfully—ready to help you with MailChat anytime! What can I assist you with?'
  },
  {
    id: 'compliment',
    phrases: [
      'you are helpful',
      "you're helpful",
      'good job',
      'well done',
      'nice work',
      'you are awesome',
      "you're awesome",
      'love this',
      'great job',
      'smart bot'
    ],
    answer: "Thank you so much! I'm always here to help you get the most out of MailChat."
  },
  {
    id: 'apology',
    greetingOnly: true,
    phrases: ['sorry', 'my bad', 'apologies', 'oops', 'excuse me'],
    answer: 'No worries at all! How can I help you?'
  },
  {
    id: 'no-more-questions',
    greetingOnly: true,
    phrases: [
      'no',
      'nope',
      'nothing',
      'no thanks',
      'no thank you',
      'nothing else',
      'all set',
      "that's all",
      'thats all',
      "i'm all set"
    ],
    answer: 'Sounds good! Feel free to reach out whenever you have a question about MailChat.'
  },
  {
    id: 'yes-prompt',
    greetingOnly: true,
    phrases: ['yes', 'yeah', 'yep', 'yup', 'please', 'sure thing'],
    answer:
      'Great! Go ahead and type your question about MailChat, or pick one from the Suggested Questions below.'
  },
  {
    id: 'ask-question',
    phrases: [
      'i have a question',
      'can i ask a question',
      'can i ask you something',
      'can you help me',
      'need your help'
    ],
    answer:
      'Of course! Go ahead and ask your question about MailChat, or select one of the suggested questions below.'
  },
  {
    id: 'who-made-you',
    phrases: [
      'who made you',
      'who created you',
      'who built you',
      'what is mailchat ai'
    ],
    answer:
      "I'm MailChat AI, the built-in assistant for the MailChat platform, designed to help you with emails, chats, meetings, and account settings."
  },
  {
    id: 'language-support',
    phrases: [
      'what languages do you speak',
      'do you speak other languages',
      'which language',
      'language support'
    ],
    answer: 'I currently understand and reply in English. Feel free to ask me anything about MailChat!'
  },
  {
    id: 'joke',
    phrases: ['tell me a joke', 'joke', 'make me laugh', 'say something funny'],
    answer:
      'Why did the email go to therapy? Because it had too many attachments! 😄 Now, how can I help you with MailChat?'
  },
  {
    id: 'time-date',
    phrases: [
      'what time is it',
      'what is the time',
      'what is the date',
      'what day is it',
      "today's date"
    ],
    answer:
      "I don't have access to your live clock, so please check your device's clock. Let me know if you need help scheduling a meeting in MailChat!"
  }
];

export const HARDCODED_QA = [
  {
    id: 'what-is-mailchat',
    question: 'What is MailChat?',
    keywords: [
      'what is mailchat',
      'about mailchat',
      'mailchat app',
      'what does mailchat do',
      'overview',
      'features'
    ],
    answer:
      'MailChat is a unified team communication platform that combines smart email management, real-time direct & group chats, and built-in video meetings in one secure workspace.'
  },
  {
    id: 'login-password-problem',
    question: 'I forgot my password or cannot sign in',
    keywords: [
      'forgot password',
      'forgot my password',
      'reset password',
      'reset my password',
      'cannot sign in',
      'cant sign in',
      'login problem',
      'login failed',
      'invalid email',
      'invalid password',
      'google sign in',
      'popup blocked',
      'sign in issue',
      'login issue'
    ],
    answer:
      'Click "Forgot Password" in the sign-in modal to receive a password reset OTP by email and set a new password. If using Google Sign-In, make sure browser popups are allowed for MailChat. If you see "Too many failed attempts", wait a moment before retrying.'
  },
  {
    id: 'two-factor-auth',
    question: 'How do I enable or fix Two-Factor Authentication (2FA)?',
    keywords: [
      '2fa',
      'two-factor',
      'two factor',
      'authentication',
      'otp',
      'resend otp',
      'otp not received',
      'security settings',
      'enable 2fa',
      'disable 2fa'
    ],
    answer:
      'Open Dashboard → Settings → Security to enable or disable 2FA via OTP. During login, if your 2FA OTP does not arrive or expires, check your spam folder and use the "Resend OTP" option in the login modal.'
  },
  {
    id: 'profile-update',
    question: 'How do I update my profile name or account details?',
    keywords: [
      'update profile',
      'change name',
      'edit profile',
      'profile picture',
      'account details',
      'profile modal'
    ],
    answer:
      'In your User Dashboard, click your profile menu or avatar to open your profile settings, update your display name, and save your changes.'
  },
  {
    id: 'email-management',
    question: 'How do I send, reply, or organize emails?',
    keywords: [
      'send email',
      'manage email',
      'inbox',
      'drafts',
      'starred',
      'trash',
      'labels',
      'forward email',
      'reply email',
      'compose email',
      'mail module'
    ],
    answer:
      'Open the Inbox tab in your dashboard to compose, reply, or forward emails. You can organize messages across Inbox, Sent, Drafts, Starred, and Trash folders, and apply custom labels.'
  },
  {
    id: 'email-issues',
    question: 'My emails or attachments are not sending or loading',
    keywords: [
      'email not sending',
      'email failed',
      'attachment problem',
      'attachment not loading',
      'cannot attach',
      'cant attach',
      'missing email',
      'email not loading',
      'draft lost',
      'file preview'
    ],
    answer:
      'Verify the recipient email address is valid and your internet connection is active. If an attachment fails, check the file size/type and try re-uploading. For missing emails, check Drafts, Trash, or use the refresh button in Inbox.'
  },
  {
    id: 'universal-search',
    question: 'How do I find an old email, chat, or file?',
    keywords: [
      'search',
      'find email',
      'find message',
      'find file',
      'filter',
      'missing message',
      'search bar'
    ],
    answer:
      'Use the search bar in your dashboard to search across emails, chat messages, contacts, and shared attachments by keyword, sender, date, or folder.'
  },
  {
    id: 'realtime-chat',
    question: 'How does real-time chat work?',
    keywords: [
      'real-time chat',
      'realtime chat',
      'direct chat',
      'group chat',
      'typing indicator',
      'read receipt',
      'online status',
      'chats tab',
      'team chat'
    ],
    answer:
      'Go to the Chats tab in your dashboard to message teammates in real time. You can see live online status, typing indicators, and Sent/Delivered/Read receipts.'
  },
  {
    id: 'chat-delivery-problem',
    question: 'My chat messages are not delivering or updating live',
    keywords: [
      'message not sending',
      'chat not updating',
      'not receiving messages',
      'chat stuck',
      'offline',
      'socket',
      'reconnect',
      'delivery issue',
      'chat problem'
    ],
    answer:
      'Check your internet connection and refresh the page to reconnect real-time messaging. Also verify that the recipient is selected in the Chats tab; messages show Sent, Delivered, or Read status once synced.'
  },
  {
    id: 'chat-message-actions',
    question: 'Can I edit, delete, reply, or forward a chat message?',
    keywords: [
      'edit message',
      'delete message',
      'reply message',
      'forward message',
      'unsend',
      'wrong message'
    ],
    answer:
      'Yes! Hover or tap on a message in the Chats tab to access message actions—you can edit your sent messages, delete them, reply directly in thread, or forward them to another chat.'
  },
  {
    id: 'video-meetings',
    question: 'How do I start, schedule, or join a video meeting?',
    keywords: [
      'video meeting',
      'start meeting',
      'schedule meeting',
      'join meeting',
      'meet',
      'meeting code',
      'meeting link',
      'waiting room',
      'video call'
    ],
    answer:
      'Open the Meet tab in your dashboard to start an instant meeting, schedule one for later (with an optional waiting room), or join an existing meeting by entering its meeting code or link.'
  },
  {
    id: 'meeting-issues',
    question: 'I cannot join a meeting or my camera/mic is not working',
    keywords: [
      'cannot join meeting',
      'cant join meeting',
      'camera not working',
      'mic not working',
      'microphone',
      'audio not working',
      'video not working',
      'meeting ended',
      'invalid code',
      'meet problem'
    ],
    answer:
      'Double-check that the meeting code or link is valid and that the host has not ended the meeting. For camera or microphone issues, allow camera and mic permissions in your browser site settings and ensure no other app is locking the device.'
  },
  {
    id: 'notifications',
    question: 'How do I manage notifications?',
    keywords: [
      'notification',
      'notifications',
      'alert settings',
      'manage notifications'
    ],
    answer:
      'You can view all alerts in the Notifications tab and customize Email Notifications, Desktop Audio Alerts, and Browser Push Notifications in Dashboard → Settings.'
  },
  {
    id: 'notification-issues',
    question: 'I am not receiving push notifications or sound alerts',
    keywords: [
      'not receiving notifications',
      'no sound',
      'sound not working',
      'audio alert',
      'push notification blocked',
      'notifications not working',
      'silent'
    ],
    answer:
      'Go to Dashboard → Settings and ensure Desktop Audio Alerts and Push Notifications are toggled ON. If push notifications are blocked, click the lock icon in your browser address bar and set Notifications to "Allow".'
  },
  {
    id: 'theme-toggle',
    question: 'How do I switch between Light and Dark mode?',
    keywords: [
      'dark mode',
      'light mode',
      'theme',
      'switch theme',
      'appearance'
    ],
    answer:
      'Use the Sun/Moon theme toggle button in the top navigation bar or inside your dashboard to switch between Light mode and Dark mode. Your preference is saved automatically.'
  },
  {
    id: 'session-cookie-problem',
    question: 'Why did I get logged out or why are preferences resetting?',
    keywords: [
      'logged out',
      'session expired',
      'preferences reset',
      'cookie',
      'cookies',
      'stay signed in',
      'keep me logged in'
    ],
    answer:
      'MailChat stores your authentication session and preferences (such as theme and notification settings) in browser cookies. If you are logged out or settings reset, ensure browser cookies are enabled and not cleared automatically on exit.'
  },
  {
    id: 'create-account',
    question: 'How do I create a new MailChat account?',
    keywords: [
      'create account',
      'sign up',
      'signup',
      'register',
      'new account',
      'join mailchat'
    ],
    answer:
      'On the MailChat landing page, click Sign Up or Get Started to register with your name, email, and password, or sign up instantly using Google Sign-In.'
  },
  {
    id: 'drafts-recovery',
    question: 'Where do my unsent emails or drafts go?',
    keywords: [
      'where are drafts',
      'unsent email',
      'saved draft',
      'resume draft',
      'discard draft'
    ],
    answer:
      'Any email you save without sending is stored in the Drafts folder inside your Inbox module. Open Drafts anytime to continue editing, send, or discard it.'
  },
  {
    id: 'trash-recovery',
    question: 'How do I recover or permanently delete an email?',
    keywords: [
      'recover email',
      'restore email',
      'deleted email',
      'empty trash',
      'permanently delete',
      'trash folder'
    ],
    answer:
      'Open the Trash folder in your Mail module to view deleted emails. From there you can restore an email back to your Inbox or permanently delete it.'
  },
  {
    id: 'starred-emails',
    question: 'How do I bookmark or star important emails?',
    keywords: [
      'star email',
      'starred folder',
      'bookmark email',
      'important email',
      'favorite email'
    ],
    answer:
      'Click the star icon on any email in your Inbox or Sent list to mark it as important. You can view all starred conversations together in the Starred folder.'
  },
  {
    id: 'group-chats',
    question: 'How do I create or message in a group chat?',
    keywords: [
      'create group',
      'group chat',
      'add members',
      'team group',
      'group message'
    ],
    answer:
      'In the Chats tab, start a new group conversation by selecting multiple teammates. Everyone in the group can exchange real-time messages, replies, and shared files.'
  },
  {
    id: 'file-sharing-previews',
    question: 'What types of files can I share and preview?',
    keywords: [
      'file types',
      'share files',
      'preview file',
      'pdf',
      'image',
      'document',
      'spreadsheet',
      'media sharing'
    ],
    answer:
      'MailChat supports sharing documents, PDFs, spreadsheets, presentations, and images in both emails and chats, with built-in in-app previews so you can view files without downloading first.'
  },
  {
    id: 'invite-to-meeting',
    question: 'How do I invite teammates to a video meeting?',
    keywords: [
      'invite to meeting',
      'share meeting',
      'copy meeting link',
      'send meeting code',
      'invite teammate'
    ],
    answer:
      'In the Meet tab (or inside an active meeting), use the Share or Copy Link option to send the meeting code or URL directly to teammates.'
  },
  {
    id: 'meeting-waiting-room',
    question: 'Why am I stuck in a meeting waiting room?',
    keywords: [
      'stuck in waiting room',
      'waiting for host',
      'admit me',
      'host has not joined'
    ],
    answer:
      'If the meeting host enabled the Waiting Room option, participants must wait until the host admits them. Stay on the waiting screen and you will enter automatically once approved.'
  },
  {
    id: 'mobile-responsive',
    question: 'Can I use MailChat on mobile or tablet?',
    keywords: [
      'mobile',
      'tablet',
      'phone',
      'responsive',
      'small screen',
      'sidebar menu'
    ],
    answer:
      'Yes! MailChat is fully responsive on desktop, tablet, and mobile browsers. On smaller screens, use the top menu button to open the navigation sidebar.'
  },
  {
    id: 'policies-legal',
    question: 'Where can I read the Privacy Policy, Terms, or Cookie Policy?',
    keywords: [
      'privacy policy',
      'terms',
      'terms and conditions',
      'cookie policy',
      'legal'
    ],
    answer:
      'You can view MailChat’s Terms (/terms), Privacy Policy (/privacy), and Cookie Policy (/cookies) from the landing page footer or the cookie notice banner.'
  },
  {
    id: 'chat-reactions-emojis',
    question: 'How do I react to a chat message or use emojis?',
    keywords: [
      'react',
      'reaction',
      'emoji',
      'emojis',
      'emoji picker',
      'thumbs up'
    ],
    answer:
      'Hover or tap on any message in the Chats tab to pick an emoji reaction. You can also use the emoji picker in both the Chats message bar and the Mail compose/reply editor.'
  },
  {
    id: 'contacts-management',
    question: 'How do I search users, add contacts, or remove contacts?',
    keywords: [
      'add contact',
      'remove contact',
      'contacts',
      'find user',
      'search user',
      'start direct chat'
    ],
    answer:
      'In the Chats tab, use the user search bar to find teammates by name or email. You can start a direct chat right away and add or remove them from your Contacts list.'
  },
  {
    id: 'block-unblock-user',
    question: 'How do I block or unblock someone in Chat?',
    keywords: [
      'block user',
      'unblock user',
      'block someone',
      'unblock someone',
      'stop messages'
    ],
    answer:
      'Open the chat with that person in the Chats tab and choose Block User from the chat options menu. You can unblock them anytime from the same menu.'
  },
  {
    id: 'report-user',
    question: 'How do I report a user?',
    keywords: [
      'report user',
      'report someone',
      'report abuse',
      'flag user',
      'inappropriate'
    ],
    answer:
      'In the Chats tab, open the conversation options menu and select Report User to submit a report with details for review.'
  },
  {
    id: 'group-management',
    question: 'How do I rename a group, add/remove members, or leave a group?',
    keywords: [
      'rename group',
      'add member',
      'remove member',
      'leave group',
      'group settings',
      'exit group'
    ],
    answer:
      'Open the group chat in the Chats tab and click the group info/settings header. From there you can rename the group, add or remove members, or leave the group.'
  },
  {
    id: 'bulk-email-actions',
    question: 'How do I select multiple emails to mark as read, delete, or empty Trash?',
    keywords: [
      'select all emails',
      'mark as read',
      'bulk delete',
      'bulk restore',
      'empty trash',
      'multiple emails'
    ],
    answer:
      'Use the checkboxes next to emails (or Select All at the top of the list) in your Mail module to mark multiple emails as read, delete them, or restore them. Inside Trash, you can also click Empty Trash.'
  },
  {
    id: 'meeting-chat-polls',
    question: 'Can I send chat messages or create polls during a video meeting?',
    keywords: [
      'meeting chat',
      'in-meeting chat',
      'create poll',
      'vote poll',
      'close poll',
      'meeting poll'
    ],
    answer:
      'Yes! Inside an active video meeting room, open the side panel to send live meeting chat messages or create, vote in, and close polls with participants.'
  },
  {
    id: 'meeting-host-controls',
    question: 'How do I lock a meeting or end it for everyone?',
    keywords: [
      'lock meeting',
      'unlock meeting',
      'end meeting for all',
      'end for all',
      'host controls',
      'leave call'
    ],
    answer:
      'As the meeting host inside a Meet room, you can toggle Meeting Lock or Waiting Room to control new entries, or click End for All to close the meeting for every participant.'
  },
  {
    id: 'test-notification',
    question: 'How do I test if my notifications are working?',
    keywords: [
      'test notification',
      'test alert',
      'check notification',
      'send test'
    ],
    answer:
      'Go to Dashboard → Settings and click the Send Test Notification button to verify that your desktop push notifications and audio alerts are working properly.'
  },
  {
    id: 'mark-notifications-read',
    question: 'How do I mark all notifications as read?',
    keywords: [
      'mark all read',
      'clear notifications',
      'unread notifications',
      'notifications badge'
    ],
    answer:
      'Open the Notifications tab in your dashboard and click Mark All as Read to clear your unread notification badge.'
  },
  {
    id: 'logout-account',
    question: 'How do I log out or sign out of MailChat?',
    keywords: [
      'logout',
      'log out',
      'sign out',
      'signout',
      'exit account'
    ],
    answer:
      'Click your profile menu or avatar in the User Dashboard and select Log Out / Sign Out to safely end your current session.'
  },
  {
    id: 'screen-sharing',
    question: 'How do I share my screen in a video meeting?',
    keywords: [
      'share screen',
      'screen share',
      'screenshare',
      'present screen',
      'stop sharing'
    ],
    answer:
      'Inside an active Meet room, click the Share Screen button in the meeting controls bar to present your screen, window, or browser tab. Click it again to stop sharing.'
  },
  {
    id: 'security-privacy',
    question: 'Is MailChat secure and how is my account protected?',
    keywords: [
      'is mailchat safe',
      'is it secure',
      'security',
      'data protection',
      'account protection',
      'safe to use'
    ],
    answer:
      'MailChat protects your account with authenticated sessions, optional Two-Factor Authentication (2FA) via OTP, and user blocking/reporting controls. You can also review the Privacy Policy for full details.'
  }
];

// Lowercases text and strips extra punctuation/spaces for matching
function normalizeText(text) {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\bmail\s+chat\b/g, 'mailchat')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'am', 'was', 'were', 'be', 'been', 'being',
  'i', 'me', 'my', 'we', 'our', 'you', 'your', 'it', 'its', 'they', 'them',
  'how', 'what', 'why', 'where', 'when', 'who', 'which', 'can', 'could', 'would',
  'should', 'do', 'does', 'did', 'will', 'to', 'of', 'in', 'on', 'at', 'for',
  'from', 'by', 'with', 'about', 'into', 'or', 'and', 'but', 'if', 'not', 'no',
  'please', 'tell', 'explain', 'show', 'give', 'get', 'make', 'use', 'using',
  'there', 'here', 'this', 'that', 'these', 'those', 'any', 'some', 'have', 'has'
]);

const SYNONYM_MAP = {
  mail: 'email',
  mails: 'email',
  emails: 'email',
  emailing: 'email',
  inbox: 'email',
  compose: 'email',
  send: 'send',
  sending: 'send',
  sent: 'send',
  reply: 'reply',
  replies: 'reply',
  forward: 'forward',
  forwarding: 'forward',
  msg: 'message',
  msgs: 'message',
  messages: 'message',
  messaging: 'message',
  text: 'message',
  texting: 'message',
  dm: 'chat',
  chats: 'chat',
  chatting: 'chat',
  conversation: 'chat',
  conversations: 'chat',
  pic: 'file',
  pics: 'file',
  photo: 'file',
  photos: 'file',
  image: 'file',
  images: 'file',
  pdf: 'file',
  doc: 'file',
  docs: 'file',
  document: 'file',
  documents: 'file',
  spreadsheet: 'file',
  spreadsheets: 'file',
  attachment: 'attachment',
  attachments: 'attachment',
  attach: 'attachment',
  upload: 'attachment',
  files: 'file',
  call: 'meeting',
  calls: 'meeting',
  meet: 'meeting',
  meets: 'meeting',
  meetings: 'meeting',
  conference: 'meeting',
  cam: 'camera',
  webcam: 'camera',
  mic: 'microphone',
  audio: 'microphone',
  hear: 'microphone',
  voice: 'microphone',
  screen: 'screenshare',
  signin: 'login',
  login: 'login',
  log: 'login',
  logged: 'login',
  logout: 'logout',
  signout: 'logout',
  signup: 'signup',
  register: 'signup',
  registration: 'signup',
  passwd: 'password',
  pass: 'password',
  passwords: 'password',
  otp: 'otp',
  twofactor: '2fa',
  verification: '2fa',
  verify: '2fa',
  authenticate: '2fa',
  authentication: '2fa',
  alert: 'notification',
  alerts: 'notification',
  notify: 'notification',
  notifications: 'notification',
  sound: 'notification',
  ring: 'notification',
  bell: 'notification',
  dark: 'theme',
  light: 'theme',
  night: 'theme',
  appearance: 'theme',
  mode: 'theme',
  del: 'delete',
  deleted: 'delete',
  deleting: 'delete',
  remove: 'delete',
  erase: 'delete',
  bin: 'trash',
  restore: 'recover',
  recover: 'recover',
  drafts: 'draft',
  unsent: 'draft',
  starred: 'star',
  bookmark: 'star',
  favorite: 'star',
  groups: 'group',
  team: 'group',
  members: 'member',
  contacts: 'contact',
  friend: 'contact',
  friends: 'contact',
  people: 'contact',
  teammate: 'contact',
  teammates: 'contact',
  find: 'search',
  searching: 'search',
  filter: 'search',
  blocked: 'block',
  blocking: 'block',
  unblock: 'block',
  flag: 'report',
  abuse: 'report',
  spam: 'report',
  emojis: 'emoji',
  react: 'reaction',
  reactions: 'reaction',
  polls: 'poll',
  vote: 'poll',
  voting: 'poll',
  lock: 'lock',
  unlock: 'lock',
  mobile: 'mobile',
  phone: 'mobile',
  android: 'mobile',
  iphone: 'mobile',
  ios: 'mobile',
  tablet: 'mobile',
  responsive: 'mobile',
  cookies: 'cookie',
  policies: 'policy',
  terms: 'policy',
  privacy: 'policy',
  legal: 'policy',
  cant: 'problem',
  cannot: 'problem',
  unable: 'problem',
  failed: 'problem',
  failing: 'problem',
  error: 'problem',
  issue: 'problem',
  issues: 'problem',
  problems: 'problem',
  stuck: 'problem',
  broken: 'problem',
  working: 'problem',
  fix: 'problem',
  trouble: 'problem',
  profile: 'profile',
  name: 'profile',
  display: 'profile',
  account: 'account'
};

const GENERIC_TOKENS = new Set(['problem', 'account', 'send', 'delete', 'search']);

// Maps a word to its canonical synonym or singular form
function canonicalizeToken(word) {
  if (SYNONYM_MAP[word]) return SYNONYM_MAP[word];
  if (word.length > 4 && word.endsWith('s') && !word.endsWith('ss')) {
    const singular = word.slice(0, -1);
    return SYNONYM_MAP[singular] || singular;
  }
  return word;
}

// Splits input text into normalized, non-stopword tokens
function tokenize(text) {
  const normalized = normalizeText(text);
  if (!normalized) return [];
  return normalized
    .split(' ')
    .filter((w) => w && !STOP_WORDS.has(w))
    .map(canonicalizeToken);
}

// Checks if two words match with at most one typo or character difference
function isFuzzyTokenMatch(a, b) {
  if (a === b) return true;
  if (a.length < 4 || b.length < 4) return false;
  if (Math.abs(a.length - b.length) > 1) return false;
  let diffs = 0;
  if (a.length === b.length) {
    for (let i = 0; i < a.length; i += 1) {
      if (a[i] !== b[i]) diffs += 1;
      if (diffs > 1) return false;
    }
    return diffs === 1;
  }
  const [shorter, longer] = a.length < b.length ? [a, b] : [b, a];
  let i = 0;
  let j = 0;
  while (i < shorter.length && j < longer.length) {
    if (shorter[i] !== longer[j]) {
      diffs += 1;
      if (diffs > 1) return false;
      j += 1;
    } else {
      i += 1;
      j += 1;
    }
  }
  return true;
}

const INDEXED_BASIC_QA = BASIC_QA.map((item) => ({
  ...item,
  normalizedPhrases: item.phrases.map(normalizeText)
}));

const PRIORITY_CONVERSATIONAL_IDS = new Set([
  'how-are-you',
  'who-are-you',
  'are-you-bot',
  'nice-to-meet-you'
]);

// Checks if a normalized phrase appears as whole words inside text
function hasWholePhrase(text, phrase) {
  return (
    text === phrase ||
    text.startsWith(`${phrase} `) ||
    text.endsWith(` ${phrase}`) ||
    text.includes(` ${phrase} `)
  );
}

// Finds an exact match in the basic conversational Q&A list
function findExactBasicQa(normalized) {
  const collapsed = normalized.replace(/(.)\1{2,}/g, '$1$1');
  const tripleToSingleCollapsed = normalized.replace(/(.)\1{2,}/g, '$1');

  return INDEXED_BASIC_QA.find((item) =>
    item.normalizedPhrases.some(
      (phrase) =>
        phrase === normalized ||
        phrase === collapsed ||
        phrase === tripleToSingleCollapsed
    )
  );
}

// Finds a phrase match in the basic conversational Q&A list
function findPhraseBasicQa(normalized, onlyPriority = false) {
  return INDEXED_BASIC_QA.find((item) => {
    if (onlyPriority && !PRIORITY_CONVERSATIONAL_IDS.has(item.id)) {
      return false;
    }
    return item.normalizedPhrases.some((phrase) =>
      hasWholePhrase(normalized, phrase)
    );
  });
}

const INDEXED_QA = HARDCODED_QA.map((item) => {
  const tokens = new Set(tokenize(`${item.question} ${item.keywords.join(' ')}`));
  return { item, tokens: Array.from(tokens) };
});

// Matches user input against restricted topics, greetings, and MailChat FAQs
export function getChatbotReply(rawInput) {
  const normalized = normalizeText(rawInput);
  if (!normalized) {
    return { status: 'out_of_scope', text: OUT_OF_SCOPE_RESPONSE };
  }

  // 1. Block admin and confidential queries first
  const isRestricted = RESTRICTED_KEYWORDS.some((kw) =>
    normalized.includes(normalizeText(kw))
  );
  if (isRestricted) {
    return { status: 'restricted', text: RESTRICTED_RESPONSE };
  }

  // 2. Exact basic conversational match (greetings, thanks, goodbye, help, etc.)
  const exactBasicMatch = findExactBasicQa(normalized);
  if (exactBasicMatch) {
    return { status: 'matched', text: exactBasicMatch.answer };
  }

  // 3. Exact question match
  const exactMatch = HARDCODED_QA.find(
    (item) => normalizeText(item.question) === normalized
  );
  if (exactMatch) {
    return { status: 'matched', text: exactMatch.answer };
  }

  // 4. Priority conversational phrases (e.g. "hi, how are you?", "what is your name?")
  const priorityBasicMatch = findPhraseBasicQa(normalized, true);
  if (priorityBasicMatch) {
    return { status: 'matched', text: priorityBasicMatch.answer };
  }

  // 5. Phrase + token + fuzzy match against hardcoded application topics
  const userTokens = tokenize(rawInput);
  let bestMatch = null;
  let bestScore = 0;

  for (const { item, tokens: itemTokens } of INDEXED_QA) {
    let score = 0;

    for (const kw of item.keywords) {
      const normalizedKw = normalizeText(kw);
      if (normalized.includes(normalizedKw)) {
        score += normalizedKw.split(' ').length * 4;
      }
    }

    let matchedSpecificToken = false;
    for (const uTok of userTokens) {
      if (itemTokens.includes(uTok)) {
        const weight = GENERIC_TOKENS.has(uTok) ? 1 : 3;
        score += weight;
        if (!GENERIC_TOKENS.has(uTok)) matchedSpecificToken = true;
      } else if (itemTokens.some((iTok) => isFuzzyTokenMatch(uTok, iTok))) {
        score += 2;
        matchedSpecificToken = true;
      }
    }

    if ((score >= 4 || matchedSpecificToken) && score > bestScore) {
      bestScore = score;
      bestMatch = item;
    }
  }

  if (bestScore >= 2 && bestMatch) {
    return { status: 'matched', text: bestMatch.answer };
  }

  // 6. Fallback basic conversational phrase match (e.g. "hi friend", "thanks a ton")
  const fallbackBasicMatch = findPhraseBasicQa(normalized, false);
  if (fallbackBasicMatch) {
    return { status: 'matched', text: fallbackBasicMatch.answer };
  }

  return { status: 'out_of_scope', text: OUT_OF_SCOPE_RESPONSE };
}
