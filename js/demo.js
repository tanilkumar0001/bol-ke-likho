// Sample visits, written the way Chrome's speech-to-text returns real clinic
// speech: Telugu or Hindi script mixed with English dental words. Used by
// "Play demo" so the full flow can be shown without a microphone.
// Names and phone numbers are made up.

export const DEMOS = {
  te: {
    title: 'Telugu + English: root canal visit',
    uiLang: 'te',
    checkin: 'నా పేరు Ramesh, 42 సంవత్సరాలు, phone number 90000 12345, కింద కుడి వైపు పన్ను నొప్పి 3 రోజుల నుండి',
    lines: [
      { speaker: 'patient', text: 'doctor garu, naaku kinda kudi vaipu pannu chala noppi ga undi, raatri ekkuva noppi, challani neellu taagite inka noppi', conf: 0.86 },
      { speaker: 'dentist', text: 'sare, chuddam. lower right six lo deep cavity undi, tender on percussion kuda undi', conf: 0.91 },
      { speaker: 'dentist', text: 'Dentyaan, photo lower right six', conf: 0.93 },
      { speaker: 'dentist', text: 'IOPA x ray teesukundam', conf: 0.9 },
      { speaker: 'patient', text: 'doctor garu naaku sugar undi, tablets vesukuntunna', conf: 0.82 },
      { speaker: 'dentist', text: 'x ray lo pulp involved, irreversible pulpitis with lower right six. RCT cheyyali, three sittings, tarvata crown', conf: 0.88 },
      { speaker: 'dentist', text: 'known diabetic patient. tablet Augmentin 625 twice a day five days, Zerodol P twice a day three days, Pan 40 once a day before food five days', conf: 0.84 },
      { speaker: 'dentist', text: 'warm salt water gargle cheyyandi, aa side namalakandi, complete the full course', conf: 0.87 },
      { speaker: 'dentist', text: 'Dentyaan, next visit one week', conf: 0.92 },
      { speaker: 'dentist', text: 'Dentyaan, stop visit', conf: 0.95 },
    ],
  },
  hi: {
    title: 'Hindi + English: abscess and extraction',
    uiLang: 'hi',
    checkin: 'मेरा नाम Sunita है, उम्र 35 साल, नंबर 91234 56780, ऊपर बाएं दांत में दर्द और सूजन है दो दिन से',
    lines: [
      { speaker: 'patient', text: 'doctor sahab, upar baayein daant mein bahut dard hai, sujan bhi hai, raat ko neend nahi aati', conf: 0.85 },
      { speaker: 'dentist', text: 'upper left seven mein abscess hai, pus aa raha hai, mobility bhi hai', conf: 0.55 },
      { speaker: 'dentist', text: 'Dentyaan, photo upper left seven', conf: 0.9 },
      { speaker: 'dentist', text: 'OPG karwa lete hain', conf: 0.9 },
      { speaker: 'patient', text: 'mujhe penicillin se allergy hai', conf: 0.88 },
      { speaker: 'dentist', text: 'tooth bachana mushkil hai, upper left seven extraction karna padega', conf: 0.86 },
      { speaker: 'dentist', text: 'penicillin allergy hai, so tablet Azithromycin 500 once a day three days, Metrogyl 400 teen baar paanch din, Dolo 650 SOS', conf: 0.83 },
      { speaker: 'dentist', text: 'garam namak paani se kulla karo, us side se mat chabana', conf: 0.86 },
      { speaker: 'dentist', text: 'Dentyaan, next visit after three days', conf: 0.91 },
      { speaker: 'dentist', text: 'Dentyaan, stop visit', conf: 0.94 },
    ],
  },
  en: {
    title: 'English: cleaning and filling',
    uiLang: 'en',
    checkin: 'My name is Arjun, 28 years, phone 98765 43210, sensitivity to cold water in upper right teeth for two weeks',
    lines: [
      { speaker: 'patient', text: 'I have sensitivity when I drink cold water, and my gums bleed while brushing', conf: 0.9 },
      { speaker: 'dentist', text: 'calculus and stains present, generalised gingivitis, bleeding gums', conf: 0.9 },
      { speaker: 'dentist', text: 'upper right five has a cavity, upper right six also small caries', conf: 0.89 },
      { speaker: 'dentist', text: 'Dentyaan, photo upper right five', conf: 0.92 },
      { speaker: 'dentist', text: 'we will do scaling today and composite filling on upper right five and upper right six', conf: 0.9 },
      { speaker: 'dentist', text: 'chlorhexidine mouthwash twice a day ten days, Sensodyne paste, brush twice daily with a soft brush', conf: 0.86 },
      { speaker: 'dentist', text: 'Dentyaan, next visit after two weeks', conf: 0.92 },
      { speaker: 'dentist', text: 'Dentyaan, stop visit', conf: 0.95 },
    ],
  },
};
