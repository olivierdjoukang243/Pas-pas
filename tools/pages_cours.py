# -*- coding: utf-8 -*-
"""
Une page par niveau de cours, en anglais (Olivier, 08/12/2026), pour le référencement : les cours
n'avaient pas d'adresse à eux, ils ne vivaient que dans l'accueil.

    python tools/pages_cours.py

écrit courses/index.html (les niveaux) et courses/french-<niveau>.html pour chaque niveau de LEVELS,
les liens vers ces pages au pied de l'accueil anglais (entre <!-- cours:debut --> et
<!-- cours:fin -->) et leurs adresses dans sitemap.xml (mêmes repères). Relancer quand le catalogue
change (après tools/importer_catalogue.py et tools/pages_examens.py).

Rien n'est saisi ici : niveaux, présentations, noms, contenus, descriptions et prix viennent de
js/products.js ; titres et résumés des modules et des bilans viennent de js/modules.js, écrit par
tools/importer_catalogue.py depuis l'export de l'atelier (les sources). Le script ne pose que
l'habillage de la page. Le site français ne vend pas les cours : pas de page française.
"""
import datetime, json, os, re, subprocess, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pages_examens import ICI, SITE, e, tete, version  # noqa: E402
import habillage as HB  # noqa: E402

DEBUT, FIN = '<!-- cours:debut -->', '<!-- cours:fin -->'
DOSSIER = 'courses'

LIRE = r"""
global.document={documentElement:{lang:'en'},addEventListener(){},querySelectorAll(){return []},querySelector(){return null}};
global.location={search:''};global.localStorage={getItem(){return null}};
const fs=require('fs');const [p,m]=process.argv.slice(1);
eval(fs.readFileSync(p,'utf8')+';'+fs.readFileSync(m,'utf8')
  +';global.X={L:LEVELS,I:LEVEL_INTRO,P:PRODUCTS,M:MODULES};');
process.stdout.write(JSON.stringify(X));
"""

COCHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6L20.1 8.4 18.7 7z"/></svg>'


def lire():
    r = subprocess.run(['node', '-e', LIRE, os.path.join(ICI, 'js', 'products.js'), os.path.join(ICI, 'js', 'modules.js')],
                       capture_output=True, text=True, encoding='utf-8')
    if r.returncode:
        sys.exit('Lecture du catalogue impossible :\n' + r.stderr[-800:])
    return json.loads(r.stdout)


def nom_page(l):
    return 'french-%s.html' % l['code'].lower()


def url(nom=''):
    return '%s/%s/%s' % (SITE, DOSSIER, nom)


def pz(usd, xaf):
    """Un montant dans la devise du visiteur (js/devise.js) ; en dollars sans JavaScript."""
    return '<span data-usd="%s" data-xaf="%d">$%s</span>' % (('%g' % usd) if usd == int(usd) else '%.2f' % usd, round(xaf),
                                                            ('%g' % usd) if usd == int(usd) else '%.2f' % usd)


def prix(p):
    return '<span data-usd="%s" data-xaf="%s">$%s · %s FCFA</span>' % (
        p['usd'], p['xaf'], p['usd'], '{:,}'.format(p['xaf']).replace(',', ' '))


def titre_niveau(l):
    return 'French %s (%s)' % (l['name'], l['code'])


def produits(c, l):
    return [p for p in c['P'] if p.get('level') == l['code'] and p.get('kind') in ('part', 'level')
            and p.get('ready') is not False]


def entete():
    return '''<header class="header">
  <div class="container header-inner">
    <a href="../index.html" class="logo" aria-label="Pas à Pas FRENCH">
      <span class="logo-flag" aria-hidden="true"><i></i><i></i><i></i></span>
      Pas à Pas <span class="logo-sub">French</span>
    </a>
    <a class="btn btn-ghost mini" href="../index.html#levels">Back to the shop</a>
  </div>
''' + HB.menu('en', '../', 'courses') + '''</header>
'''


