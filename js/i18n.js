// Interface text in Telugu, Hindi and English. The case sheet itself stays in
// English (the clinical record), the patient message is in the patient's language.

export const LANGS = {
  te: { label: 'తెలుగు', speech: 'te-IN' },
  hi: { label: 'हिंदी', speech: 'hi-IN' },
  en: { label: 'English', speech: 'en-IN' },
};

const S = {
  appTag: { en: 'Speak. The case sheet writes itself.', te: 'మాట్లాడండి. కేస్ షీట్ తయారవుతుంది.', hi: 'बोलिए। केस शीट अपने आप लिखी जाएगी।' },
  heroText: {
    en: 'The dentist talks to the patient the way they always do, in Telugu, Hindi or English. The case sheet, tooth chart and prescription fill themselves, and the patient gets the plan on WhatsApp in their own language.',
    te: 'డాక్టర్ ఎప్పటిలాగే పేషెంట్‌తో తెలుగు, హిందీ లేదా ఇంగ్లీష్‌లో మాట్లాడతారు. కేస్ షీట్, టూత్ చార్ట్, ప్రిస్క్రిప్షన్ వాటంతట అవే నిండుతాయి. పేషెంట్‌కి చికిత్స వివరాలు WhatsApp లో వారి భాషలోనే వస్తాయి.',
    hi: 'डॉक्टर हमेशा की तरह मरीज़ से तेलुगु, हिंदी या अंग्रेज़ी में बात करते हैं। केस शीट, टूथ चार्ट और प्रिस्क्रिप्शन अपने आप भर जाते हैं, और मरीज़ को इलाज की जानकारी WhatsApp पर उसकी अपनी भाषा में मिलती है।',
  },
  today: { en: "Today's patients", te: 'ఈరోజు పేషెంట్లు', hi: 'आज के मरीज़' },
  newPatient: { en: 'New patient: tap and speak', te: 'కొత్త పేషెంట్: నొక్కి మాట్లాడండి', hi: 'नया मरीज़: दबाएँ और बोलें' },
  playDemo: { en: 'Play a demo visit', te: 'డెమో విజిట్ చూడండి', hi: 'डेमो विज़िट देखें' },
  noPatients: { en: 'No patients yet. Tap the mic to check in the first one.', te: 'ఇంకా పేషెంట్లు లేరు. మైక్ నొక్కి మొదటి పేషెంట్‌ని చెక్-ఇన్ చేయండి.', hi: 'अभी कोई मरीज़ नहीं। पहले मरीज़ के लिए माइक दबाएँ।' },
  checkin: { en: 'Patient check-in', te: 'పేషెంట్ చెక్-ఇన్', hi: 'मरीज़ चेक-इन' },
  checkinAsk: {
    en: 'Please tell your name, age, phone number and what problem you have.',
    te: 'దయచేసి మీ పేరు, వయసు, ఫోన్ నంబర్, మీ సమస్య ఏమిటో చెప్పండి.',
    hi: 'कृपया अपना नाम, उम्र, फ़ोन नंबर और अपनी समस्या बताइए।',
  },
  handPhone: { en: 'Tap the mic and hand the phone to the patient.', te: 'మైక్ నొక్కి ఫోన్ పేషెంట్‌కి ఇవ్వండి.', hi: 'माइक दबाकर फ़ोन मरीज़ को दें।' },
  askAgain: {
    name: { en: 'Please tell your name.', te: 'దయచేసి మీ పేరు చెప్పండి.', hi: 'कृपया अपना नाम बताइए।' },
    age: { en: 'Please tell your age.', te: 'దయచేసి మీ వయసు చెప్పండి.', hi: 'कृपया अपनी उम्र बताइए।' },
    phone: { en: 'Please tell your 10 digit phone number.', te: 'దయచేసి మీ 10 అంకెల ఫోన్ నంబర్ చెప్పండి.', hi: 'कृपया अपना 10 अंकों का फ़ोन नंबर बताइए।' },
    complaint: { en: 'What problem do you have?', te: 'మీ సమస్య ఏమిటి?', hi: 'आपको क्या तकलीफ़ है?' },
  },
  correct: { en: 'Correct?', te: 'సరైనదేనా?', hi: 'सही है?' },
  years: { en: 'years', te: 'సంవత్సరాలు', hi: 'साल' },
  name: { en: 'Name', te: 'పేరు', hi: 'नाम' },
  age: { en: 'Age', te: 'వయసు', hi: 'उम्र' },
  phone: { en: 'Phone', te: 'ఫోన్', hi: 'फ़ोन' },
  complaint: { en: 'Chief complaint', te: 'ముఖ్య సమస్య', hi: 'मुख्य समस्या' },
  saveCheckin: { en: 'Save and start visit', te: 'సేవ్ చేసి విజిట్ ప్రారంభించండి', hi: 'सेव करें और विज़िट शुरू करें' },
  typeInstead: { en: 'Type instead', te: 'టైప్ చేయండి', hi: 'टाइप करें' },
  listening: { en: 'Listening…', te: 'వింటోంది…', hi: 'सुन रहा है…' },
  tapToSpeak: { en: 'Tap to speak', te: 'మాట్లాడటానికి నొక్కండి', hi: 'बोलने के लिए दबाएँ' },
  visit: { en: 'In the chair', te: 'చైర్‌లో', hi: 'चेयर में' },
  startVisit: { en: 'Start visit', te: 'విజిట్ ప్రారంభించండి', hi: 'विज़िट शुरू करें' },
  stopVisit: { en: 'Stop visit', te: 'విజిట్ ఆపండి', hi: 'विज़िट रोकें' },
  dentist: { en: 'Dentist', te: 'డాక్టర్', hi: 'डॉक्टर' },
  patient: { en: 'Patient', te: 'పేషెంట్', hi: 'मरीज़' },
  speaking: { en: 'Now speaking', te: 'ఇప్పుడు మాట్లాడుతున్నది', hi: 'अभी बोल रहे हैं' },
  commandsHint: {
    en: 'Say "Dentyaan, photo lower right six", "Dentyaan, next visit one week", "Dentyaan, stop visit".',
    te: '"Dentyaan, photo lower right six", "Dentyaan, next visit one week", "Dentyaan, stop visit" అని చెప్పండి.',
    hi: '"Dentyaan, photo lower right six", "Dentyaan, next visit one week", "Dentyaan, stop visit" बोलें।',
  },
  drill: { en: 'Drill noise: commands paused', te: 'డ్రిల్ శబ్దం: కమాండ్లు ఆగాయి', hi: 'ड्रिल की आवाज़: कमांड रुके हैं' },
  review: { en: 'Case sheet review', te: 'కేస్ షీట్ రివ్యూ', hi: 'केस शीट रिव्यू' },
  approve: { en: 'Approve case sheet', te: 'కేస్ షీట్ ఆమోదించండి', hi: 'केस शीट अप्रूव करें' },
  approved: { en: 'Approved', te: 'ఆమోదించారు', hi: 'अप्रूव्ड' },
  speakToEdit: { en: 'Speak to add or change (say "approve" when done)', te: 'జోడించడానికి మాట్లాడండి (పూర్తయ్యాక "approve" అనండి)', hi: 'जोड़ने के लिए बोलें (हो जाने पर "approve" बोलें)' },
  message: { en: 'Message to patient', te: 'పేషెంట్‌కి మెసేజ్', hi: 'मरीज़ को मैसेज' },
  play: { en: 'Play voice note', te: 'వాయిస్ నోట్ వినండి', hi: 'वॉइस नोट सुनें' },
  sendWa: { en: 'Send on WhatsApp', te: 'WhatsApp లో పంపండి', hi: 'WhatsApp पर भेजें' },
  reminder: { en: 'Reminder (sent 1 day before)', te: 'రిమైండర్ (1 రోజు ముందు)', hi: 'रिमाइंडर (1 दिन पहले)' },
  back: { en: 'Back', te: 'వెనక్కి', hi: 'वापस' },
  status: {
    checkedin: { en: 'Checked in', te: 'చెక్-ఇన్ అయ్యారు', hi: 'चेक-इन' },
    inchair: { en: 'In chair', te: 'చైర్‌లో', hi: 'चेयर में' },
    review: { en: 'Needs approval', te: 'ఆమోదం కావాలి', hi: 'अप्रूवल बाकी' },
    approved: { en: 'Approved', te: 'ఆమోదించారు', hi: 'अप्रूव्ड' },
    sent: { en: 'Message sent', te: 'మెసేజ్ పంపారు', hi: 'मैसेज भेजा' },
  },
  offline: { en: 'Saved, will process when online', te: 'సేవ్ అయింది, ఇంటర్నెట్ వచ్చాక ప్రాసెస్ అవుతుంది', hi: 'सेव हो गया, इंटरनेट आने पर प्रोसेस होगा' },
  unsupported: {
    en: 'Live speech needs Chrome (Android or desktop). Demo mode and typing work everywhere.',
    te: 'లైవ్ వాయిస్ కోసం Chrome (Android లేదా డెస్క్‌టాప్) కావాలి. డెమో, టైపింగ్ ఎక్కడైనా పనిచేస్తాయి.',
    hi: 'लाइव आवाज़ के लिए Chrome (Android या डेस्कटॉप) चाहिए। डेमो और टाइपिंग हर जगह चलते हैं।',
  },
};

let current = 'te';
export function setLang(l) { current = LANGS[l] ? l : 'en'; }
export function getLang() { return current; }

// t('checkinAsk') or t('askAgain.phone'); falls back to English.
export function t(key, lang = current) {
  const node = key.split('.').reduce((o, k) => (o ? o[k] : undefined), S);
  if (!node) return key;
  return node[lang] || node.en;
}
