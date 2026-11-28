// English and French. The English text is the key: t("Key points") gives "Points clés" in
// French and the text itself in English, so the code stays readable and a missing
// translation falls back to English. {0}, {1} are filled from the extra arguments.
//
// The language comes from ?lang=fr|en, then the last choice (localStorage), then the browser.
const pick = () => {
  const q = new URLSearchParams(location.search).get("lang");
  if (q === "fr" || q === "en") { try { localStorage.setItem("rr-lang", q); } catch { /* private window */ } return q; }
  try { const s = localStorage.getItem("rr-lang"); if (s === "fr" || s === "en") return s; } catch { /* private window */ }
  return (navigator.language || "en").toLowerCase().startsWith("fr") ? "fr" : "en";
};
export const lang = pick();
/** True on the public demo site, where no Claude Code runs behind the page. */
export const isStatic = Boolean(window.RR_STATIC);
export const REPO = "https://github.com/charleslerminiaux-caameleon/roast-room-caameleon";

export function setLang(l) {
  try { localStorage.setItem("rr-lang", l); } catch { /* private window */ }
  const u = new URL(location.href); u.searchParams.delete("lang"); location.href = u.toString();
}

const FR = {
  // top bar
  "Council progress": "Avancement du conseil",
  "Brief": "Brief", "Openings": "Ouvertures", "Fault lines": "Désaccords", "Debate": "Débat", "Vote": "Vote", "Verdict": "Verdict",
  "How it works": "Mode d'emploi", "Past sessions": "Conseils passés", "New question": "Nouvelle question",
  "Tokens used by this app since it started": "Jetons utilisés par l'application depuis son démarrage",
  "On the table": "À l'ordre du jour",
  "The council table": "La table du conseil",
  // waiting
  "The room is open": "La salle est ouverte",
  "Bring a decision to the Roast Room": "Soumets une décision à la Roast Room",
  "In Claude Code, type the line below with your decision. The council shows up here and argues it out live.": "Dans Claude Code, tape la ligne ci-dessous avec ta décision. Le conseil arrive ici et en débat en direct.",
  "/roast-room should I ...": "/roast-room est-ce que je dois ...",
  "What to put in your question": "Que mettre dans ta question",
  "Watch a past council": "Revoir un conseil passé",
  // the public demo
  "Demo": "Démo",
  "Watch a council argue a decision": "Regarde un conseil débattre d'une décision",
  "Twelve simulated advisors, three rounds, one scored verdict. Pick an example and watch it play.": "Douze conseillers simulés, trois tours, un verdict noté. Choisis un exemple et regarde-le se jouer.",
  "Watch a council": "Voir un conseil",
  "Get it on GitHub": "L'installer depuis GitHub",
  "Example councils": "Conseils d'exemple",
  "Pick a council and watch it play.": "Choisis un conseil et regarde-le se jouer.",
  "This is a demo. To bring your own decision:": "Ceci est une démo. Pour soumettre ta propre décision :",
  "Get Roast Room from GitHub.": "Récupère Roast Room sur GitHub.",
  "Download the project": "Télécharger le projet",
  "(in English)": "(en anglais)",
  "This room is private": "Cette salle est privée",
  "Enter the password to bring a decision to the council.": "Saisis le mot de passe pour soumettre une décision au conseil.",
  "Locked": "Verrouillée",
  "I have the password": "J'ai le mot de passe",
  "Unlock the room": "Déverrouiller la salle",
  "With the password you can bring your own decision to the council.": "Avec le mot de passe, tu peux soumettre ta propre décision au conseil.",
  "Password": "Mot de passe", "Unlock": "Déverrouiller",
  "Wrong password.": "Mot de passe incorrect.",
  "Too many tries. Wait fifteen minutes.": "Trop d'essais. Attends quinze minutes.",
  // composer
  "What decision do you need help with?": "Sur quelle décision as-tu besoin d'aide ?",
  "Give them the decision, your options, a few numbers (revenue, cash, team), and which way you're leaning.": "Donne-leur la décision, tes options, quelques chiffres (chiffre d'affaires, trésorerie, équipe) et l'option vers laquelle tu penches.",
  "Council size": "Taille du conseil",
  "Full council <small>7 seats, 3 rounds</small>": "Conseil complet <small>7 sièges, 3 tours</small>",
  "Quick <small>4 seats, 2 rounds</small>": "Rapide <small>4 sièges, 2 tours</small>",
  "Convene the council": "Réunir le conseil",
  "Give the council a real decision, at least a sentence.": "Donne au conseil une vraie décision, au moins une phrase.",
  "Could not start the council.": "Impossible de lancer le conseil.",
  "No API key found. Add ANTHROPIC_API_KEY or ZAI_API_KEY and restart the server.": "Aucune clé API trouvée. Ajoute ANTHROPIC_API_KEY ou ZAI_API_KEY et relance le serveur.",
  // playbar, panel
  "Nothing new for a while? Check Claude Code. It may be waiting for you to answer or approve something.": "Rien de nouveau depuis un moment ? Regarde Claude Code. Il attend peut-être une réponse ou une validation de ta part.",
  "Playback speed": "Vitesse de lecture",
  "Skip ahead": "Passer",
  "{0} lines up next": "{0} répliques à venir",
  "Key points": "Points clés",
  "Getting started": "Pour commencer",
  "One line per seat as the council talks. Click a seat to read its full card.": "Une ligne par siège au fil du débat. Clique sur un siège pour lire sa fiche complète.",
  "Close": "Fermer",
  "Replay a council exactly as it happened.": "Rejoue un conseil exactement comme il s'est déroulé.",
  "Simulated advisors built from each person's public work and drawn as pixel-art fighters. They are not the people and do not speak for them.": "Conseillers simulés, construits à partir du travail public de chaque personne et dessinés en combattants pixel art. Ce ne sont pas ces personnes et ils ne parlent pas en leur nom.",
  "Simulated advisors built from each person's public work. They are not the people and do not speak for them.": "Conseillers simulés, construits à partir du travail public de chaque personne. Ce ne sont pas ces personnes et ils ne parlent pas en leur nom.",
  // guide
  "How to use the Roast Room": "Comment utiliser la Roast Room",
  "Open Claude Code in this folder.": "Ouvre Claude Code dans ce dossier.",
  "Open Claude Code in the project folder.": "Ouvre Claude Code dans le dossier du projet.",
  "Type <code>/roast-room</code> and your decision.": "Tape <code>/roast-room</code> suivi de ta décision.",
  "Pick your advisors (the Chair recommends a board) and answer its questions. Then watch the council argue it out here.": "Choisis tes conseillers (le Président propose un conseil) et réponds à ses questions. Puis regarde le conseil en débattre ici.",
  "When the verdict lands, download it as a PDF.": "Quand le verdict tombe, télécharge-le en PDF.",
  "<b>The decision</b> in one line.": "<b>La décision</b> en une ligne.",
  "<b>Your options.</b> Two or three. \"Keep doing what I do now\" counts.": "<b>Tes options.</b> Deux ou trois. « Continuer comme aujourd'hui » en est une.",
  "<b>Your numbers.</b> Revenue, cash, and team size.": "<b>Tes chiffres.</b> Chiffre d'affaires, trésorerie et taille de l'équipe.",
  "<b>Your limits.</b> Deadline, hours, and budget.": "<b>Tes limites.</b> Échéance, heures disponibles et budget.",
  "<b>What success looks like</b>, and by when.": "<b>À quoi ressemble la réussite</b>, et pour quand.",
  "<b>Which way you're leaning</b>, and why. The council tests it.": "<b>Vers quoi tu penches</b>, et pourquoi. Le conseil le met à l'épreuve.",
  "Left something out? The Chair asks before the council starts.": "Tu as oublié quelque chose ? Le Président te le demande avant de lancer le conseil.",
  "Write your decision in the box under the street and press Convene the council.": "Écris ta décision dans la zone sous la rue et appuie sur Réunir le conseil.",
  "The Chair picks the advisors that fit your question. Then watch the council argue it out here.": "Le Président choisit les conseillers adaptés à ta question. Puis regarde le conseil en débattre ici.",
  "This is a demo: watch the example councils. With the password you can bring your own decision.": "Ceci est une démo : regarde les conseils d'exemple. Avec le mot de passe, tu peux soumettre ta propre décision.",
  "Use this example": "Utiliser cet exemple",
  "<b>Quick:</b> 4 advisors and 2 rounds. Faster and cheaper.": "<b>Rapide :</b> 4 conseillers et 2 tours. Plus rapide et moins cher.",
  "Example": "Exemple",
  "Copy this example": "Copier cet exemple",
  "Copied. Paste it into Claude Code.": "Copié. Colle-le dans Claude Code.",
  "Copy didn't work here. Select the text and copy it.": "La copie n'a pas fonctionné ici. Sélectionne le texte et copie-le.",
  "Good to know": "Bon à savoir",
  "<b>Pick your council:</b> the Chair recommends the advisors that fit your question and asks you to confirm. Add or drop anyone.": "<b>Choisis ton conseil :</b> le Président recommande les conseillers adaptés à ta question et te demande de confirmer. Ajoute ou retire qui tu veux.",
  "<b>Full council:</b> 5 to 7 advisors, 3 rounds. For big calls that are hard to undo.": "<b>Conseil complet :</b> 5 à 7 conseillers, 3 tours. Pour les grandes décisions difficiles à défaire.",
  "<b>Quick:</b> add <code>--quick</code> for 4 advisors and 2 rounds. Uses far less of your plan.": "<b>Rapide :</b> ajoute <code>--quick</code> pour 4 conseillers et 2 tours. Consomme beaucoup moins ton forfait.",
  "<b>Every council is saved.</b> Open Past sessions to replay one or download its PDF.": "<b>Chaque conseil est enregistré.</b> Ouvre Conseils passés pour en rejouer un ou télécharger son PDF.",
  "<b>Add an advisor:</b> type <code>/newroaster</code> and a name. Change your default board with <code>/roast-room board</code>.": "<b>Ajouter un conseiller :</b> tape <code>/newroaster</code> et un nom. Change ton conseil par défaut avec <code>/roast-room board</code>.",
  "I run a coaching business at $30k a month with 15 clients at $2,000 each. Should I raise to $3,500 for everyone, raise for new clients only, or keep $2,000? Close rate is about 50% and I have $40k in the bank. Success is $45k a month by March. I'm leaning toward raising for everyone because I'm underpaid.":
    "Je dirige une activité de coaching à 30 000 € par mois, avec 15 clients à 2 000 € chacun. Est-ce que je passe à 3 500 € pour tout le monde, seulement pour les nouveaux clients, ou est-ce que je reste à 2 000 € ? Mon taux de signature est d'environ 50 % et j'ai 40 000 € en banque. La réussite, c'est 45 000 € par mois d'ici mars. Je penche pour augmenter tout le monde parce que je suis sous-payé.",
  // seats
  "{0}, {1}. Open card.": "{0}, {1}. Ouvrir la fiche.",
  "Weight on this decision": "Poids dans cette décision",
  "Weight {0} of 3: {1}": "Poids {0} sur 3 : {1}",
  "Highest score: option {0}": "Meilleure note : option {0}",
  "The Chair": "Le Président",
  "The council is taking their seats": "Le conseil s'installe",
  "{0} hit an error: {1}": "{0} a rencontré une erreur : {1}",
  "The council stopped: {0}": "Le conseil s'est arrêté : {0}",
  "Quick council": "Conseil rapide", "Full council": "Conseil complet",
  "Round 1: opening positions": "Tour 1 : positions d'ouverture",
  "Round 2: the debate": "Tour 2 : le débat",
  "Round 3: the vote": "Tour 3 : le vote",
  "The floor is open": "La parole est ouverte",
  "Opening": "Ouverture",
  "{0} · backs {1} ({2}/10)": "{0} · soutient {1} ({2}/10)",
  "{0}, backs {1}": "{0}, soutient {1}",
  "Pushes back on {0}": "Répond à {0}",
  "Changed position": "A changé de position",
  "Votes {0}": "Vote : {0}",
  "I'll put it in my card.": "Je le mets dans ma fiche.",
  "Spoke": "A parlé", "Strong yes": "Grand oui", "Yes": "Oui", "No": "Non", "Strong no": "Grand non", "Yes, if": "Oui, si",
  "endorse": "pour", "amend": "amende", "dissent": "contre",
  "Too much agreement. The Chair pushes back.": "Trop d'accord. Le Président remet en cause.",
  "What they're fighting about": "Ce sur quoi ils s'affrontent",
  "The fight:": "Le désaccord :",
  "Proposal: {0} on option {1}. {2}": "Proposition : {0} sur l'option {1}. {2}",
  "Up for a vote": "Soumis au vote",
  "Up for a vote:": "Soumis au vote :",
  "{0} on option {1}.": "{0} sur l'option {1}.",
  "Chair: ": "Président : ",
  // phase labels written by the council
  "The Chair is reading your question": "Le Président lit ta question",
  "The Chair is finding the fault lines": "Le Président cherche les lignes de désaccord",
  "The Chair is weighing the debate": "Le Président pèse le débat",
  "The Chair is drafting a resolution": "Le Président rédige une résolution",
  "The Chair is writing the verdict": "Le Président rédige le verdict",
  "Quick mode: spread 1 and no ruin risk, so the vote round is skipped": "Mode rapide : écart de 1 et aucun risque de ruine, le tour de vote est donc sauté",
  // cards
  "Owns the question: {0}": "Sa question : {0}",
  "verified in the brain": "vérifiée dans le cerveau",
  "not found in the brain": "introuvable dans le cerveau",
  "This seat has not spoken yet.": "Ce siège n'a pas encore parlé.",
  "A simulated advisor built from {0}'s public work. Not the person.": "Un conseiller simulé, construit à partir du travail public de {0}. Ce n'est pas cette personne.",
  "The full card is shown as the advisor wrote it, in English.": "La fiche complète est affichée telle que le conseiller l'a écrite, en anglais.",
  // verdict
  "The council's verdict": "Le verdict du conseil",
  "Download PDF": "Télécharger le PDF", "Back to the table": "Retour à la salle",
  "Scores": "Notes", "Why": "Pourquoi", "Watch out": "Attention", "Next steps": "Prochaines étapes",
  "Confidence {0}/10": "Confiance {0}/10",
  "{0} endorse, {1} amend, {2} dissent": "{0} pour, {1} amendent, {2} contre",
  "Kill it if:": "Arrête si :",
  "Full detail": "Tout le détail",
  "Where they fought": "Là où ils se sont affrontés",
  "Conditions": "Conditions", "Scorecard": "Tableau des notes",
  "Seat": "Siège", "Weight": "Poids", "Their line": "Leur phrase",
  "Weighted by how much each pillar matters here.": "Pondéré selon l'importance de chaque domaine pour cette décision.",
  "Cheapest test": "Le test le moins cher", "Revisit": "À revoir",
  "The strongest objection in full": "L'objection la plus forte, en entier",
  "For this to be right: {0}": "Pour que ce soit juste : {0}",
  "Amendments": "Amendements", "Adopted": "Adopté", "Not adopted": "Non adopté",
  "Read the verdict": "Lire le verdict", "Replay this council": "Rejouer ce conseil",
  "Verdict: {0}.": "Verdict : {0}.",
  "GO": "ON Y VA", "GO WITH CONDITIONS": "OUI, SOUS CONDITIONS", "RESHAPE": "À REVOIR", "WAIT": "ATTENDRE", "DON'T DO IT": "N'Y VA PAS",
  // history
  "Download the verdict as a PDF": "Télécharger le verdict en PDF",
  "No sessions yet. Convene the council once and it shows up here.": "Aucun conseil pour l'instant. Réunis le conseil une fois et il apparaîtra ici.",
  "quick": "rapide", "full": "complet", "done": "terminé", "running": "en cours", "error": "erreur",
  // waiting on Claude Code
  "The advisors all write at the same time in Claude Code. Their lines play here as soon as the round is in.": "Les conseillers écrivent tous en même temps dans Claude Code. Leurs répliques se jouent ici dès que le tour est rendu.",
  "Setting the table": "Mise en place", "The Chair is seating the council.": "Le Président installe le conseil.",
  "Round {0} of {1}": "Tour {0} sur {1}",
  "The advisors are writing their opening positions.": "Les conseillers rédigent leurs positions d'ouverture.",
  "The advisors are reading each other's openings and firing back.": "Les conseillers lisent les ouvertures des autres et répliquent.",
  "The advisors are voting on the Chair's proposal.": "Les conseillers votent sur la proposition du Président.",
  "Between rounds": "Entre deux tours",
  "The Chair is reading the openings and finding where they disagree.": "Le Président lit les ouvertures et repère leurs désaccords.",
  "The fight shows up here next, then the debate starts.": "Le désaccord s'affiche ici ensuite, puis le débat commence.",
  "The Chair is turning the debate into a proposal for the vote.": "Le Président transforme le débat en proposition à voter.",
  "Next, every advisor votes on it.": "Ensuite, chaque conseiller vote.",
  "Last step": "Dernière étape",
  "The Chair is scoring the room and writing the verdict.": "Le Président note la salle et rédige le verdict.",
  "When it lands, you can download it as a PDF.": "Quand il tombe, tu peux le télécharger en PDF.",
  "Working": "En cours", "The council is working.": "Le conseil travaille.",
  "<b>{0}</b> is weighing: {1}": "<b>{0}</b> se demande : {1}",
  " · {0} of {1} in": " · {0} sur {1} rendus",
  // PDF
  "Making PDF...": "Création du PDF...",
  "This council has no verdict yet.": "Ce conseil n'a pas encore de verdict.",
  "Couldn't make the PDF: {0}": "Impossible de créer le PDF : {0}",
  "Verdict report · {0}": "Rapport de verdict · {0}",
  "The decision": "La décision", "Untitled decision": "Décision sans titre",
  "{0} · {1} advisors · {2} rounds": "{0} · {1} conseillers · {2} tours",
  "THE COUNCIL'S CALL": "L'AVIS DU CONSEIL", "RECOMMENDED": "RECOMMANDÉ",
  "Each advisor scores every option from 1 to 10, weighted by how much their area matters to this decision.": "Chaque conseiller note chaque option de 1 à 10, avec un poids selon l'importance de son domaine pour cette décision.",
  "Why the council landed here": "Pourquoi le conseil arrive à cet avis",
  "How each advisor scored it": "Les notes de chaque conseiller",
  "Advisor": "Conseiller",
  "What to do next": "Ce qu'il faut faire ensuite",
  "Kill it if": "Arrête si",
  "{0} of {1}": "{0} sur {1}",
};