def pied(v):
    return HB.pied('en', '../') + '''<script src="../js/i18n.js?v=%s"></script>
<script src="../js/devise.js?v=%s"></script>
<script src="../js/pwa.js?v=%s"></script>
</body>
</html>
''' % (v, v, v)


def fil(nom=None):
    h = '<nav class="crumbs" aria-label="breadcrumb"><a href="../index.html">Home</a> › '
    return h + ('<a href="index.html">French courses</a> › <span>%s</span></nav>' % e(nom) if nom
                else '<span>French courses</span></nav>')


def fil_ld(nom=None, page=None):
    els = [{'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': SITE + '/'},
           {'@type': 'ListItem', 'position': 2, 'name': 'French courses', 'item': url()}]
    if nom:
        els.append({'@type': 'ListItem', 'position': 3, 'name': nom, 'item': page})
    return {'@type': 'BreadcrumbList', 'itemListElement': els}


def tete_cours(titre, desc, canon, ld, v):
    """L'en-tête commune, sans les liens hreflang : ces pages n'ont pas de version française."""
    h = tete('en', titre, desc, canon, canon, canon, ld, v)
    h = re.sub(r'\n  <link rel="alternate" hreflang="[^"]+" href="[^"]*">', '', h)
    return h.replace('href="../../', 'href="../')


def resumes(c, p):
    """Les résumés des modules sans leur en-tête « Module n of 8 — … . » ; un résumé répété d'un module à
    l'autre (le même texte générique) n'apprend rien : il est omis. Le texte reste celui des sources."""
    xs = (c['M'].get(p['id']) or {}).get('modules', [])
    r = [re.sub(r'^Module \d+ of \d+ — [^.]*\.\s*', '', x.get('resume', '')) for x in xs]
    return [('' if r.count(t) > 2 else t) for t in r]


def modules_html(c, p):
    """Les modules et le bilan d'une partie (ou du niveau A0), tels que l'export de l'atelier les donne."""
    m = c['M'].get(p['id'])
    if not m:
        return ''
    lis = ''.join('<li><span class="mod-n">%d</span><div><b>%s</b>%s</div></li>' % (
        x['n'], e(x['titre']), ('<p>%s</p>' % e(t)) if t else '') for x, t in zip(m.get('modules', []), resumes(c, p)))
    b = m.get('bilan')
    if b:
        lis += '<li class="mod-bilan"><span class="mod-n">✓</span><div><b>%s</b><p>%s</p></div></li>' % (
            e(b['titre']), e(b.get('resume', '')))
    return '<ol class="syllabus">%s</ol>' % lis


def carte(p, principal=False):
    """Carte d'offre de la liste des cours."""
    return ('<li class="obj-card%s"><h3>%s</h3><p class="eyebrow">%s</p><p>%s</p><p class="price">%s</p>'
            '<div class="lp-cta"><a class="btn %s mini" href="../index.html?buy=%s#levels">Buy · %s</a></div></li>') % (
        ' obj-card-main' if principal else '', e(p['name']), e(p['contents']), e(p['desc']), prix(p),
        'btn-rouge' if principal else 'btn-ghost', p['id'], pz(p['usd'], p['xaf']))


def nb_modules(p):
    m = re.search(r'(\d+) modules', p.get('contents', ''))
    if m:
        return int(m.group(1))
    m = re.search(r'Modules (\d+)–(\d+)', p.get('contents', ''))
    return int(m.group(2)) - int(m.group(1)) + 1 if m else None


def par_module(p):
    n = nb_modules(p)
    return ('%s per module' % pz(p['usd'] / n, round(p['xaf'] / n / 25) * 25)) if n else ''


# Ce que contient chaque module et ce que l'achat donne : les phrases de l'accueil (index.html, « What's inside »
# et « Start for free, decide later »), reprises telles quelles.
INCLUS = ['Grammar explained in English, two points at most per module',
          'A themed vocabulary list with English translations',
          '9 or more exercises, with a full answer key',
          'A listening dialogue and a dictation, both recorded',
          'Two role-plays and homework',
          'A test scored out of 20',
          'A one-page summary sheet']
