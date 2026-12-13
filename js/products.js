// Pas à Pas catalogue. Facts confirmed by Olivier on 14/10/2026: 11 products,
// 56 modules and 7 level checks from A0 to B1; 28/10/2026: B2 and C1 in stock (6 products,
// 32 modules, 4 level checks), same prices as B1. Prices are set in both currencies
// (they are not converted). Never add a module title, product or price that is not confirmed.

const LEVELS = [
  { code: "A0", name: "Introduction", hue: 190, status: "open" },
  { code: "A1", name: "Beginner 1", hue: 210, status: "open" },
  { code: "A2", name: "Beginner 2", hue: 228, status: "open" },
  { code: "B1", name: "Intermediate 1", hue: 248, status: "open" },
  { code: "B2", name: "Intermediate 2", hue: 272, status: "open" },
  { code: "C1", name: "Advanced 1", hue: 330, status: "open" },
  { code: "C2", name: "Advanced 2", hue: 350, status: "open" },
];

const LEVEL_INTRO = {
  A0: "From the alphabet to your first conversation, with every instruction in English.",
  A1: "From single sentences to real conversations. Instructions switch to French, but grammar is still explained in English.",
  A2: "The level where you stop translating in your head.",
  B1: "The level where French starts to feel like your own, with objectives and section introductions in French too.",
  B2: "The level where you argue, persuade and read the press without a dictionary. It is the level French universities ask for.",
  C1: "The level where you choose your words for effect, in a meeting, a report or a debate, and French stops holding you back.",
  C2: "The level of the press, the classics and the jury: French as precise and as supple as an educated native speaker's.",
};

