# -*- coding: utf-8 -*-
"""
Une page par examen, en anglais et en français (Olivier, 06/12/2026), pour le référencement :

    python tools/pages_examens.py

écrit exams/<id>.html et fr/examens/<id>.html pour chaque pack de EXAM_PACKS, plus
exams/index.html et fr/examens/index.html (la liste), les liens vers ces pages au pied des deux
pages d'accueil (entre <!-- examens:debut --> et <!-- examens:fin -->) et leurs adresses dans
sitemap.xml (même repères). Relancer après tools/referencement.py quand le catalogue change.

Rien n'est saisi ici : nom, contenu, description et prix viennent de js/products.js ; format,
durées, notation, NCLC et sources viennent de js/exam-formats.js et js/exam-formats-fr.js,
eux-mêmes écrits par l'atelier (delf.py --site). Le script ne pose que l'habillage de la page.
"""
import datetime, html, json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import habillage as HB  # noqa: E402

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://pasapasfrench.com'
DEBUT, FIN = '<!-- examens:debut -->', '<!-- examens:fin -->'

LIRE = r"""
global.document={documentElement:{lang:'en'},addEventListener(){},querySelectorAll(){return []},querySelector(){return null}};
global.location={search:''};global.localStorage={getItem(){return null}};
const fs=require('fs');const [p,en,fr]=process.argv.slice(1);
eval(fs.readFileSync(en,'utf8')+';'+fs.readFileSync(fr,'utf8')+';'+fs.readFileSync(p,'utf8')
  +';global.X={E:EXAM_PACKS,EF:EXAM_FR,FE:EXAM_FORMATS,FF:EXAM_FORMATS_FR};');
process.stdout.write(JSON.stringify(X));
"""

CSP = ("default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' "
       "https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; "
       "media-src 'self' data: blob:; connect-src 'self' https://api.pasapasfrench.com https://get.geojs.io https://open.er-api.com http://127.0.0.1:8767 http://localhost:8767; frame-src 'none'; "
       "object-src 'none'; base-uri 'self'; form-action 'self' https://api.pasapasfrench.com")