EDITIONS = [('PDF edition', 'Ready to print, with the answer key, MP3 audio files and a one-page PDF summary sheet.'),
            ('Web edition', 'Work through each module online on this site, with instant answer checking and the audio built into the page.'),
            ('Recurring characters', 'Léa, Thomas and Amina stay with you from level to level, so each new point comes up in a story you already know.'),
            ('Time per module', 'About four 40-minute study sessions. Short, regular sessions work better than one long one.')]
SANS_RISQUE = [('The full Module 1, free', 'PDF, audio and web edition, sent to your inbox.'),
               ('A free level test', 'Grammar, then listening and reading up to C2, with your result at once.'),
               ('Files that are yours', 'Download, print and keep them. A faulty file is replaced.')]
PAIEMENT = 'Secure payment by card, Apple Pay, Google Pay, MTN MoMo or Orange Money · ready to download today'


def coches(items, classe='lp-checks'):
    return '<ul class="%s">%s</ul>' % (classe, ''.join('<li>%s%s</li>' % (COCHE, i) for i in items))


def acheter(p, classe='btn-rouge btn-lg', texte=None):
    return '<a class="btn %s" href="../index.html?buy=%s#levels">%s</a>' % (
        classe, p['id'], texte or 'Get it now · %s' % pz(p['usd'], p['xaf']))


def offre(p, parties, principal):
    """Une carte d'offre : contenu, prix, prix par module, économie du niveau complet (calculée)."""
    eco = ''
    if principal and parties:
        diff = sum(x['usd'] for x in parties) - p['usd']
        if diff > 0:
            eco = '<span class="offer-flag">Best value · save %s</span>' % pz(diff, sum(x['xaf'] for x in parties) - p['xaf'])
    quoi = ('the full level' if p['kind'] == 'level' and parties else
            'Part %s' % p['part'] if p['kind'] == 'part' else 'the course')
    return ('<li class="offer%s">%s<h3>%s</h3><p class="offer-contents">%s</p><p class="offer-price"><b>%s</b>'
            '<span data-prix-double>%s FCFA</span></p><p class="offer-per">%s</p><p class="offer-desc">%s</p>%s</li>') % (
        ' offer-main' if principal else '', eco, e(p['name']), e(p['contents']), pz(p['usd'], p['xaf']),
        '{:,}'.format(p['xaf']).replace(',', ' '), par_module(p), e(p['desc']),
        acheter(p, 'btn-rouge btn-lg' if principal else 'btn-ghost btn-lg', 'Get %s · %s' % (quoi, pz(p['usd'], p['xaf']))))


# Les chiffres de l'auteur (chiffres.py de l'atelier : en présentiel depuis 2011, 8,000+ leçons en ligne
# depuis 2023, plus de 300 élèves) et les 104 modules du catalogue, sans photo (Olivier, 08/12/2026).
CHIFFRES = ('<section class="proof-figures"><div class="container"><p class="eyebrow">Written by your teacher, not by an app</p>'
            '<h2>A course built from thousands of real lessons</h2><div class="proof-grid">'
            '<div><b>8,000+</b><span>online lessons taught since 2023</span></div>'
            '<div><b>300+</b><span>learners taught online, adults and children</span></div>'
            '<div><b>Since 2011</b><span>teaching French, in person then online</span></div>'
            '<div><b>104</b><span>modules written from scratch for English speakers</span></div>'
            '</div></div></section>')