// kind: "part" (8 modules + level check), "level" (both parts), "method" (everything).
// ready: false = not deliverable yet. With preorder: true it can be pre-ordered: paid now,
// sent as soon as it is ready, cancellable with a full refund until then (policies, 2-3).
// Without preorder it is shown as "In preparation" and cannot be bought.
// Olivier, 15/10/2026: the products without their illustrations wait for them (A1 Part 2,
// A2, B1, and the packs that contain them); 16/10/2026: they open to pre-order. Set ready
// back to true (or remove it) as each one is illustrated.
// 25/10/2026: B1 and the Complete Method are illustrated and in stock on the server: on sale.
// 28/10/2026: B2 and C1 in stock (stock-prive/b2-*, c1-*): on sale. 30/10/2026: C2 too, same prices. Their module titles appear
// once the workshop export (catalogue.json) includes them: tools/importer_catalogue.py.
const PRODUCTS = [
  { id: "a0-complete", level: "A0", kind: "level", name: "French Introduction (A0)", contents: "8 modules + progress test", usd: 19, xaf: 10400,
    desc: "Start French from zero and reach your first conversation in eight modules. You'll learn to introduce yourself, use numbers, describe people and places, ask questions, use the present tense, tell the time, order in a café and talk about your day. The classic traps for English speakers are explained the moment they come up, from tu and vous to silent endings and je suis Paul versus je m'appelle Paul. A final progress test tells you whether you're ready for A1 or should review first." },
  { id: "a1-part1", level: "A1", kind: "part", part: 1, name: "French Beginner 1 (A1) — Part 1", contents: "Modules 1–8 + progress test", usd: 29, xaf: 15900,
    desc: "The first half of A1, where you move from single sentences to real conversations. You'll talk about the past with the passé composé, make plans, give opinions and preferences, shop and talk about quantities, give directions, and describe your home and daily routine. A progress test at the end prepares you for Part 2." },
  { id: "a1-part2", level: "A1", kind: "part", part: 2, name: "French Beginner 1 (A1) — Part 2", contents: "Modules 9–16 + progress test", usd: 29, xaf: 15900,
    desc: "The second half of A1, where your French starts to sound natural. You'll cover reflexive verbs, the imperative, comparisons, weather and seasons, health and the body, travel and transport, and the pronouns that save you from repeating nouns. The A1 progress test at the end shows whether you're ready for A2." },
  { id: "a1-complete", level: "A1", kind: "level", name: "French Beginner 1 (A1) — Full Level", contents: "Parts 1 and 2 · 16 modules + 2 progress tests", usd: 49, xaf: 26900,
    desc: "Both halves of A1 in one purchase, for less than buying them separately. Sixteen modules and two progress tests take you from your first past tense to the pronouns that make you sound less like a textbook." },
  { id: "a2-part1", level: "A2", kind: "part", part: 1, name: "French Beginner 2 (A2) — Part 1", contents: "Modules 1–8 + progress test", usd: 29, xaf: 15900,
    desc: "The first half of A2 covers past participle agreement, double pronouns, the plus-que-parfait, qui and que, où and dont, si + imparfait, and the subjunctive, from how to form it to when to use it. A progress test at the end prepares you for Part 2." },
  { id: "a2-part2", level: "A2", kind: "part", part: 2, name: "French Beginner 2 (A2) — Part 2", contents: "Modules 9–16 + progress test", usd: 29, xaf: 15900,
    desc: "The second half of A2 covers the gérondif, demonstratives and possessives, cause and consequence, purpose and opposition, reported speech in the present and the past, the passive voice and the futur antérieur. It finishes with the A2 progress test." },
  { id: "a2-complete", level: "A2", kind: "level", name: "French Beginner 2 (A2) — Full Level", contents: "Parts 1 and 2 · 16 modules + 2 progress tests", usd: 49, xaf: 26900,
    desc: "The full A2 level in one purchase: sixteen modules and two progress tests, for less than buying the two parts separately." },
  { id: "b1-part1", level: "B1", kind: "part", part: 1, name: "French Intermediate 1 (B1) — Part 1", contents: "Modules 1–8 + progress test", usd: 29, xaf: 15900,
    desc: "The first half of B1 covers compound relative pronouns, the past conditional, the past subjunctive, the present participle, se faire + infinitive, emphasis, indefinites, and the passé simple for reading. From B1, objectives and section introductions are in French too, and the page \"Ce qui change au B1\" walks you through the switch." },
  { id: "b1-part2", level: "B1", kind: "part", part: 2, name: "French Intermediate 1 (B1) — Part 2", contents: "Modules 9–16 + progress test", usd: 29, xaf: 15900,
    desc: "The second half of B1 teaches you to make a case and express shades of meaning. It covers concession and opposition, hypotheses, formal and informal registers, professional writing, debating an idea, and the linking words that hold a long answer together. It ends with the B1 progress test. B1 is the level most exams and employers ask for." },
  { id: "b1-complete", level: "B1", kind: "level", name: "French Intermediate 1 (B1) — Full Level", contents: "Parts 1 and 2 · 16 modules + 2 progress tests", usd: 49, xaf: 26900,
    desc: "The full B1 level in one purchase: sixteen modules and two progress tests, for less than buying the two parts separately. This is the level that lets you work, study and debate in French." },
  { id: "b2-part1", level: "B2", kind: "part", part: 1, name: "French Intermediate 2 (B2) — Part 1", contents: "Modules 1–8 + progress test", usd: 29, xaf: 15900,
    desc: "The first half of B2, where your French gains finesse. You'll express concession, consequence and purpose, master the agreements that still catch advanced learners, recognise the stylistic inversion and the imperfect subjunctive of written French, refer back to an idea without repeating it, hold a long sentence together, and use the preposition each verb demands. Every module comes as a book, an online edition, a one-page memo and two audio tracks (a dialogue and a dictation). A progress test with a self-assessment prepares you for Part 2." },
  { id: "b2-part2", level: "B2", kind: "part", part: 2, name: "French Intermediate 2 (B2) — Part 2", contents: "Modules 9–16 + progress test", usd: 29, xaf: 15900,
    desc: "The second half of B2 gives you the tools of a real argument. It covers reported speech in the past, cause and opposition, nuanced hypotheses, complex negation, articles and determiners, word formation, and how to build an argument from start to finish. It ends with the B2 progress test and its self-assessment. B2 is the level French universities ask for, and the one the DELF B2 certifies." },
  { id: "b2-complete", level: "B2", kind: "level", name: "French Intermediate 2 (B2) — Full Level", contents: "Parts 1 and 2 · 16 modules + 2 progress tests", usd: 49, xaf: 26900,
    desc: "The full B2 level in one purchase: sixteen modules and two progress tests, for less than buying the two parts separately. This is the level for studying at a French-speaking university and working in French every day." },
  { id: "c1-part1", level: "C1", kind: "part", part: 1, name: "French Advanced 1 (C1) — Part 1", contents: "Modules 1–8 + progress test", usd: 29, xaf: 15900,
    desc: "The first half of C1, for learners who already speak with ease and now want style. It covers the subjunctive in relative clauses, literary narrative, hedging a claim, putting an idea in the spotlight, compound relative pronouns, -ant forms and the agreement of pronominal verbs, the impersonal voice, and the synthesis of several documents into one text. A progress test with a self-assessment prepares you for Part 2." },
  { id: "c1-part2", level: "C1", kind: "part", part: 2, name: "French Advanced 1 (C1) — Part 2", contents: "Modules 9–16 + progress test", usd: 29, xaf: 15900,
    desc: "The second half of C1 is about precision and the DALF C1. It covers expressing time, switching between registers, fixed expressions, punctuation, text cohesion and finding the right word, then ends with two modules on the DALF C1 itself: the argued essay and the oral exam in front of the jury. The C1 progress test and its self-assessment close the level." },
  { id: "c1-complete", level: "C1", kind: "level", name: "French Advanced 1 (C1) — Full Level", contents: "Parts 1 and 2 · 16 modules + 2 progress tests", usd: 49, xaf: 26900,
    desc: "The full C1 level in one purchase: sixteen modules and two progress tests, for less than buying the two parts separately. This is the level of the DALF C1, for university study, demanding jobs and a French that no longer holds you back." },
  { id: "c2-part1", level: "C2", kind: "part", part: 1, name: "French Advanced 2 (C2) — Part 1", contents: "Modules 1–8 + progress test", usd: 29, xaf: 15900,
    desc: "The first half of C2, the French of books, speeches and the press. It covers the tenses of formal writing, including the imperfect subjunctive, hypotheses in a literary register, reading between the lines, shades of meaning, figures of speech, the vocabulary of classic texts and contracts, and the varieties of French across the French-speaking world, then ends with the DALF C2 oral exam. A progress test with a self-assessment prepares you for Part 2." },
  { id: "c2-part2", level: "C2", kind: "part", part: 2, name: "French Advanced 2 (C2) — Part 2", contents: "Modules 9–16 + progress test", usd: 29, xaf: 15900,
    desc: "The second half of C2 is about writing like a professional. It covers the news article, editorials and opinion pieces, the report, the speech, the critical review, condensing and rephrasing a text, and the style of good prose, then ends with the DALF C2 written exam. The C2 progress test and its self-assessment close the level, and the course." },
  { id: "c2-complete", level: "C2", kind: "level", name: "French Advanced 2 (C2) — Full Level", contents: "Parts 1 and 2 · 16 modules + 2 progress tests", usd: 49, xaf: 26900,
    desc: "The full C2 level in one purchase: sixteen modules and two progress tests, for less than buying the two parts separately. This is the level of the DALF C2, the highest French-language diploma." },
  // The Foundations Method (id complete-method), A0 to B1 in files to keep (Olivier, 28/10/2026; renamed 30/10/2026
  // so it isn't confused with the Complete Method Online, A0 to C2).
  { id: "complete-method", level: "A0–B1", kind: "method", includes: ["a0-complete", "a1-complete", "a2-complete", "b1-complete"], name: "Pas à Pas — The Foundations Method (Introduction to Intermediate)", contents: "56 modules + 7 progress tests", usd: 129, xaf: 70800,
    desc: "Everything in one place: 56 modules and 7 progress tests, from the alphabet to defending your point of view in French. All four levels follow one method, with the same characters and the same way of explaining, so you never have to adjust to a new approach halfway through. The files are yours to keep, updates included." },
  // The Complete Method Online (Olivier, 30/10/2026): A0 to C2, read online only, lifetime access. The server
  // delivers the online editions of these levels (noms.EN_LIGNE in the workshop): no files to download.
  { id: "complete-online", level: "A0–C2", kind: "method", online: true, includes: ["a0-complete", "a1-complete", "a2-complete", "b1-complete", "b2-complete", "c1-complete", "c2-complete"], name: "Pas à Pas — The Complete Method Online (Introduction to Advanced)", contents: "104 modules + 13 progress tests · read online · lifetime access", usd: 249, xaf: 136800,
    desc: "All seven levels, from your first word to C2, in your browser: 104 modules with their recordings, 13 progress tests with timed self-assessments, and a certificate of study for each module you complete. Your access never expires, so you can go at your own pace, for years. The course is read online only: there are no files to download or print." },
];