# L'habillage, dans les deux langues (aucun contenu d'examen ici).
T = {
    'en': {'dir': 'exams', 'racine': '../', 'autre': 'fr', 'locale': 'en_US', 'home': 'index.html',
           'accueil': 'Home', 'liste': 'Practice tests', 'retour': 'Back to the shop', 'acheter': 'Buy',
           'format': 'Test format', 'format_s': 'papers, timings, marking', 'ecrit': 'Written sections: %s in one sitting.', 'prep': 'preparation time',
           'source': 'Source:', 'nclc': 'NCLC levels', 'autres': 'Other practice tests',
           'packs': '%d packs, all different: each purchase sends your next one.',
           'tous': 'All practice tests', 'groupes': {'delf': 'DELF and DALF', 'tcf': 'TCF', 'tef': 'TEF'},
           'liste_titre': 'DELF, DALF, TCF and TEF practice tests',
           'liste_desc': 'Complete practice tests in the official format for the DELF, DALF, TCF and TEF, '
                         'taken online with a timer, with marking guides and audio.',
           'voir': 'See the format and the pack',
           'legal': 'DELF, DALF and TCF are diplomas and tests of France Éducation international; TEF is a '
                    'test of the CCI Paris Île-de-France. Pas à Pas FRENCH is an independent course and its '
                    'practice tests are not endorsed by either.',
           'langue': 'Version française', 'politique': 'policies.html', 'politique_nom': 'Policies',
           'essai': 'Try the listening paper free', 'essai_court': 'Try it free', 'obtenir': 'Get a pack',
           'essai_note': 'No card needed · the link arrives in your inbox within a minute',
           'b_sujets': '%d complete tests per pack, in the current official format',
           'b_chrono': 'Taken online with a timer, exactly like exam day',
           'b_note': 'Listening and reading marked instantly',
           'b_699': ', with an estimated score out of 699',
           'b_nclc': ' and your NCLC level',
           'b_prod': 'Writing and speaking: a marking guide with the official grids, or send them to Olivier',
           'b_packs': '%d packs, all different: no exercise is ever repeated',
           'etapes_t': 'How it works',
           'etapes': [('Try it free', 'Take the listening paper of Test 1, timed and marked, in exchange for your email.'),
                      ('Get your pack', 'Pay securely by card or a local payment method: your pack arrives by email at once. Pack 1, the one with the free test, comes last.'),
                      ('Train like on exam day', 'Six complete tests, online with a timer or on paper, with the audio.'),
                      ('Track your progress', 'Your marks are saved in My courses, test after test.')],
           'pack_t': 'What you get in each pack', 'final_t': 'Ready to see where you stand?',
           'final_p': 'Start with the free listening paper: in under an hour you will know where you stand on the real format.',
           'exemple': 'Example result', 'q': 'Question', 'enligne': 'Online exam',
           'liste_essai': 'Every exam has a free listening paper: try it before you buy.'},
    'fr': {'dir': 'fr/examens', 'racine': '../../', 'autre': 'en', 'locale': 'fr_FR', 'home': 'fr/index.html',
           'accueil': 'Accueil', 'liste': 'Préparation aux examens', 'retour': 'Retour à la boutique',
           'acheter': 'Acheter', 'format': "Format de l'examen", 'format_s': 'épreuves, durées, notation', 'ecrit': 'Épreuves collectives : %s d’affilée.',
           'prep': 'préparation', 'source': 'Source :', 'nclc': 'Niveaux NCLC',
           'autres': "Autres sujets d'entraînement",
           'packs': '%d packs, tous différents : chaque achat vous envoie le suivant.',
           'tous': "Tous les sujets d'entraînement", 'groupes': {'delf': 'DELF et DALF', 'tcf': 'TCF', 'tef': 'TEF'},
           'liste_titre': "Sujets d'entraînement DELF, DALF, TCF et TEF",
           'liste_desc': "Des sujets complets au format officiel du DELF, du DALF, du TCF et du TEF, à passer en "
                         "ligne avec minuteur, avec guides de correction et audio.",
           'voir': 'Voir le format et le pack',
           'legal': 'Le DELF, le DALF et le TCF sont des diplômes et des tests de France Éducation '
                    'international ; le TEF est un test de la CCI Paris Île-de-France. Pas à Pas FRENCH est une '
                    "préparation indépendante, et ses sujets d'entraînement ne sont approuvés par aucun des deux.",
           'langue': 'English version', 'politique': 'fr/conditions.html', 'politique_nom': 'Conditions',
           'essai': 'Essayer la compréhension orale gratuitement', 'essai_court': 'Essai gratuit', 'obtenir': 'Obtenir un pack',
           'essai_note': 'Sans carte bancaire · le lien arrive dans votre boîte e-mail en une minute',
           'b_sujets': '%d sujets complets par pack, au format officiel actuel',
           'b_chrono': 'En ligne, chronométrés, exactement comme le jour de l’examen',
           'b_note': 'Compréhensions orale et écrite notées immédiatement',
           'b_699': ', avec un score estimé sur 699',
           'b_nclc': ' et votre niveau NCLC',
           'b_prod': 'Expressions écrite et orale : un corrigé avec les grilles officielles, ou la correction par Olivier',
           'b_packs': '%d packs, tous différents : aucun exercice n’est jamais répété',
           'etapes_t': 'Comment ça marche',
           'etapes': [('Essayez gratuitement', 'Passez la compréhension orale du sujet 1, chronométrée et notée, contre votre e-mail.'),
                      ('Recevez votre pack', 'Paiement sécurisé par carte ou moyen de paiement local : votre pack arrive aussitôt par e-mail. Le pack 1, celui de l’essai gratuit, vient en dernier.'),
                      ('Entraînez-vous comme le jour J', 'Six sujets complets, en ligne avec minuteur ou sur papier, avec les écoutes.'),
                      ('Suivez vos progrès', 'Vos notes sont gardées dans Mes cours, sujet après sujet.')],
           'pack_t': 'Ce que contient chaque pack', 'final_t': 'Prêt à savoir où vous en êtes ?',
           'final_p': 'Commencez par la compréhension orale gratuite : en moins d’une heure, vous saurez où vous en êtes sur le vrai format.',
           'exemple': 'Exemple de résultat', 'q': 'Question', 'enligne': 'Examen en ligne',
           'liste_essai': 'Chaque examen a sa compréhension orale gratuite : essayez avant d’acheter.'},
}

e = lambda s: html.escape(str(s), quote=True)


def lire():
    r = subprocess.run(['node', '-e', LIRE, *(os.path.join(ICI, 'js', f) for f in
                        ('products.js', 'exam-formats.js', 'exam-formats-fr.js'))],
                       capture_output=True, text=True, encoding='utf-8')
    if r.returncode:
        sys.exit('Lecture des catalogues impossible :\n' + r.stderr[-800:])
    return json.loads(r.stdout)


def version():
    m = re.search(r'css/style\.css\?v=([\w.-]+)', open(os.path.join(ICI, 'index.html'), encoding='utf-8').read())
    return m.group(1) if m else '1'


def groupe(p):
    return 'tcf' if p['level'] == 'TCF' else 'tef' if p['level'] == 'TEF' else 'delf'


PAIEMENT = {'en': 'Secure payment by card, Apple Pay, Google Pay, MTN MoMo or Orange Money',
            'fr': 'Paiement sécurisé par carte, Apple Pay, Google Pay, MTN MoMo ou Orange Money'}


def prix_texte(p, lg):
    xaf = '{:,}'.format(p['xaf']).replace(',', ' ')
    return '%s FCFA · $%s' % (xaf, p['usd']) if lg == 'fr' else '$%s · %s FCFA' % (p['usd'], xaf)


def prix(p, lg):
    """Le prix dans la devise du visiteur (js/devise.js) ; en dollars et FCFA pour qui n'a pas JavaScript."""
    return '<span data-usd="%s" data-xaf="%s">%s</span>' % (p['usd'], p['xaf'], prix_texte(p, lg))


def url(lg, nom):
    return '%s/%s/%s' % (SITE, T[lg]['dir'], nom)


def texte(p, c, lg, cle):
    return (c['EF'].get(p['id'], {}).get(cle) if lg == 'fr' else None) or p.get(cle, '')