GABARIT = '''<main class="exam-lp course-lp">
<section class="lp-hero"><div class="container lp-hero-inner">
<div class="lp-hero-text">
%(fil)s
<p class="eyebrow">French course for English speakers · Level %(code)s</p>
<h1>%(titre)s</h1>
<p class="lp-lead">%(intro)s</p>
%(points)s
<div class="hero-buy"><p class="hero-price"><b>%(prix)s</b><span>%(per)s</span></p>%(acheter)s</div>
<div class="lp-cta">%(gratuit)s</div>
<p class="lp-note" data-paiement="ready to download today">%(paiement)s</p>
</div>
<div class="lp-hero-visual">%(apercu)s</div>
</div></section>
%(chiffres)s
<section class="container course-block" id="buy"><p class="eyebrow">Choose your course</p><h2 class="section-title">One payment, files yours to keep</h2><ul class="offers">%(offres)s</ul></section>
<section class="container course-block"><div class="inside-strip"><b>Every module includes</b>%(inclus)s</div></section>
<section class="container course-block" id="syllabus"><p class="eyebrow">The programme</p><h2 class="section-title">What you will learn</h2>%(syllabus)s%(suite)s</section>
<section class="course-final"><div class="container"><h2>Start %(titre)s today</h2><div class="lp-cta center">%(acheter)s%(gratuit)s</div><p class="lp-note" data-paiement="ready to download today">%(paiement)s</p></div></section>
<section class="container lp-others"><h2>Other levels</h2><ul class="exam-links-list">%(voisins)s<li><a href="index.html">All French courses</a></li></ul></section>
</main>
<div class="buy-bar" id="buyBar" hidden><div class="container buy-bar-in"><span><b>%(titre)s</b> · %(prix)s</span>%(barre)s</div></div>
<script>(function(){var b=document.getElementById("buyBar"),h=document.querySelector(".lp-hero");if(!b||!h||!("IntersectionObserver" in window))return;
new IntersectionObserver(function(x){b.hidden=x[0].isIntersecting}).observe(h)})();</script>
'''


def apercu(l, m):
    """Le visuel du haut : un module ouvert dans l'édition web. Décor seulement (aria-hidden) : le titre du
    module 1 vient des sources ; les rubriques sont celles de chaque module (accueil, « What's inside ») ;
    l'exercice est fait de barres grises, aucune question ni réponse n'y est écrite."""
    ondes = ''.join('<i style="height:%d%%"></i>' % h for h in (35, 60, 85, 50, 95, 65, 40, 75, 90, 55, 30, 70, 85, 45, 60, 35, 80, 50))
    rubriques = ''.join('<span class="%s">%s</span>' % ('on' if i == 2 else '', x) for i, x in enumerate(
        ('Vocabulary', 'Grammar', 'Listening', 'Dictation', 'Conversation', 'Test /20')))
    return ('<div class="mock mod-mock" aria-hidden="true"><div class="mock-bar"><i></i><i></i><i></i><span>%s · Module 1</span></div>'
            '<div class="mock-body"><p class="mod-mock-t">%s</p><div class="mod-tabs">%s</div>'
            '<div class="mock-audio"><span class="mock-play"></span>%s</div><p class="mod-mock-q">Listening · recorded dialogue</p>'
            '<div class="mock-opts"><p><i></i><s style="width:70%%"></s></p><p class="on"><i></i><s style="width:55%%"></s></p>'
            '<p><i></i><s style="width:80%%"></s></p></div></div>'
            '<div class="mock-result"><small>Example result</small><b>17 <small>/ 20</small></b><span>Module test</span></div></div>') % (
        e(l['code']), e(m.get('titre', '')), rubriques, ondes)


