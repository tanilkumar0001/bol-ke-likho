// Common medicines in Indian dental practice.
// `names` are what a dentist may say (generic, brand, or how speech-to-text
// tends to spell it). `dose` is the usual adult strength used when none is said.
export const DRUGS = [
  { id: 'amox', label: 'Amoxicillin', dose: '500 mg', names: ['amoxicillin', 'amoxycillin', 'amox', 'mox', 'novamox', 'amoxil'] },
  { id: 'amoxclav', label: 'Amoxicillin + Clavulanic acid', dose: '625 mg', names: ['augmentin', 'amoxyclav', 'amoxiclav', 'amox clav', 'clavam', 'moxclav', 'mox clav'] },
  { id: 'metro', label: 'Metronidazole', dose: '400 mg', names: ['metronidazole', 'metrogyl', 'flagyl', 'metro'] },
  { id: 'orni', label: 'Ornidazole', dose: '500 mg', names: ['ornidazole', 'ornof'] },
  { id: 'azithro', label: 'Azithromycin', dose: '500 mg', names: ['azithromycin', 'azithral', 'azee', 'azithro'] },
  { id: 'clinda', label: 'Clindamycin', dose: '300 mg', names: ['clindamycin', 'dalacin', 'clinda'] },
  { id: 'cefixime', label: 'Cefixime', dose: '200 mg', names: ['cefixime', 'taxim o', 'zifi'] },
  { id: 'ibu', label: 'Ibuprofen', dose: '400 mg', names: ['ibuprofen', 'brufen', 'ibugesic'] },
  { id: 'ibupcm', label: 'Ibuprofen + Paracetamol', dose: '400/325 mg', names: ['combiflam', 'ibuprofen paracetamol'] },
  { id: 'pcm', label: 'Paracetamol', dose: '650 mg', names: ['paracetamol', 'dolo', 'dolo 650', 'calpol', 'crocin', 'pcm'] },
  { id: 'aceclo', label: 'Aceclofenac + Paracetamol', dose: '100/325 mg', names: ['zerodol p', 'zerodol', 'aceclofenac', 'hifenac p', 'aceclofenac paracetamol'] },
  { id: 'diclo', label: 'Diclofenac', dose: '50 mg', names: ['diclofenac', 'voveran', 'diclo'] },
  { id: 'ketorolac', label: 'Ketorolac', dose: '10 mg', names: ['ketorolac', 'ketorol', 'ketorol dt', 'toradol'] },
  { id: 'panto', label: 'Pantoprazole', dose: '40 mg', names: ['pantoprazole', 'pan 40', 'pantop', 'pan d', 'pan'] },
  { id: 'rabe', label: 'Rabeprazole', dose: '20 mg', names: ['rabeprazole', 'rablet', 'razo'] },
  { id: 'chx', label: 'Chlorhexidine 0.2% mouthwash', dose: '10 ml', names: ['chlorhexidine', 'hexidine', 'clohex', 'mouthwash', 'mouth wash'] },
  { id: 'benz', label: 'Benzocaine gel', dose: 'topical', names: ['benzocaine', 'mucopain', 'orajel'] },
  { id: 'sensodyne', label: 'Desensitising toothpaste', dose: 'topical', names: ['sensodyne', 'senquel', 'desensitising paste', 'desensitizing paste', 'sensitive toothpaste'] },
  { id: 'vitc', label: 'Vitamin C', dose: '500 mg', names: ['vitamin c', 'limcee', 'celin'] },
];

// Levenshtein distance, used for "did you mean" suggestions on medicine names.
export function editDistance(a, b) {
  a = a.toLowerCase(); b = b.toLowerCase();
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

// The three closest medicines to an unknown spoken word.
export function closestDrugs(word, k = 3) {
  const scored = DRUGS.map(d => ({
    drug: d,
    score: Math.min(...d.names.map(n => editDistance(word, n) / Math.max(n.length, word.length))),
  }));
  scored.sort((x, y) => x.score - y.score);
  return scored.slice(0, k).map(s => s.drug);
}