// Exam packs: series of 6 complete papers produced by the workshop (delf.py, tcf.py, series.py),
// delivered by livrer.py. The format shown on each card comes from js/exam-formats.js, written
// by the workshop from its norm (delf.py --site), never typed here. ready: false until the
// workshop has produced a series; until then the packs are pre-ordered. DALF C1 and C2 have
// a price since 02/12/2026 (8 packs each). TEF Canada (also valid for the TEF Québec), TEF Études and
// TEF IRN since 05/12/2026 (2 packs each, tef.py; format: js/exam-formats.js « tef »).
// packs: the number of packs on sale (series on the server, paquets.py: « tcf-… PRÊT · N pack(s) »),
// shown on the card; without it the card says « at least 5 ».
const DELF_DESC = (lvl) => `Six complete ${lvl} practice tests in the current official format, with no task repeated across them. Each one covers listening, reading, writing and speaking. You also get a marking guide with the answers, transcripts and scoring grids, and a timed online version that works just like the real exam. Each section has its own timer, each recording plays only as many times as it would on the day, and your listening and reading are scored out of 25 when you finish.`;
// DALF (Olivier, 02/12/2026 : 8 packs C1 et C2 produits, au prix du TCF) : leurs épreuves diffèrent du DELF.
const DALF_C1_DESC = "Six complete DALF C1 practice tests in the current official format, with no task repeated across them. Each one covers listening (a long interview or lecture and short news items), reading, writing (a synthesis of documents and an argued essay) and speaking (a presentation and a discussion). You also get a marking guide with the answers, transcripts and scoring grids, and a timed online version that works just like the real exam. Each section has its own timer, each recording plays only as many times as it would on the day, and you finish with a mark out of 100 and the pass threshold.";
const DALF_C2_DESC = "Six complete DALF C2 practice tests in the current official format, with no task repeated across them. Each one has the two DALF C2 papers: listening and speaking (a report on recorded documents, an argued presentation and a debate) and reading and writing (a structured text of at least 700 words from a file of documents). You also get a marking guide with the transcripts, the expected points and the scoring grids, and a timed online version that works just like the real exam, with a mark out of 100 and the pass threshold.";
const EXAM_PACKS = [
  { id: "delf-a1", kind: "exam", packs: 3, level: "DELF", exam: "DELF A1", format: ["delf", "A1"], name: "DELF A1 — 6 Practice Tests", contents: "6 complete tests · all four skills · revision guide · audio included", usd: 19, xaf: 10400, desc: DELF_DESC("DELF A1") },
  { id: "delf-a2", kind: "exam", packs: 3, level: "DELF", exam: "DELF A2", format: ["delf", "A2"], name: "DELF A2 — 6 Practice Tests", contents: "6 complete tests · all four skills · revision guide · audio included", usd: 19, xaf: 10400, desc: DELF_DESC("DELF A2") },
  { id: "delf-b1", kind: "exam", packs: 5, level: "DELF", exam: "DELF B1", format: ["delf", "B1"], name: "DELF B1 — 6 Practice Tests", contents: "6 complete tests · all four skills · revision guide · audio included", usd: 25, xaf: 13700, desc: DELF_DESC("DELF B1") },
  { id: "delf-b2", kind: "exam", packs: 5, level: "DELF", exam: "DELF B2", format: ["delf", "B2"], name: "DELF B2 — 6 Practice Tests", contents: "6 complete tests · all four skills · revision guide · audio included", usd: 25, xaf: 13700, desc: DELF_DESC("DELF B2") },
  { id: "dalf-c1", kind: "exam", packs: 8, level: "DALF", exam: "DALF C1", format: ["dalf", "C1"], name: "DALF C1 — 6 Practice Tests", contents: "6 complete tests · all four skills · revision guide · audio included", usd: 29, xaf: 15900, desc: DALF_C1_DESC },
  { id: "dalf-c2", kind: "exam", packs: 8, level: "DALF", exam: "DALF C2", format: ["dalf", "C2"], name: "DALF C2 — 6 Practice Tests", contents: "6 complete tests · both papers · revision guide · audio included", usd: 29, xaf: 15900, desc: DALF_C2_DESC },
  { id: "tcf-canada", kind: "exam", packs: 5, level: "TCF", exam: "TCF Canada", format: ["tcf", "tcf-canada"], name: "TCF Canada — 6 Practice Tests", contents: "6 complete tests, A1 to C2 · all four skills · revision guide · audio included", usd: 29, xaf: 15900,
    desc: "Six complete TCF Canada practice tests in the official format, with no question repeated across them. Each test has 39 listening and 39 reading questions that rise from A1 to C2, plus the three writing tasks and the three speaking tasks. You get a marking guide showing the level of every question, and a timed online version that works like the real test. When you finish, it counts your correct answers level by level and gives you an NCLC estimate." },
  { id: "tcf-quebec", kind: "exam", packs: 6, level: "TCF", exam: "TCF Québec", format: ["tcf", "tcf-quebec"], name: "TCF Québec — 6 Practice Tests", contents: "6 complete tests, A1 to C2 · all four skills · revision guide · audio included", usd: 29, xaf: 15900,
    desc: "Six complete TCF Québec practice tests in the official format, with no question repeated across them. Each test has 29 listening and 29 reading questions that rise from A1 to C2, plus the three writing tasks and the three speaking tasks. You get a marking guide showing the level of every question, and a timed online version that works like the real test. When you finish, it counts your correct answers level by level." },
  { id: "tcf-tp", kind: "exam", packs: 6, level: "TCF", exam: "TCF tout public", format: ["tcf", "tcf-tp"], name: "TCF tout public — 6 Practice Tests", contents: "6 complete tests, A1 to C2 · five sections · revision guide · audio included", usd: 29, xaf: 15900,
    desc: "Six complete TCF tout public practice tests in the official format, with no question repeated across them. Each test has 29 listening, 18 language structure and 29 reading questions that rise from A1 to C2, plus the optional writing and speaking tasks. You get a marking guide showing the level of every question, and a timed online version that works like the real test. When you finish, it counts your correct answers level by level." },
  { id: "tcf-dap", kind: "exam", packs: 6, level: "TCF", exam: "TCF DAP", format: ["tcf", "tcf-dap"], name: "TCF DAP — 6 Practice Tests", contents: "6 complete tests, A1 to C2 · five sections · revision guide · audio included", usd: 29, xaf: 15900,
    desc: "Six complete TCF DAP practice tests in the official format, with no question repeated across them. Each test has 29 listening, 18 language structure and 29 reading questions that rise from A1 to C2, plus the required writing tasks and the optional speaking tasks. You get a marking guide showing the level of every question, and a timed online version that works like the real test. When you finish, it counts your correct answers level by level." },
  { id: "tcf-irn", kind: "exam", packs: 5, level: "TCF", exam: "TCF IRN", format: ["tcf", "tcf-irn"], name: "TCF IRN — 6 Practice Tests", contents: "6 complete tests · all four skills · revision guide · audio included", usd: 29, xaf: 15900,
    desc: "Six complete TCF IRN practice tests in the official format, with no question repeated across them. Each test has 25 listening and 25 reading questions of increasing difficulty, plus the three writing tasks and the three speaking tasks, all with no preparation time. You get a marking guide showing the level of every question, and a timed online version that works like the real test. When you finish, it counts your correct answers level by level." },
  { id: "tef-canada", kind: "exam", packs: 2, level: "TEF", exam: "TEF Canada / Québec", format: ["tef", "tef-canada"], name: "TEF Canada and TEF Québec — 6 Practice Tests", contents: "6 complete tests, A1 to C2 · all four skills · revision guide · audio included", usd: 29, xaf: 15900,
    desc: "Six complete TEF Canada practice tests in the official format, also right for the TEF Québec (TEFAQ), which has the same papers. No question is repeated across them. Each test has 40 listening and 40 reading questions that rise from A1 to C2, plus the two writing sections and the two speaking sections. You get a marking guide showing the level of every question, and a timed online version that works like the real test. When you finish, it marks your listening and reading and estimates your score out of 699, your CEFR level and your NCLC level for each." },
  { id: "tef-etudes", kind: "exam", packs: 2, level: "TEF", exam: "TEF Études", format: ["tef", "tef-etudes"], name: "TEF Études — 6 Practice Tests", contents: "6 complete tests, A1 to C2 · five papers · revision guide · audio included", usd: 29, xaf: 15900,
    desc: "Six complete TEF Études practice tests in the official format, with no question repeated across them. Each test has 40 listening, 40 reading and 40 vocabulary and grammar questions that rise from A1 to C2, plus the two writing sections and the optional speaking sections. You get a marking guide showing the level of every question, and a timed online version that works like the real test. When you finish, it marks your multiple-choice papers and estimates your score out of 699 and your CEFR level for each." },
  { id: "tef-irn", kind: "exam", packs: 2, level: "TEF", exam: "TEF IRN", format: ["tef", "tef-irn"], name: "TEF IRN — 6 Practice Tests", contents: "6 complete tests · all four skills · revision guide · audio included", usd: 29, xaf: 15900,
    desc: "Six complete TEF IRN practice tests in the official format, with no question repeated across them. Each test has 20 listening and 20 reading questions in two parts, plus the two writing sections and the two speaking sections. You get a marking guide showing the level of every question, and a timed online version that works like the real test. When you finish, it marks your listening and reading and estimates your score out of 699 and your CEFR level for each." },
];
const EXAMS_SOON = [];
// French site (fr/index.html): names and texts in French, same products and prices.
const DELF_DESC_FR = (lvl) => `Six sujets complets du ${lvl} au format officiel actuel, sans aucune tâche répétée d'un sujet à l'autre. Chacun couvre la compréhension de l'oral, la compréhension des écrits, la production écrite et la production orale. Vous recevez aussi un guide de correction avec les réponses, les transcriptions et les grilles d'évaluation, et une version en ligne chronométrée qui se passe comme le vrai examen : chaque épreuve a son minuteur, chaque enregistrement ne s'écoute que le nombre de fois prévu le jour J, et la compréhension de l'oral et des écrits est notée sur 25 à la fin.`;
const TCF_DESC_FR = (exam, co, st, ce, prods) => `Six sujets complets du ${exam} au format officiel, sans aucune question répétée d'un sujet à l'autre. Chaque sujet comprend ${co} questions de compréhension orale${st ? `, ${st} de structures de la langue` : ""} et ${ce} de compréhension écrite, de difficulté croissante, plus ${prods}. Vous recevez un guide de correction qui indique le niveau de chaque question, et une version en ligne chronométrée qui se passe comme le vrai test. À la fin, elle compte vos bonnes réponses niveau par niveau.`;
const EXAM_FR = {
  "delf-a1": { name: "DELF A1 — 6 sujets d'entraînement", contents: "6 sujets complets · les quatre compétences · guide de révision · audio inclus", desc: DELF_DESC_FR("DELF A1") },
  "delf-a2": { name: "DELF A2 — 6 sujets d'entraînement", contents: "6 sujets complets · les quatre compétences · guide de révision · audio inclus", desc: DELF_DESC_FR("DELF A2") },
  "delf-b1": { name: "DELF B1 — 6 sujets d'entraînement", contents: "6 sujets complets · les quatre compétences · guide de révision · audio inclus", desc: DELF_DESC_FR("DELF B1") },
  "delf-b2": { name: "DELF B2 — 6 sujets d'entraînement", contents: "6 sujets complets · les quatre compétences · guide de révision · audio inclus", desc: DELF_DESC_FR("DELF B2") },
  "dalf-c1": { name: "DALF C1 — 6 sujets d'entraînement", contents: "6 sujets complets · les quatre compétences · guide de révision · audio inclus",
    desc: "Six sujets complets du DALF C1 au format officiel actuel, sans aucune tâche répétée d'un sujet à l'autre. Chacun couvre la compréhension de l'oral (un long entretien ou une conférence, et des documents courts), la compréhension des écrits, la production écrite (synthèse de documents et essai argumenté) et la production orale (exposé et débat). Vous recevez aussi un guide de correction avec les réponses, les transcriptions et les grilles d'évaluation, et une version en ligne chronométrée qui se passe comme le vrai examen : chaque épreuve a son minuteur, chaque enregistrement ne s'écoute que le nombre de fois prévu le jour J, et vous finissez avec une note sur 100 et le seuil de réussite." },
  "dalf-c2": { name: "DALF C2 — 6 sujets d'entraînement", contents: "6 sujets complets · les deux épreuves · guide de révision · audio inclus",
    desc: "Six sujets complets du DALF C2 au format officiel actuel, sans aucune tâche répétée d'un sujet à l'autre. Chacun comprend les deux épreuves du DALF C2 : compréhension et production orales (compte rendu de documents enregistrés, exposé argumenté et débat) et compréhension et production écrites (un texte structuré d'au moins 700 mots à partir d'un dossier). Vous recevez aussi un guide de correction avec les transcriptions, les éléments attendus et les grilles d'évaluation, et une version en ligne chronométrée qui se passe comme le vrai examen, avec une note sur 100 et le seuil de réussite." },
  "tcf-canada": { name: "TCF Canada — 6 sujets d'entraînement", contents: "6 sujets complets, de A1 à C2 · les quatre compétences · guide de révision · audio inclus",
    desc: TCF_DESC_FR("TCF Canada", 39, 0, 39, "les trois tâches d'expression écrite et les trois tâches d'expression orale").replace("niveau par niveau.", "niveau par niveau et vous donne une estimation NCLC.") },
  "tcf-quebec": { name: "TCF Québec — 6 sujets d'entraînement", contents: "6 sujets complets, de A1 à C2 · les quatre compétences · guide de révision · audio inclus",
    desc: TCF_DESC_FR("TCF Québec", 29, 0, 29, "les trois tâches d'expression écrite et les trois tâches d'expression orale") },
  "tcf-tp": { name: "TCF tout public — 6 sujets d'entraînement", contents: "6 sujets complets, de A1 à C2 · cinq épreuves · guide de révision · audio inclus",
    desc: TCF_DESC_FR("TCF tout public", 29, 18, 29, "les épreuves facultatives d'expression écrite et orale") },
  "tcf-dap": { name: "TCF DAP — 6 sujets d'entraînement", contents: "6 sujets complets, de A1 à C2 · cinq épreuves · guide de révision · audio inclus",
    desc: TCF_DESC_FR("TCF DAP", 29, 18, 29, "l'expression écrite obligatoire et l'expression orale facultative") },
  "tcf-irn": { name: "TCF IRN — 6 sujets d'entraînement", contents: "6 sujets complets · les quatre compétences · guide de révision · audio inclus",
    desc: TCF_DESC_FR("TCF IRN", 25, 0, 25, "les trois tâches d'expression écrite et les trois tâches d'expression orale, toutes sans préparation") },
  "tef-canada": { name: "TEF Canada et TEF Québec — 6 sujets d'entraînement", contents: "6 sujets complets, de A1 à C2 · les quatre compétences · guide de révision · audio inclus",
    desc: "Six sujets complets du TEF Canada au format officiel, valables aussi pour le TEF Québec (TEFAQ), qui a les mêmes épreuves. Aucune question n'est répétée d'un sujet à l'autre. Chaque sujet comprend 40 questions de compréhension orale et 40 de compréhension écrite, de A1 à C2, plus les deux sections d'expression écrite et les deux sections d'expression orale. Vous recevez un guide de correction qui indique le niveau de chaque question, et une version en ligne chronométrée qui se passe comme le vrai test. À la fin, elle corrige vos compréhensions et estime, pour chacune, votre score sur 699, votre niveau du CECR et votre niveau NCLC." },
  "tef-etudes": { name: "TEF Études — 6 sujets d'entraînement", contents: "6 sujets complets, de A1 à C2 · cinq épreuves · guide de révision · audio inclus",
    desc: "Six sujets complets du TEF Études au format officiel, sans aucune question répétée d'un sujet à l'autre. Chaque sujet comprend 40 questions de compréhension orale, 40 de compréhension écrite et 40 de lexique et structure, de A1 à C2, plus les deux sections d'expression écrite et l'expression orale facultative. Vous recevez un guide de correction qui indique le niveau de chaque question, et une version en ligne chronométrée qui se passe comme le vrai test. À la fin, elle corrige les épreuves à choix multiple et estime, pour chacune, votre score sur 699 et votre niveau du CECR." },
  "tef-irn": { name: "TEF IRN — 6 sujets d'entraînement", contents: "6 sujets complets · les quatre compétences · guide de révision · audio inclus",
    desc: "Six sujets complets du TEF IRN au format officiel, sans aucune question répétée d'un sujet à l'autre. Chaque sujet comprend 20 questions de compréhension orale et 20 de compréhension écrite en deux parties, plus les deux sections d'expression écrite et les deux sections d'expression orale. Vous recevez un guide de correction qui indique le niveau de chaque question, et une version en ligne chronométrée qui se passe comme le vrai test. À la fin, elle corrige vos compréhensions et estime, pour chacune, votre score sur 699 et votre niveau du CECR." },
};
EXAM_PACKS.forEach((p) => { p.fr = EXAM_FR[p.id]; });
PRODUCTS.push(...EXAM_PACKS);