def page_niveau(l, c, v):
    ps = produits(c, l)
    canon = url(nom_page(l))
    titre = titre_niveau(l)
    parties = [p for p in ps if p['kind'] == 'part']
    niveau = next((p for p in ps if p['kind'] == 'level'), None)
    principal = niveau or ps[0]
    if parties:
        syllabus = ''.join('<details class="syl"%s><summary><b>%s</b><span>%s</span></summary>%s</details>' % (
            '', e(p['name']), e(p['contents']), modules_html(c, p)) for k, p in enumerate(parties))
    else:
        syllabus = '<details class="syl"><summary><b>%s</b><span>%s</span></summary>%s</details>' % (
            e(principal['name']), e(principal['contents']), modules_html(c, principal))
    premier = ((c['M'].get((parties[0] if parties else principal)['id']) or {}).get('modules') or [{}])[0]
    offres = ''.join(offre(p, parties, p is principal) for p in ([niveau] if niveau else []) + parties)
    enligne = next((p for p in c['P'] if p['id'] == 'complete-online' and p.get('ready') is not False), None)
    i = [x['code'] for x in c['L']].index(l['code'])
    voisins = ''.join('<li><a href="%s" title="%s">%s · %s</a></li>' % (
        nom_page(x), e(titre_niveau(x)), e(x['code']), e(x['name'])) for x in c['L'] if x is not l)
    suite = ''
    if i + 1 < len(c['L']):
        n = c['L'][i + 1]
        suite = '<p class="course-next">After %s: <a href="%s">%s &rarr;</a></p>' % (e(l['code']), nom_page(n), e(titre_niveau(n)))
    gratuit = ('<a class="btn btn-clair btn-lg" href="../index.html?free#levels">Try Module 1 free</a>' if l['code'] == 'A0'
               else '<a class="btn btn-clair btn-lg" href="../index.html?test">Not sure of your level? Free test</a>')
    points = ['<b>%s</b>' % e(principal['contents']), 'Grammar explained in plain English',
              'A recorded dialogue and dictation in every module', 'PDF and web editions, files yours to keep']
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'Course', 'name': titre, 'description': c['I'].get(l['code'], ''), 'url': canon, 'inLanguage': 'en',
         'educationalLevel': l['code'], 'teaches': 'French (%s)' % l['code'],
         'provider': {'@type': 'Organization', 'name': 'Pas à Pas FRENCH', 'url': SITE + '/'},
         'offers': [{'@type': 'Offer', 'name': p['name'], 'price': p['usd'], 'priceCurrency': 'USD',
                     'category': 'Paid', 'availability': 'https://schema.org/InStock', 'url': canon} for p in ps]},
        fil_ld(titre, canon)]}
    corps = GABARIT % dict(
        fil=fil(titre), code=e(l['code']), titre=e(titre), intro=e(c['I'].get(l['code'], '')), points=coches(points),
        prix=pz(principal['usd'], principal['xaf']), per=par_module(principal), acheter=acheter(principal), gratuit=gratuit, paiement=PAIEMENT,
        apercu=apercu(l, premier),
        desc=''.join('<p>%s</p>' % e(p['desc']) for p in (parties or [principal])),
        offres=offres, inclus='<ul class="inside-chips">%s</ul>' % ''.join('<li>%s</li>' % e(x) for x in INCLUS),
        editions=''.join('<div class="pay-card"><h3>%s</h3><p>%s</p></div>' % (e(a), e(b)) for a, b in EDITIONS),
        syllabus=syllabus, suite=suite, chiffres=CHIFFRES,
        risque=''.join('<li>%s<div><b>%s</b><span>%s</span></div></li>' % (COCHE, e(a), e(b)) for a, b in SANS_RISQUE),
        methode=('<section class="container course-block"><p class="eyebrow">Going further?</p><h2 class="section-title">'
                 'Every level, online</h2><ul class="offers">%s</ul></section>' % offre(enligne, [], False)) if enligne else '',
        voisins=voisins, barre=acheter(principal, 'btn-rouge', 'Get it · %s' % pz(principal['usd'], principal['xaf'])))
    desc = '%s %s, written for English speakers, with audio in every module.' % (c['I'].get(l['code'], ''), principal['contents'])
    return tete_cours('%s · French course for English speakers | Pas à Pas FRENCH' % titre, desc, canon, ld, v) + entete() + corps + pied(v)


