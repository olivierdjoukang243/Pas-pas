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
       "media-src 'self' data: blob:; connect-src 'self' https://api.pasapasfrench.com; frame-src 'none'; "
       "object-src 'none'; base-uri 'self'; form-action 'self' https://api.pasapasfrench.com")

# L'habillage, dans les deux langues (aucun contenu d'examen ici).
T = {
    'en': {'dir': 'exams', 'racine': '../', 'autre': 'fr', 'locale': 'en_US', 'home': 'index.html',
           'accueil': 'Home', 'liste': 'Practice tests', 'retour': 'Back to the shop', 'acheter': 'Buy',
           'format': 'Test format', 'ecrit': 'Written sections: %s in one sitting.', 'prep': 'preparation time',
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
           'langue': 'Version française', 'politique': 'policies.html', 'politique_nom': 'Policies'},
    'fr': {'dir': 'fr/examens', 'racine': '../../', 'autre': 'en', 'locale': 'fr_FR', 'home': 'fr/index.html',
           'accueil': 'Accueil', 'liste': 'Préparation aux examens', 'retour': 'Retour à la boutique',
           'acheter': 'Acheter', 'format': "Format de l'examen", 'ecrit': 'Épreuves collectives : %s d’affilée.',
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
           'langue': 'English version', 'politique': 'fr/conditions.html', 'politique_nom': 'Conditions'},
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


def prix(p, lg):
    xaf = '{:,}'.format(p['xaf']).replace(',', ' ')
    return '$%s · %s FCFA' % (p['usd'], xaf)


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
  <link rel="apple-touch-icon" href="%(r)simg/apple-touch-icon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="%(r)scss/style.css?v=%(v)s">
  <script type="application/ld+json">%(ld)s</script>
</head>
<body>
''' % dict(lg=lg, canon=canon, csp=CSP, titre=e(titre), desc=e(desc), locale=T[lg]['locale'], site=SITE,
           alt_en=alt_en, alt_fr=alt_fr, r=r, v=v, ld=json.dumps(ld, ensure_ascii=False, separators=(',', ':')))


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
</header>
''' % dict(r=r, home=t['home'], autre_lien=autre_lien, autre=autre, AUTRE=autre.upper(), langue=t['langue'],
           retour=t['retour'])


def pied(lg, v):
    t, r = T[lg], T[lg]['racine']
    return '''<footer class="footer">
  <div class="container legal-row"><p class="legal legal-text">%s · <a href="%s%s">%s</a></p></div>
</footer>
<script src="%sjs/i18n.js?v=%s"></script>
</body>
</html>
''' % (e(t['legal']), r, t['politique'], t['politique_nom'], r, v)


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


def page_examen(p, c, lg, v):
    t, r = T[lg], T[lg]['racine']
    nom, desc, cont = texte(p, c, lg, 'name'), texte(p, c, lg, 'desc'), texte(p, c, lg, 'contents')
    x, src = format_de(p, c, lg)
    canon = url(lg, p['id'] + '.html')
    autre_lien = ('%sfr/examens/%s.html' % (r, p['id'])) if lg == 'en' else ('%sexams/%s.html' % (r, p['id']))
    premiere = re.split(r'(?<=\.)\s', desc, maxsplit=1)[0]
    meta = '%s %s.' % (premiere, prix(p, lg))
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
    corps = '''<main class="container policies exam-page">
%(fil)s
<p class="eyebrow">%(niveau)s</p>
<h1 class="section-title">%(nom)s</h1>
%(off)s<p class="exam-levels">%(cont)s</p>
<p>%(desc)s</p>
<div class="exam-page-buy"><span class="price">%(prix)s</span><a class="btn btn-primary" href="%(r)s%(home)s?buy=%(id)s#exams">%(acheter)s</a></div>
<p class="exam-packs">%(packs)s</p>
%(format)s
<h2>%(autres_t)s</h2>
<ul class="exam-links-list">%(autres)s<li><a href="index.html">%(tous)s</a></li></ul>
</main>
''' % dict(fil=fil(lg, nom), niveau=e(p['level']), nom=e(nom),
           off=('<p class="exam-official" lang="fr">%s</p>\n' % e(off)) if off else '', cont=e(cont), desc=e(desc),
           prix=prix(p, lg), r=r, home=t['home'], id=p['id'], acheter=t['acheter'],
           packs=t['packs'] % p['packs'] if p.get('packs') else '', format=format_html(x, src, lg),
           autres_t=t['autres'], autres=autres, tous=t['tous'])
    alt_en, alt_fr = url('en', p['id'] + '.html'), url('fr', p['id'] + '.html')
    return (tete(lg, '%s | Pas à Pas FRENCH' % nom, meta, canon, alt_en, alt_fr, ld, v)
            + entete(lg, autre_lien) + corps + pied(lg, v))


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
            '<li><a href="%s.html"><strong>%s</strong></a><span>%s</span><span class="price">%s</span></li>'
            % (p['id'], e(texte(p, c, lg, 'name')), e(texte(p, c, lg, 'contents')), prix(p, lg)) for p in ps))
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'ItemList', 'name': t['liste_titre'], 'itemListElement': [
            {'@type': 'ListItem', 'position': i + 1, 'url': url(lg, p['id'] + '.html'),
             'name': texte(p, c, lg, 'name')} for i, p in enumerate(vendus)]},
        fil_ld(lg)]}
    corps = '''<main class="container policies exam-page">
%s
<h1 class="section-title">%s</h1>
<p class="sub">%s</p>
%s</main>
''' % (fil(lg), t['liste_titre'], t['liste_desc'], blocs)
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


def liens_accueil(c, lg):
    t = T[lg]
    vendus = [p for p in c['E'] if p.get('ready') is not False]
    base = 'examens/' if lg == 'fr' else 'exams/'
    return '%s\n  <nav class="container exam-links" aria-label="%s"><h4><a href="%sindex.html">%s</a></h4><ul>%s</ul></nav>\n  %s' % (
        DEBUT, e(t['liste']), base, t['tous'],
        ''.join('<li><a href="%s%s.html">%s</a></li>' % (base, p['id'], e(p['exam'])) for p in vendus), FIN)


def plan(c):
    vendus = [p for p in c['E'] if p.get('ready') is not False]
    noms = ['index.html'] + [p['id'] + '.html' for p in vendus]
    out = []
    for n in noms:
        en_, fr_ = url('en', n), url('fr', n)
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
        poser(os.path.join(ICI, *T[lg]['home'].split('/')), liens_accueil(c, lg), '<div class="container legal-row">')
    poser(os.path.join(ICI, 'sitemap.xml'), plan(c), '</urlset>')
    print('%d pages d’examen et 2 listes écrites (cache v=%s) ; liens des accueils et sitemap.xml à jour.' % (n, v))


if __name__ == '__main__':
    main()