def format_de(p, c, lg):
    f = (c['FF'] if lg == 'fr' else c['FE'])
    x = (f.get(p['format'][0]) or {}).get(p['format'][1])
    return x, (x or {}).get('source') or f.get('source')


def format_html(x, src, lg):
    t = T[lg]
    if not x:
        return ''
    lignes = ''.join(
        '<tr><th>%s<span>%s%s%s</span></th><td>%s</td></tr>' % (
            e(q['name']), e(q['time']), (' · /%s' % q['marks']) if q.get('marks') else '',
            ('<br>%s : %s' if lg == 'fr' else '<br>%s: %s') % (t['prep'], e(q['prep'])) if q.get('prep') else '',
            e(q['detail'])) for q in x['papers'])
    h = '<h2>%s</h2>\n<div class="exam-format exam-format-page"><table>%s</table>\n<p>%s%s.</p>' % (
        t['format'], lignes, (t['ecrit'] % e(x['written']) + ' ') if x.get('written') else '', e(x['pass']))
    n = x.get('nclc')
    if n:
        tete = ''.join('<th>%s</th>' % e(r['name']) for r in n['rows'])
        corps = ''.join('<tr%s><th>%s</th>%s</tr>' % (' class="t7"' if l == '7' else '', e(l),
                        ''.join('<td>%s</td>' % e(r['scores'][i]) for r in n['rows']))
                        for i, l in reversed(list(enumerate(n['levels']))))
        h += ('\n<h3>%s</h3>\n<p class="nclc-target"><strong>%s</strong></p>\n<div class="nclc-wrap"><table class="nclc">'
              '<tr><th>NCLC</th>%s</tr>%s</table></div>\n<p>%s %s %s.</p>') % (
            t['nclc'], e(n['target']), tete, corps, e(n['note']), t['source'], e(n['source']))
    h += '\n<p class="exam-source">%s %s</p></div>' % (t['source'], e(src)) if src else '</div>'
    return h


def format_replie(x, src, lg):
    """Le format de l'examen replié sous un titre cliquable : le texte reste dans la page (Google le lit)."""
    h = format_html(x, src, lg)
    if not h:
        return ''
    h = h.replace('<h2>%s</h2>\n' % T[lg]['format'], '', 1)
    return '<details class="syl exam-format-d"><summary><b>%s</b><span>%s</span></summary>%s</details>' % (
        T[lg]['format'], T[lg]['format_s'], h)


def tete(lg, titre, desc, canon, alt_en, alt_fr, ld, v):
    r = T[lg]['racine']
    return '''<!doctype html>
<html lang="%(lg)s">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="canonical" href="%(canon)s">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <meta http-equiv="Content-Security-Policy" content="%(csp)s">
  <meta name="theme-color" content="#1d2f6f">
  <title>%(titre)s</title>
  <meta name="description" content="%(desc)s">
  <meta property="og:url" content="%(canon)s">
  <meta property="og:site_name" content="Pas à Pas FRENCH">
  <meta property="og:locale" content="%(locale)s">
  <meta property="og:type" content="website">
  <meta property="og:title" content="%(titre)s">
  <meta property="og:description" content="%(desc)s">
  <meta property="og:image" content="%(site)s/img/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="alternate" hreflang="en" href="%(alt_en)s">
  <link rel="alternate" hreflang="fr" href="%(alt_fr)s">
  <link rel="alternate" hreflang="x-default" href="%(alt_en)s">
  <link rel="icon" href="%(r)simg/favicon.svg" type="image/svg+xml">
  <link rel="icon" href="%(r)simg/favicon-48.png" sizes="48x48" type="image/png">
  <link rel="manifest" href="%(man)s">
  <link rel="apple-touch-icon" href="%(r)simg/apple-touch-icon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="%(r)scss/style.css?v=%(v)s">
  <script type="application/ld+json">%(ld)s</script>
</head>
<body>
''' % dict(lg=lg, canon=canon, csp=CSP, titre=e(titre), desc=e(desc), locale=T[lg]['locale'], site=SITE,
           alt_en=alt_en, alt_fr=alt_fr, r=r, v=v,
           man=r + ('fr/' if lg == 'fr' else '') + 'manifest.webmanifest', ld=json.dumps(ld, ensure_ascii=False, separators=(',', ':')))


def entete(lg, autre_lien):
    t, r = T[lg], T[lg]['racine']
    autre = t['autre']
    return '''<header class="header">
  <div class="container header-inner">
    <a href="%(r)s%(home)s" class="logo" aria-label="Pas à Pas FRENCH">
      <span class="logo-flag" aria-hidden="true"><i></i><i></i><i></i></span>
      Pas à Pas <span class="logo-sub">French</span>
    </a>
    <a class="lang-link" href="%(autre_lien)s" data-lang="%(autre)s" hreflang="%(autre)s" lang="%(autre)s" title="%(langue)s">%(AUTRE)s</a>
    <a class="btn btn-ghost mini" href="%(r)s%(home)s#exams">%(retour)s</a>
  </div>
%(menu)s</header>
''' % dict(r=r, home=t['home'], autre_lien=autre_lien, autre=autre, AUTRE=autre.upper(), langue=t['langue'],
           retour=t['retour'], menu=HB.menu(lg, r, 'exams'))