/** Translate. Unknown text comes back as it is. */
export function t(text, ...args) {
  let out = lang === "fr" && FR[text] !== undefined ? FR[text] : text;
  args.forEach((a, i) => { out = out.replaceAll(`{${i}}`, a); });
  return out;
}

// The roster is written in English. In French, the pillar and the question each seat owns.
const SEATS_FR = {
  bezos: ["Stratégie et décisions", "Est-ce le bon pari, et à quel point est-il réversible ?"],
  graham: ["Produit et startups", "Est-ce que les gens veulent vraiment ça, et est-ce que ça grandit ?"],
  hormozi: ["Offres, prix et vente", "Les gens paieront-ils, combien, et comment conclure la vente ?"],
  garyvee: ["Marketing et attention", "D'où vient l'attention, et est-elle sous-évaluée ?"],
  martell: ["Équipe, recrutement et temps du fondateur", "Qui s'en charge, et qu'est-ce que ça coûte à l'agenda du fondateur ?"],
  wickman: ["Opérations et passage à l'échelle", "L'entreprise peut-elle faire tourner ça sans que le fondateur tienne tout à bout de bras ?"],
  buffett: ["Argent et capital", "Quel effet sur la trésorerie, le risque et la valeur à long terme ?"],
  naval: ["Levier et richesse", "Est-ce que ça construit un levier et un capital qui t'appartiennent, ou est-ce que ça loue juste ton temps ?"],
  sanchez: ["Acheter et posséder des petites entreprises", "Faut-il le construire, ou acheter quelque chose qui marche déjà ?"],
  blakely: ["Produit grand public et marque partie de zéro", "Les clients l'aimeront-ils assez pour le vendre à ta place, sans argent extérieur ?"],
  leila: ["Leadership et croissance des équipes", "Ton équipe et ton leadership peuvent-ils porter ça, et qui doit changer ?"],
  musk: ["Principes premiers et vitesse d'exécution", "Quelle est la vraie contrainte, et peut-on supprimer des étapes pour aller plus vite ?"],
};
/** A seat as the page shows it: pillar and question in the current language. */
export function localSeat(s) {
  const fr = lang === "fr" && SEATS_FR[s.key];
  return fr ? { ...s, pillar: fr[0], question: fr[1] } : s;
}