// Live lessons with the author, one to one. Booked in two steps: a free exchange
// to agree on the content and the time, then payment to confirm the session.
// Prices revised 24/10/2026 (Olivier): learners are very price-sensitive, so $12 the hour, a little
// above the marketplace rate, with no marketplace commission. FCFA prices are set for the Cameroonian
// market (mobile money). A plan renews at the price it was bought at (serveur/direct.py).
const LIVE = [
  { id: "live-30", kind: "live", level: "Live", name: "Live Lesson · 30 minutes", contents: "One-to-one with Olivier", usd: 7, xaf: 3500,
    desc: "A short, focused session on one grammar point, a pronunciation problem, or some quick speaking practice before an exam or interview." },
  { id: "live-60", kind: "live", level: "Live", name: "Live Lesson · 60 minutes", contents: "One-to-one with Olivier", usd: 12, xaf: 6000,
    desc: "A full session to explore a topic in depth, work through a module, practice speaking or get ready for an exam task." },
  { id: "live-pack5", kind: "live", level: "Live", lessons: 5, name: "5 Live Lessons · 60 minutes each", contents: "One-to-one with Olivier · book them within 2 months", usd: 55, xaf: 28000,
    desc: "A short course built around your goal. We agree on a plan in the first lesson, and after each lesson you get a brief written follow-up." },
  // Plans (16/10/2026, Olivier: "make the best choices for me"): 60-minute lessons booked as you go over
  // 2 months; the counter resets and the plan renews every 2 months unless cancelled before.
  // Three tiers, the middle one highlighted; savings are computed against the single 60-minute lesson.
  { id: "plan-4", kind: "live", plan: true, level: "Live", lessons: 4, name: "Light Plan · 4 lessons every 2 months", contents: "One lesson every two weeks", usd: 44, xaf: 22000,
    desc: "Just enough to keep your French moving alongside the course, with a regular slot to speak, ask Olivier questions and work on whatever is holding you back." },
  { id: "plan-8", kind: "live", plan: true, best: true, level: "Live", lessons: 8, name: "Steady Plan · 8 lessons every 2 months", contents: "One lesson a week", usd: 80, xaf: 44000,
    desc: "One lesson a week is the pace that turns study into a habit. You'll see steady progress month after month and keep your momentum." },
  { id: "plan-16", kind: "live", plan: true, level: "Live", lessons: 16, name: "Intensive Plan · 16 lessons every 2 months", contents: "Two lessons a week", usd: 144, xaf: 80000,
    desc: "For an upcoming exam, a move or a new job. Two lessons a week is the fastest way to go from understanding French to speaking it with ease." },
];
const LIVE_NEEDS = ["A grammar point or a module", "Speaking or pronunciation", "Conversation practice", "Exam preparation (DELF, DALF, TCF)", "Something else"];
const LIVE_NEEDS_FR = ["Préparer l'expression orale d'un examen", "Préparer l'expression écrite d'un examen", "Faire le point sur mon niveau", "Conversation", "Autre chose"];
const LIVE_FR = {
  "live-30": { name: "Cours en direct · 30 minutes", contents: "En tête-à-tête avec Olivier",
    desc: "Une séance courte et ciblée : une tâche d'examen, un point de grammaire, ou un entraînement à l'oral juste avant l'épreuve ou un entretien." },
  "live-60": { name: "Cours en direct · 60 minutes", contents: "En tête-à-tête avec Olivier",
    desc: "Une séance complète pour simuler une épreuve d'expression orale, corriger une production écrite avec la grille officielle, ou approfondir un point." },
  "live-pack5": { name: "5 cours en direct · 60 minutes chacun", contents: "En tête-à-tête avec Olivier · à réserver sous 2 mois",
    desc: "Une préparation construite autour de votre objectif. Nous fixons le plan au premier cours, et chaque cours est suivi d'un court bilan écrit." },
  "plan-4": { name: "Formule Légère · 4 cours tous les 2 mois", contents: "Un cours toutes les deux semaines",
    desc: "Juste ce qu'il faut pour garder le cap avant l'examen, avec un rendez-vous régulier pour parler, poser vos questions et travailler ce qui vous bloque." },
  "plan-8": { name: "Formule Régulière · 8 cours tous les 2 mois", contents: "Un cours par semaine",
    desc: "Un cours par semaine, c'est le rythme qui transforme l'entraînement en habitude. Vous progressez mois après mois, sans perdre l'élan." },
  "plan-16": { name: "Formule Intensive · 16 cours tous les 2 mois", contents: "Deux cours par semaine",
    desc: "Pour un examen proche, un départ ou un nouveau poste. Deux cours par semaine, c'est la voie la plus rapide vers une expression orale et écrite à la hauteur de l'épreuve." },
};
LIVE.forEach((p) => { p.fr = LIVE_FR[p.id]; });
PRODUCTS.push(...LIVE);