def pied(lg, v):
    t, r = T[lg], T[lg]['racine']
    # le pied de l'accueil, plus la mention propre aux sujets d'examen
    pied_ = re.sub(r'(<p class="legal legal-text">).*?(© )', lambda m: m.group(1) + e(t['legal']) + ' ' + m.group(2),
                   HB.pied(lg, r), count=1, flags=re.S)
    return pied_ + '''<script src="%sjs/i18n.js?v=%s"></script>
<script src="%sjs/essai.js?v=%s"></script>
<script src="%sjs/devise.js?v=%s"></script>
<script src="%sjs/pwa.js?v=%s"></script>
</body>
</html>
''' % (r, v, r, v, r, v, r, v)


def fil(lg, nom=None):
    t, r = T[lg], T[lg]['racine']
    h = '<nav class="crumbs" aria-label="breadcrumb"><a href="%s%s">%s</a> › ' % (r, t['home'], t['accueil'])
    return h + ('<a href="index.html">%s</a> › <span>%s</span></nav>' % (t['liste'], e(nom)) if nom
                else '<span>%s</span></nav>' % t['liste'])


def fil_ld(lg, nom=None, page=None):
    t = T[lg]
    els = [{'@type': 'ListItem', 'position': 1, 'name': t['accueil'], 'item': SITE + ('/fr/' if lg == 'fr' else '/')},
           {'@type': 'ListItem', 'position': 2, 'name': t['liste'], 'item': url(lg, '')}]
    if nom:
        els.append({'@type': 'ListItem', 'position': 3, 'name': nom, 'item': page})
    return {'@type': 'BreadcrumbList', 'itemListElement': els}



def ecoute(p, c):
    """La compréhension orale du format (en français : la page d'examen est en français) : nom,
    durée et nombre de questions, tels que l'atelier les a écrits."""
    x = (c['FF'].get(p['format'][0]) or {}).get(p['format'][1]) or {}
    q = (x.get('papers') or [{}])[0]
    n = re.search(r'(\d+) questions', q.get('detail', ''))
    return q.get('name', 'Compréhension orale'), q.get('time', ''), int(n.group(1)) if n else None, bool(x.get('nclc'))


def maquette(p, c, lg):
    """Le visuel de l'examen en ligne : une épreuve en cours et un exemple de résultat. Décor seulement
    (aria-hidden) : ni question ni réponse n'y sont écrites, les choix sont des barres grises."""
    t = T[lg]
    nom, duree, n, nclc = ecoute(p, c)
    g = groupe(p)
    if g == 'tcf':
        res = '<b>512 <small>/ 699</small></b><span>%sC1</span>' % ('NCLC 8 · ' if nclc else '')
    elif g == 'tef':
        res = '<b>C1</b><span>%s</span>' % ('NCLC 8' if nclc else '')
    else:
        res = '<b>18 <small>/ 25</small></b><span>%s</span>' % e(nom)
    pas = min(12, n) if n else 12
    return ('<div class="mock" aria-hidden="true">'
            '<div class="mock-bar"><i></i><i></i><i></i><span>%(examen)s · %(nom)s</span></div>'
            '<div class="mock-body"><div class="mock-top"><span>%(q)s %(pas)d%(sur)s</span><span class="mock-timer">%(chrono)s</span></div>'
            '<div class="mock-prog"><b style="width:%(pc)d%%"></b></div>'
            '<div class="mock-audio"><span class="mock-play"></span>%(ondes)s</div>'
            '<div class="mock-opts"><p><i></i><s style="width:72%%"></s></p><p class="on"><i></i><s style="width:58%%"></s></p>'
            '<p><i></i><s style="width:80%%"></s></p><p><i></i><s style="width:64%%"></s></p></div></div>'
            '<div class="mock-result"><small>%(exemple)s</small>%(res)s</div></div>') % dict(
        examen=e(p['exam']), nom=e(nom), q=t['q'], pas=pas, sur=(' / %d' % n) if n else '',
        chrono='24:35', pc=int(100 * pas / n) if n else 30,
        ondes=''.join('<i style="height:%d%%"></i>' % h for h in (30, 55, 80, 45, 95, 60, 35, 70, 90, 50, 25, 65, 85, 40, 60, 30)),
        exemple=t['exemple'], res=res)


def avantages(p, c, lg, court=False):
    t = T[lg]
    x, _ = format_de(p, c, lg)
    note = t['b_note'] + (t['b_699'] if groupe(p) == 'tcf' else '') + (t['b_nclc'] if (x or {}).get('nclc') else '')
    items = ([] if court else [t['b_sujets'] % 6]) + [t['b_chrono'], note, t['b_prod']]
    if p.get('packs'):
        items.append(t['b_packs'] % p['packs'])
    coche = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6L20.1 8.4 18.7 7z"/></svg>'
    return '<ul class="lp-checks">%s</ul>' % ''.join('<li>%s%s</li>' % (coche, e(i)) for i in items)