/** Translate the static page: [data-t] elements by their text, [data-t-attr="a,b"] by attribute. */
export function translatePage(root = document) {
  document.documentElement.lang = lang;
  if (lang === "fr") plainCapitals();
  for (const el of root.querySelectorAll("[data-t]")) el.innerHTML = t(el.innerHTML.trim());
  for (const el of root.querySelectorAll("[data-t-attr]")) for (const a of el.dataset.tAttr.split(",")) el.setAttribute(a, t(el.getAttribute(a)));
}

// The pixel display font has no accented capitals. Wherever the page shows French text in
// capitals (buttons, labels, headings), drop the accents, as French signs often do.
function plainCapitals() {
  const accents = /[\u00c0-\u017f]/;
  const fix = (node) => {
    if (node.nodeType !== 3 || !accents.test(node.data) || !node.parentElement) return;
    if (getComputedStyle(node.parentElement).textTransform !== "uppercase") return;
    const plain = node.data.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").replace(/Œ/g, "OE");
    if (plain !== node.data) node.data = plain;
  };
  const walk = (n) => { if (n.nodeType === 3) return fix(n); const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); while (w.nextNode()) fix(w.currentNode); };
  new MutationObserver((list) => { for (const m of list) { if (m.type === "characterData") fix(m.target); else m.addedNodes.forEach(walk); } })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  walk(document.body);
}

/** Lay a translation over a saved council: `patch` maps an event's index to the fields to replace. */
export function overlay(events, patch) {
  if (!patch) return events;
  const merge = (a, b) => {
    if (Array.isArray(b)) return b.map((x, i) => (x === null ? a?.[i] : merge(a?.[i], x)));
    if (b && typeof b === "object") { const out = Array.isArray(a) ? [...a] : { ...(a || {}) }; for (const [k, v] of Object.entries(b)) out[k] = merge(out[k], v); return out; }
    return b;
  };
  return events.map((ev, i) => (patch[i] ? merge(ev, patch[i]) : ev));
}
