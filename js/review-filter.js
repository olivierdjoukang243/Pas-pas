// ====== Automatic review filter ======
// Reviews are published without anyone reading them first. This filter is the only check,
// and it looks at the WORDING, never at the rating: a 1-star review that passes is published
// exactly like a 5-star one. Suppressing reviews because they are negative is forbidden
// (US FTC rule on consumer reviews, 2024; EU Omnibus directive) and breaks Google's rules.
//
// The same file runs in the browser (to tell the student what to fix before sending)
// and on the server (the decision that counts): reviewProblems(review) -> [] when publishable.

const REVIEW_RULES = {
  minLength: 20,
  maxLength: 1200,
  // Insults and obscenities, English and French. Matched as whole words, accents ignored.
  banned: ["fuck", "fucking", "shit", "bitch", "bastard", "asshole", "dickhead", "cunt", "whore", "slut", "retard",
    "nigger", "faggot", "merde", "putain", "connard", "connasse", "salope", "encule", "batard", "pute", "nique", "fdp", "ntm"],
};

// nameKnown: the first name was given at purchase (the form doesn't ask for it again).
function reviewProblems(r, nameKnown) {
  const tr = typeof t === "function" ? t : (en) => en;
  const out = [];
  const text = String(r.text || "").trim();
  const flat = text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (!Number.isInteger(r.rating) || r.rating < 1 || r.rating > 5) out.push(tr("Choose a rating from 1 to 5 stars.", "Choisissez une note de 1 à 5 étoiles."));
  if (text.length < REVIEW_RULES.minLength) out.push(tr(`Write at least ${REVIEW_RULES.minLength} characters.`, `Écrivez au moins ${REVIEW_RULES.minLength} caractères.`));
  if (text.length > REVIEW_RULES.maxLength) out.push(tr(`Keep it under ${REVIEW_RULES.maxLength} characters.`, `Restez sous ${REVIEW_RULES.maxLength} caractères.`));
  if (/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|fr|cm|io|co)\b)/i.test(text)) out.push(tr("Remove the links: reviews cannot contain web addresses.", "Retirez les liens : un avis ne peut pas contenir d’adresse web."));
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) out.push(tr("Remove the email address: reviews cannot contain contact details.", "Retirez l’adresse e-mail : un avis ne peut pas contenir de coordonnées."));
  if (/(\+?\d[\d\s.-]{7,}\d)/.test(text)) out.push(tr("Remove the phone number: reviews cannot contain contact details.", "Retirez le numéro de téléphone : un avis ne peut pas contenir de coordonnées."));
  if (REVIEW_RULES.banned.some((w) => new RegExp(`\\b${w}\\b`).test(flat))) out.push(tr("Remove the insulting words. Criticism is welcome; insults are not published.", "Retirez les mots insultants. La critique est bienvenue ; les insultes ne sont pas publiées."));
  const letters = text.replace(/[^A-Za-zÀ-ÿ]/g, "");
  if (letters.length > 30 && letters === letters.toUpperCase()) out.push(tr("Please don't write the whole review in capitals.", "N’écrivez pas tout l’avis en majuscules."));
  if (!nameKnown && (!String(r.name || "").trim() || String(r.name).length > 40 || /\d|@/.test(r.name))) out.push(tr("Give your first name only (it is shown with the review).", "Donnez seulement votre prénom (il est affiché avec l’avis)."));
  for (const [k, max, en, fr] of [["country", 60, "Country", "Pays"], ["goal", 80, "Goal", "Objectif"]]) {
    const v = String(r[k] || "");
    if (v.length > max || /https?:\/\/|www\.|@|\d{6,}/.test(v)) out.push(tr(`Check the “${en}” field.`, `Vérifiez le champ « ${fr} ».`));
  }
  if (!r.consent) out.push(tr("Tick the box to agree to the publication of your review.", "Cochez la case pour accepter la publication de votre avis."));
  return out;
}

if (typeof module !== "undefined") module.exports = { reviewProblems, REVIEW_RULES };