def boutons(p, lg, clair=False):
    t, r = T[lg], T[lg]['racine']
    return ('<div class="lp-cta"><button type="button" class="btn btn-rouge btn-lg" data-essai="%s" data-essai-nom="%s">%s</button>'
            '<a class="btn %s btn-lg" href="%s%s?buy=%s#exams">%s · %s</a></div>') % (
        p['id'], e(p['exam']), t['essai'], 'btn-clair' if clair else 'btn-ghost', r, t['home'], p['id'], t['obtenir'],
        '<span data-usd="%s" data-xaf="%s">%s</span>' % (
            p['usd'], p['xaf'], ('%s FCFA' % '{:,}'.format(p['xaf']).replace(',', '\u202f')) if lg == 'fr' else '$%s' % p['usd']))


def etapes(lg):
    t = T[lg]
    return '<section class="container lp-steps"><h2 class="section-title">%s</h2><ol>%s</ol></section>' % (
        t['etapes_t'], ''.join('<li><b>%d</b><h3>%s</h3><p>%s</p></li>' % (i + 1, e(a), e(b)) for i, (a, b) in enumerate(t['etapes'])))


def bande_essai(c, lg):
    """La bande de la section examens des accueils : avantages, essai gratuit, visuel (repères essai:)."""
    t = T[lg]
    p = next(q for q in c['E'] if q['id'] == 'tcf-canada')
    coche = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6L20.1 8.4 18.7 7z"/></svg>'
    items = [t['b_sujets'] % 6, t['b_chrono'], t['b_note'] + (' (TCF and TEF: estimated level and NCLC)' if lg == 'en' else ' (TCF et TEF : niveau estimé et NCLC)'), t['b_prod']]
    return ('<!-- essai:debut -->\n    <div class="trial-band"><div class="trial-text"><p class="eyebrow">%s</p><h3>%s</h3>'
            '<ul class="lp-checks">%s</ul><div class="lp-cta"><button type="button" class="btn btn-rouge btn-lg" data-essai="">%s</button></div>'
            '<p class="lp-note">%s</p></div><div class="trial-visual">%s</div></div>\n    <!-- essai:fin -->') % (
        t['enligne'], t['liste_essai'], ''.join('<li>%s%s</li>' % (coche, e(i)) for i in items), t['essai'],
        t['essai_note'], maquette(p, c, lg))


def visuel_accueil(c, lg):
    p = next(q for q in c['E'] if q['id'] == 'tcf-canada')
    return '<!-- maquette:debut -->%s<!-- maquette:fin -->' % maquette(p, c, lg)

def page_examen(p, c, lg, v):
    t, r = T[lg], T[lg]['racine']
    nom, desc, cont = texte(p, c, lg, 'name'), texte(p, c, lg, 'desc'), texte(p, c, lg, 'contents')
    x, src = format_de(p, c, lg)
    canon = url(lg, p['id'] + '.html')
    autre_lien = ('%sfr/examens/%s.html' % (r, p['id'])) if lg == 'en' else ('%sexams/%s.html' % (r, p['id']))
    premiere = re.split(r'(?<=\.)\s', desc, maxsplit=1)[0]
    meta = '%s %s.' % (premiere, prix_texte(p, lg))
    offres = [{'@type': 'Offer', 'price': str(p['usd']), 'priceCurrency': 'USD', 'url': canon,
               'availability': 'https://schema.org/InStock', 'category': 'Paid'},
              {'@type': 'Offer', 'price': str(p['xaf']), 'priceCurrency': 'XAF', 'url': canon,
               'availability': 'https://schema.org/InStock', 'category': 'Paid'}]
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'Course', 'name': nom, 'description': desc, 'inLanguage': lg, 'url': canon,
         'provider': {'@type': 'EducationalOrganization', 'name': 'Pas à Pas FRENCH', 'url': SITE + '/'},
         'offers': offres, 'hasCourseInstance': {'@type': 'CourseInstance', 'courseMode': 'Online'}},
        fil_ld(lg, nom, canon)]}
    soeurs = [q for q in c['E'] if groupe(q) == groupe(p) and q['id'] != p['id'] and q.get('ready') is not False]
    autres = ''.join('<li><a href="%s.html">%s</a></li>' % (q['id'], e(q['exam'])) for q in soeurs)
    off = (x or {}).get('official')
    corps = '''<main class="exam-lp">
<section class="lp-hero"><div class="container lp-hero-inner">
<div class="lp-hero-text">
%(fil)s
<p class="eyebrow">%(niveau)s</p>
<h1>%(nom)s</h1>
%(off)s<p class="lp-lead">%(premiere)s</p>
%(avantages)s
%(boutons)s
<p class="lp-note">%(note)s</p>
</div>
<div class="lp-hero-visual">%(maquette)s</div>
</div></section>
<section class="container lp-pack">
<h2 class="section-title">%(pack_t)s</h2>
<p class="exam-levels">%(cont)s</p>
<p class="clamp4">%(desc)s</p>
<div class="exam-page-buy"><span class="price">%(prix)s</span><a class="btn btn-primary" href="%(r)s%(home)s?buy=%(id)s#exams">%(acheter)s</a></div>
<p class="lp-note" data-paiement="">%(paiement)s</p>
<p class="exam-packs">%(packs)s</p>
%(format)s
</section>
<section class="lp-final"><div class="container">
<h2>%(final_t)s</h2><p>%(final_p)s</p>
%(boutons_clairs)s
</div></section>
<section class="container lp-others">
<h2>%(autres_t)s</h2>
<ul class="exam-links-list">%(autres)s<li><a href="index.html">%(tous)s</a></li></ul>
</section>
</main>
''' % dict(fil=fil(lg, nom), niveau=e(p['level']), nom=e(nom), premiere=e(premiere),
           off=('<p class="exam-official" lang="fr">%s</p>\n' % e(off)) if off else '', cont=e(cont), desc=e(desc),
           avantages=avantages(p, c, lg, court=True), boutons=boutons(p, lg, clair=True), note=t['essai_note'],
           maquette=maquette(p, c, lg), pack_t=t['pack_t'],
           prix=prix(p, lg), paiement=PAIEMENT[lg], r=r, home=t['home'], id=p['id'], acheter=t['acheter'],
           packs=t['packs'] % p['packs'] if p.get('packs') else '', format=format_replie(x, src, lg),
           final_t=t['final_t'], final_p=t['final_p'], boutons_clairs=boutons(p, lg, clair=True),
           autres_t=t['autres'], autres=autres, tous=t['tous'])
    alt_en, alt_fr = url('en', p['id'] + '.html'), url('fr', p['id'] + '.html')
    return (tete(lg, '%s | Pas à Pas FRENCH' % nom, meta, canon, alt_en, alt_fr, ld, v)
            + entete(lg, autre_lien) + corps + pied(lg, v))