// livres:debut — écrit par tools/importer_livres.py d’après l’export de l’atelier (livres_site.py) ;
// ne pas modifier à la main. Livres de lecture : book-<livre> (édition anglaise, site anglais) et
// book-<livre>-fr (édition entièrement française, site fr/), livrés par le serveur depuis stock-prive.
const BOOKS = [
  { id: "book-a0-quotidien", kind: "book", lang: "en", book: "a0-quotidien", level: "Storybook \u00b7 Absolute beginner", name: "Easy French Stories for Absolute Beginners: Little Disasters and Happy Surprises", contents: "20 illustrated stories · PDF and web edition", usd: 9, xaf: 4900, page: "books/a0-quotidien.html", cover: "img/books/a0-quotidien.webp", desc: "Twenty very short, funny stories in present-tense French, for your very first steps in reading." },
  { id: "book-a0-quotidien-fr", kind: "book", lang: "fr", book: "a0-quotidien", level: "Livre d\u2019histoires \u00b7 A0", name: "Petits désastres et belles surprises : 20 histoires très faciles pour commencer le français", contents: "20 histoires illustrées · PDF et édition web", usd: 9, xaf: 4900, page: "fr/livres/a0-quotidien.html", cover: "img/books/a0-quotidien.webp", desc: "Vingt histoires drôles, au présent, avec des mots simples : vos premiers pas en lecture." },
  { id: "book-a1-enquetes", kind: "book", lang: "en", book: "a1-enquetes", level: "Storybook \u00b7 Beginner", name: "Little Mysteries in Paris: 20 Easy French Detective Stories for Beginners", contents: "20 illustrated stories · PDF and web edition", usd: 9, xaf: 4900, page: "books/a1-enquetes.html", cover: "img/books/a1-enquetes.webp", desc: "Solve twenty cosy mysteries in Montmartre and build your French, from the present tense to the future, one clue at a time." },
  { id: "book-a1-enquetes-fr", kind: "book", lang: "fr", book: "a1-enquetes", level: "Livre d\u2019histoires \u00b7 A1", name: "Les Enquêtes de Rose : 20 petits mystères à Montmartre", contents: "20 histoires illustrées · PDF et édition web", usd: 9, xaf: 4900, page: "fr/livres/a1-enquetes.html", cover: "img/books/a1-enquetes.webp", desc: "Résolvez vingt petites énigmes à Paris et progressez en français, du présent au futur, indice après indice." },
  { id: "book-a2-suspense", kind: "book", lang: "en", book: "a2-suspense", level: "Storybook \u00b7 Elementary", name: "Ça dérape ! Vingt histoires à suspense en français facile", contents: "20 illustrated stories · PDF and web edition", usd: 12, xaf: 6600, page: "books/a2-suspense.html", cover: "img/books/a2-suspense.webp", desc: "Suspense stories where an ordinary day goes wrong and the ending is a surprise, for elementary learners" },
  { id: "book-a2-suspense-fr", kind: "book", lang: "fr", book: "a2-suspense", level: "Livre d\u2019histoires \u00b7 A2", name: "Ça dérape ! Vingt histoires à suspense en français facile", contents: "20 histoires illustrées · PDF et édition web", usd: 12, xaf: 6600, page: "fr/livres/a2-suspense.html", cover: "img/books/a2-suspense.webp", desc: "Des situations de tous les jours qui tournent mal, des fins que vous ne verrez pas venir, et un français qui progresse à chaque page." },
  { id: "book-b1-detective", kind: "book", lang: "en", book: "b1-detective", level: "Storybook \u00b7 Intermediate", name: "Les Enquêtes de Clémence Roux : vingt mystères en français facile, niveau B1", contents: "20 illustrated stories · PDF and web edition", usd: 12, xaf: 6600, page: "books/b1-detective.html", cover: "img/books/b1-detective.webp", desc: "Complete mystery cases in Lyon: follow a private detective and find the culprit, for intermediate learners" },
  { id: "book-b1-detective-fr", kind: "book", lang: "fr", book: "b1-detective", level: "Livre d\u2019histoires \u00b7 B1", name: "Les Enquêtes de Clémence Roux : vingt mystères en français facile, niveau B1", contents: "20 histoires illustrées · PDF et édition web", usd: 12, xaf: 6600, page: "fr/livres/b1-detective.html", cover: "img/books/b1-detective.webp", desc: "Vingt enquêtes complètes à Lyon : suivez les indices, trouvez le coupable, et voyez votre français progresser d'une histoire à l'autre." },
  { id: "book-b2-polar", kind: "book", lang: "en", book: "b2-polar", level: "Storybook \u00b7 Upper intermediate", name: "Nuits noires : vingt polars courts en français", contents: "20 illustrated stories · PDF and web edition", usd: 14, xaf: 7700, page: "books/b2-polar.html", cover: "img/books/b2-polar.webp", desc: "Short noir crime stories of secrets, blackmail and impossible moral choices, for upper intermediate learners" },
  { id: "book-b2-polar-fr", kind: "book", lang: "fr", book: "b2-polar", level: "Livre d\u2019histoires \u00b7 B2", name: "Nuits noires : vingt polars courts en français", contents: "20 histoires illustrées · PDF et édition web", usd: 14, xaf: 7700, page: "fr/livres/b2-polar.html", cover: "img/books/b2-polar.webp", desc: "Des crimes, des secrets et des choix impossibles : lisez du vrai roman noir, et faites passer votre français au niveau B2." },
];
PRODUCTS.push(...BOOKS);
// livres:fin