def page_liste(c, v):
    canon = url()
    lis = ''
    for l in c['L']:
        ps = produits(c, l)
        if not ps:
            continue
        bas = min(ps, key=lambda p: p['usd'])
        lis += ('<li><a href="%s"><strong>%s</strong></a><span>%s</span><span class="price">from %s</span>'
                '<span class="exam-index-cta"><a class="btn btn-ghost mini" href="%s">See the modules</a></span></li>') % (
            nom_page(l), e(titre_niveau(l)), e(c['I'].get(l['code'], '')), pz(bas['usd'], bas['xaf']), nom_page(l))
    methodes = ''.join(carte(p) for p in c['P'] if p.get('kind') == 'method' and p.get('ready') is not False)
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'ItemList', 'name': 'French courses for English speakers', 'itemListElement': [
            {'@type': 'ListItem', 'position': i + 1, 'url': url(nom_page(l)), 'name': titre_niveau(l)}
            for i, l in enumerate(x for x in c['L'] if produits(c, x))]}, fil_ld()]}
    corps = '''<main class="exam-lp">
<section class="lp-hero"><div class="container lp-hero-inner">
<div class="lp-hero-text">
%s
<p class="eyebrow">French for English speakers</p>
<h1>French courses, from your first word to C2</h1>
<p class="lp-lead">Seven levels, each one module by module, with grammar explained in plain English and audio in every module.</p>
<div class="lp-cta"><a class="btn btn-rouge btn-lg" href="../index.html?test">Find your level, free</a><a class="btn btn-clair btn-lg" href="../index.html?free#levels">Get Module 1 free</a></div>
</div>
<div class="lp-hero-visual"><div class="level-badge" aria-hidden="true"><b>A0–C2</b><span>7 levels</span></div></div>
</div></section>
<section class="container exam-page"><h2>The levels</h2><ul class="exam-index">%s</ul></section>
<section class="container lp-pack"><h2 class="section-title">Everything in one purchase</h2><ul class="obj-cards">%s</ul></section>
</main>
''' % (fil(), lis, methodes)
    return tete_cours('French courses for English speakers, A0 to C2 | Pas à Pas FRENCH',
                      'French courses for English speakers from Introduction (A0) to Advanced (C2), module by module, '
                      'with grammar explained in plain English and audio in every module.', canon, ld, v) + entete() + corps + pied(v)


def poser(chemin, bloc, avant):
    h = open(chemin, encoding='utf-8').read()
    if DEBUT in h:
        h = re.sub(re.escape(DEBUT) + '.*?' + re.escape(FIN), lambda m: bloc, h, count=1, flags=re.S)
    else:
        if avant not in h:
            sys.exit('Repère introuvable dans %s : %s' % (chemin, avant))
        h = h.replace(avant, bloc + '\n  ' + avant, 1)
    open(chemin, 'w', encoding='utf-8').write(h)


def liens_accueil(c):
    return ('%s\n  <nav class="container exam-links" aria-label="French courses"><h4><a href="courses/index.html">All French courses</a></h4>'
            '<ul>%s</ul></nav>\n  %s') % (DEBUT, ''.join('<li><a href="courses/%s" title="%s">%s · %s</a></li>' % (
                nom_page(l), e(titre_niveau(l)), e(l['code']), e(l['name'])) for l in c['L'] if produits(c, l)), FIN)


def plan(c):
    jour = datetime.date.today().isoformat()
    urls = [url()] + [url(nom_page(l)) for l in c['L'] if produits(c, l)]
    return '%s\n%s\n  %s' % (DEBUT, '\n'.join('  <url>\n    <loc>%s</loc>\n    <lastmod>%s</lastmod>\n  </url>' % (u, jour)
                                               for u in urls), FIN)


def main():
    c, v = lire(), version()
    d = os.path.join(ICI, DOSSIER)
    os.makedirs(d, exist_ok=True)
    n = 0
    for l in c['L']:
        if not produits(c, l):
            print('  %s : aucun cours en vente, pas de page' % l['code'])
            continue
        open(os.path.join(d, nom_page(l)), 'w', encoding='utf-8').write(page_niveau(l, c, v))
        n += 1
    open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(page_liste(c, v))
    poser(os.path.join(ICI, 'index.html'), liens_accueil(c), '<!-- examens:debut -->')
    poser(os.path.join(ICI, 'sitemap.xml'), plan(c), '</urlset>')
    print('%d pages de niveau et la liste des cours écrites (cache v=%s) ; liens de l’accueil et sitemap.xml à jour.' % (n, v))


if __name__ == '__main__':
    main()