# ---- Pages par objectif (Olivier, 08/12/2026) : un projet, les examens qui y mènent, l'essai gratuit.
# Les textes reprennent ceux de « Quel examen vous faut-il ? » des accueils ; les examens, leurs noms,
# contenus et prix viennent de products.js, la cible NCLC de exam-formats(-fr).js.
OBJECTIFS = [
    {'id': {'en': 'immigrate-to-canada', 'fr': 'immigrer-au-canada'}, 'examens': ['tcf-canada', 'tef-canada', 'tcf-quebec'],
     'titre': {'en': 'Immigrate to Canada or Québec', 'fr': 'Immigrer au Canada ou au Québec'},
     'texte': {'en': 'The TCF Canada and the TEF Canada, the TCF Québec and the TEF Québec (TEFAQ) give the French scores required '
                     'for immigration applications (NCLC levels or the Québec scale). Each program sets its own minimum level, so '
                     'check the current rules with the relevant authority.',
               'fr': 'Le TCF Canada et le TEF Canada, le TCF Québec et le TEF Québec (TEFAQ) donnent les résultats de français '
                     'exigés pour les demandes d’immigration (niveaux NCLC ou échelle québécoise). Chaque programme fixe son '
                     'propre niveau minimum : vérifiez les règles en vigueur auprès de l’autorité concernée.'},
     'nclc': 'tcf-canada'},
    {'id': {'en': 'france-residence-citizenship', 'fr': 'sejour-nationalite-france'}, 'examens': ['tcf-irn', 'tef-irn'],
     'titre': {'en': 'Residence permit or citizenship in France', 'fr': 'Titre de séjour ou nationalité française'},
     'texte': {'en': 'The TCF IRN and the TEF IRN are the tests for residence permits and citizenship in France. Each program '
                     'sets its own minimum level, so check the current rules with the relevant authority.',
               'fr': 'Le TCF IRN et le TEF IRN sont les tests des titres de séjour et de la nationalité en France. Chaque '
                     'programme fixe son propre niveau minimum : vérifiez les règles en vigueur auprès de l’autorité concernée.'}},
    {'id': {'en': 'study-in-french', 'fr': 'etudier-en-francais'}, 'examens': ['delf-b2', 'dalf-c1', 'tcf-dap', 'tef-etudes'],
     'titre': {'en': 'Study at a French-speaking university', 'fr': 'Étudier dans une université francophone'},
     'texte': {'en': 'DELF B2 is the level many universities require of international students. In France, DALF C1 or C2 '
                     'exempts you from the language test for admission. To apply for the first year of an undergraduate '
                     'degree in France, you need the TCF DAP or the TEF Études.',
               'fr': 'Le DELF B2 est le niveau demandé par beaucoup d’universités aux étudiants internationaux. En France, le '
                     'DALF C1 ou C2 dispense du test de langue à l’admission. Pour une demande d’admission en première année '
                     'de licence en France, il faut le TCF DAP ou le TEF Études.'}},
]
OBJ_T = {'en': {'eyebrow': 'Your goal', 'examens': 'The exams for this goal', 'choisir': 'Which one?',
                'details': 'Format and details', 'buts': 'Other goals', 'par': 'per test'},
         'fr': {'eyebrow': 'Votre projet', 'examens': 'Les examens pour ce projet', 'choisir': 'Lequel choisir ?',
                'details': 'Format et détails', 'buts': 'Autres projets', 'par': 'le sujet'}}


def par_sujet(p):
    xaf = int(round(p['xaf'] / 6 / 25) * 25)
    return '<span data-usd="%.2f" data-xaf="%d">$%.2f · %s FCFA</span>' % (
        p['usd'] / 6, xaf, p['usd'] / 6, '{:,}'.format(xaf).replace(',', ' '))


def page_objectif(o, c, lg, v):
    t, r, ot = T[lg], T[lg]['racine'], OBJ_T[lg]
    ps = [next(q for q in c['E'] if q['id'] == i) for i in o['examens']]
    ps = [p for p in ps if p.get('ready') is not False]
    canon = url(lg, o['id'][lg] + '.html')
    titre = o['titre'][lg]
    cible = ''
    if o.get('nclc'):
        x, _ = format_de(next(q for q in c['E'] if q['id'] == o['nclc']), c, lg)
        if x and x.get('nclc'):
            cible = '<p class="lp-lead"><b>%s</b></p>' % e(x['nclc']['target'])
    cartes = ''.join(
        '<li class="obj-card"><p class="eyebrow">%s</p><h3>%s</h3><p>%s</p><p class="price">%s<small class="per-test">%s %s</small></p>'
        '<div class="lp-cta"><button type="button" class="btn btn-rouge mini" data-essai="%s" data-essai-nom="%s">%s</button>'
        '<a class="btn btn-ghost mini" href="%s.html">%s</a></div></li>' % (
            e(p['level']), e(texte(p, c, lg, 'name')), e(texte(p, c, lg, 'contents')), prix(p, lg), par_sujet(p), ot['par'],
            p['id'], e(p['exam']), t['essai_court'], p['id'], ot['details']) for p in ps)
    autres = ''.join('<li><a href="%s.html">%s</a></li>' % (x['id'][lg], e(x['titre'][lg])) for x in OBJECTIFS if x is not o)
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'ItemList', 'name': titre, 'itemListElement': [
            {'@type': 'ListItem', 'position': i + 1, 'url': url(lg, p['id'] + '.html'), 'name': texte(p, c, lg, 'name')}
            for i, p in enumerate(ps)]}, fil_ld(lg, titre, canon)]}
    corps = """<main class="exam-lp">
<section class="lp-hero"><div class="container lp-hero-inner">
<div class="lp-hero-text">
%(fil)s
<p class="eyebrow">%(eyebrow)s</p>
<h1>%(titre)s</h1>
<p class="lp-lead">%(texte)s</p>
%(cible)s
<div class="lp-cta"><button type="button" class="btn btn-rouge btn-lg" data-essai="%(premier)s" data-essai-nom="%(premier_nom)s">%(essai)s</button></div>
<p class="lp-note">%(note)s</p>
</div>
<div class="lp-hero-visual">%(maquette)s</div>
</div></section>
<section class="container lp-pack"><h2 class="section-title">%(examens)s</h2><ul class="obj-cards">%(cartes)s</ul></section>
%(etapes)s
<section class="container lp-others"><h2>%(buts)s</h2><ul class="exam-links-list">%(autres)s<li><a href="index.html">%(tous)s</a></li></ul></section>
</main>
""" % dict(fil=fil(lg, titre), eyebrow=ot['eyebrow'], titre=e(titre), texte=e(o['texte'][lg]), cible=cible,
           premier=ps[0]['id'], premier_nom=e(ps[0]['exam']), essai=t['essai'], note=t['essai_note'],
           maquette=maquette(ps[0], c, lg), examens=ot['examens'], cartes=cartes, etapes=etapes(lg), buts=ot['buts'],
           autres=autres, tous=t['tous'])
    autre = 'fr' if lg == 'en' else 'en'
    autre_lien = r + ('fr/examens/' if lg == 'en' else 'exams/') + o['id'][autre] + '.html'
    meta = o['texte'][lg].split('. ')[0] + '.'
    return (tete(lg, '%s | Pas à Pas FRENCH' % titre, meta, canon, url('en', o['id']['en'] + '.html'),
                 url('fr', o['id']['fr'] + '.html'), ld, v) + entete(lg, autre_lien) + corps + pied(lg, v))

def page_liste(c, lg, v):
    t, r = T[lg], T[lg]['racine']
    vendus = [p for p in c['E'] if p.get('ready') is not False]
    canon = url(lg, '')
    blocs = ''
    for g in ('delf', 'tcf', 'tef'):
        ps = [p for p in vendus if groupe(p) == g]
        if not ps:
            continue
        blocs += '<h2>%s</h2>\n<ul class="exam-index">%s</ul>\n' % (t['groupes'][g], ''.join(
            '<li><a href="%s.html"><strong>%s</strong></a><span>%s</span><span class="price">%s</span>'
            '<span class="exam-index-cta"><button type="button" class="btn btn-rouge mini" data-essai="%s" data-essai-nom="%s">%s</button>'
            '<a class="btn btn-ghost mini" href="%s.html">%s</a></span></li>'
            % (p['id'], e(texte(p, c, lg, 'name')), e(texte(p, c, lg, 'contents')), prix(p, lg), p['id'], e(p['exam']),
               t['essai_court'], p['id'], t['voir']) for p in ps))
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'ItemList', 'name': t['liste_titre'], 'itemListElement': [
            {'@type': 'ListItem', 'position': i + 1, 'url': url(lg, p['id'] + '.html'),
             'name': texte(p, c, lg, 'name')} for i, p in enumerate(vendus)]},
        fil_ld(lg)]}
    p0 = next(q for q in c['E'] if q['id'] == 'tcf-canada')
    corps = '''<main class="exam-lp">
<section class="lp-hero"><div class="container lp-hero-inner">
<div class="lp-hero-text">
%s
<h1>%s</h1>
<p class="lp-lead">%s</p>
<p class="lp-lead"><b>%s</b></p>
</div>
<div class="lp-hero-visual">%s</div>
</div></section>
<section class="container exam-page">
<ul class="goal-links">%s</ul>
%s</section>
%s
</main>
''' % (fil(lg), t['liste_titre'], t['liste_desc'], t['liste_essai'], maquette(p0, c, lg),
       ''.join('<li><a href="%s.html"><b>%s</b><span>%s</span></a></li>' % (o['id'][lg], e(o['titre'][lg]), e(', '.join(
           next(q['exam'] for q in c['E'] if q['id'] == i) for i in o['examens']))) for o in OBJECTIFS), blocs, etapes(lg))
    autre_lien = r + ('fr/examens/index.html' if lg == 'en' else 'exams/index.html')
    return (tete(lg, '%s | Pas à Pas FRENCH' % t['liste_titre'], t['liste_desc'], canon,
                 url('en', ''), url('fr', ''), ld, v) + entete(lg, autre_lien) + corps + pied(lg, v))


def poser(chemin, bloc, avant):
    h = open(chemin, encoding='utf-8').read()
    if DEBUT in h:
        h = re.sub(re.escape(DEBUT) + '.*?' + re.escape(FIN), lambda m: bloc, h, count=1, flags=re.S)
    else:
        if avant not in h:
            sys.exit('Repère introuvable dans %s : %s' % (chemin, avant))
        h = h.replace(avant, bloc + '\n' + avant, 1)
    open(chemin, 'w', encoding='utf-8').write(h)


def poser_entre(chemin, debut, fin, bloc):
    h = open(chemin, encoding='utf-8').read()
    if debut not in h or fin not in h:
        sys.exit('Repères %s … %s introuvables dans %s' % (debut, fin, chemin))
    h = re.sub(re.escape(debut) + '.*?' + re.escape(fin), lambda m: bloc, h, count=1, flags=re.S)
    open(chemin, 'w', encoding='utf-8').write(h)


def liens_accueil(c, lg):
    t = T[lg]
    vendus = [p for p in c['E'] if p.get('ready') is not False]
    base = 'examens/' if lg == 'fr' else 'exams/'
    return '%s\n  <nav class="container exam-links" aria-label="%s"><h4><a href="%sindex.html">%s</a></h4><ul>%s</ul></nav>\n  %s' % (
        DEBUT, e(t['liste']), base, t['tous'],
        ''.join('<li><a href="%s%s.html">%s</a></li>' % (base, p['id'], e(p['exam'])) for p in vendus), FIN)


def plan(c):
    vendus = [p for p in c['E'] if p.get('ready') is not False]
    paires = [('index.html', 'index.html')] + [(p['id'] + '.html',) * 2 for p in vendus] + [
        (o['id']['en'] + '.html', o['id']['fr'] + '.html') for o in OBJECTIFS]
    out = []
    for n, nf in paires:
        en_, fr_ = url('en', n), url('fr', nf)
        en_, fr_ = (en_[:-len('index.html')], fr_[:-len('index.html')]) if n == 'index.html' else (en_, fr_)
        alt = ('\n    <xhtml:link rel="alternate" hreflang="en" href="%s"/>'
               '\n    <xhtml:link rel="alternate" hreflang="fr" href="%s"/>'
               '\n    <xhtml:link rel="alternate" hreflang="x-default" href="%s"/>') % (en_, fr_, en_)
        jour = datetime.date.today().isoformat()
        out += ['  <url>\n    <loc>%s</loc>\n    <lastmod>%s</lastmod>%s\n  </url>' % (u, jour, alt) for u in (en_, fr_)]
    return '%s\n%s\n  %s' % (DEBUT, '\n'.join(out), FIN)


def main():
    c, v = lire(), version()
    n = 0
    for lg in ('en', 'fr'):
        d = os.path.join(ICI, *T[lg]['dir'].split('/'))
        os.makedirs(d, exist_ok=True)
        for p in c['E']:
            if p.get('ready') is False:
                continue
            open(os.path.join(d, p['id'] + '.html'), 'w', encoding='utf-8').write(page_examen(p, c, lg, v))
            n += 1
        open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(page_liste(c, lg, v))
        for o in OBJECTIFS:
            open(os.path.join(d, o['id'][lg] + '.html'), 'w', encoding='utf-8').write(page_objectif(o, c, lg, v))
            n += 1
        accueil = os.path.join(ICI, *T[lg]['home'].split('/'))
        poser(accueil, liens_accueil(c, lg), '<div class="container legal-row">')
        poser_entre(accueil, '<!-- maquette:debut -->', '<!-- maquette:fin -->', visuel_accueil(c, lg))
        poser_entre(accueil, '<!-- essai:debut -->', '<!-- essai:fin -->', bande_essai(c, lg))
    poser(os.path.join(ICI, 'sitemap.xml'), plan(c), '</urlset>')
    print('%d pages d’examen et 2 listes écrites (cache v=%s) ; liens des accueils et sitemap.xml à jour.' % (n, v))


if __name__ == '__main__':
    main()
