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


def prix(p):
    return '$%s · %s FCFA' % (p['usd'], '{:,}'.format(p['xaf']).replace(',', ' '))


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
</header>
'''


def pied(v):
    return '''<footer class="footer">
  <div class="container legal-row"><p class="legal legal-text">Pas à Pas FRENCH · <a href="../policies.html">Policies</a></p></div>
</footer>
<script src="../js/i18n.js?v=%s"></script>
</body>
</html>
''' % v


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


def modules_html(c, p):
    """Les modules et le bilan d'une partie (ou du niveau A0), tels que l'export de l'atelier les donne."""
    m = c['M'].get(p['id'])
    if not m:
        return ''
    lis = ''.join('<li><span class="mod-n">%d</span><div><b>%s</b><p>%s</p></div></li>' % (
        x['n'], e(x['titre']), e(x.get('resume', ''))) for x in m.get('modules', []))
    b = m.get('bilan')
    if b:
        lis += '<li class="mod-bilan"><span class="mod-n">✓</span><div><b>%s</b><p>%s</p></div></li>' % (
            e(b['titre']), e(b.get('resume', '')))
    return '<ol class="syllabus">%s</ol>' % lis


def carte(p, principal=False):
    return ('<li class="obj-card%s"><h3>%s</h3><p class="eyebrow">%s</p><p>%s</p><p class="price">%s</p>'
            '<div class="lp-cta"><a class="btn %s mini" href="../index.html?buy=%s#levels">Buy · $%s</a></div></li>') % (
        ' obj-card-main' if principal else '', e(p['name']), e(p['contents']), e(p['desc']), prix(p),
        'btn-rouge' if principal else 'btn-ghost', p['id'], p['usd'])


def appel(l):
    if l['code'] == 'A0':
        return ('<div class="lp-cta"><a class="btn btn-rouge btn-lg" href="../index.html?free#levels">Get Module 1 free</a>'
                '<a class="btn btn-clair btn-lg" href="../index.html?test">Take the free level test</a></div>'
                '<p class="lp-note">The full module sent to your inbox, with the PDF, the MP3 audio and the web edition.</p>')
    return ('<div class="lp-cta"><a class="btn btn-rouge btn-lg" href="../index.html?test">Is this your level? Take the free test</a>'
            '<a class="btn btn-clair btn-lg" href="#syllabus">See the modules</a></div>'
            '<p class="lp-note">The level test starts easy and gets harder step by step, then tells you which course to start with.</p>')


def page_niveau(l, c, v):
    ps = produits(c, l)
    canon = url(nom_page(l))
    titre = titre_niveau(l)
    parties = [p for p in ps if p['kind'] == 'part']
    niveau = next((p for p in ps if p['kind'] == 'level'), None)
    if parties:
        syllabus = ''.join('<h3>%s</h3>%s' % (e(p['name']), modules_html(c, p)) for p in parties)
    else:
        syllabus = modules_html(c, niveau) if niveau else ''
    principal = niveau or (ps[0] if ps else None)
    resume = (principal or {}).get('contents', '')
    cartes = ''.join(carte(p, p is principal) for p in ([niveau] if niveau else []) + parties)
    enligne = next((p for p in c['P'] if p['id'] == 'complete-online' and p.get('ready') is not False), None)
    methode = ('<section class="container lp-pack"><h2 class="section-title">Every level, online</h2><ul class="obj-cards">%s</ul></section>'
               % carte(enligne)) if enligne else ''
    i = [x['code'] for x in c['L']].index(l['code'])
    voisins = ''.join('<li><a href="%s">%s</a></li>' % (nom_page(x), e(titre_niveau(x))) for x in c['L'] if x is not l)
    suite = ''
    if i + 1 < len(c['L']):
        n = c['L'][i + 1]
        suite = '<p class="lp-lead">Next step: <a href="%s">%s</a>.</p>' % (nom_page(n), e(titre_niveau(n)))
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'Course', 'name': titre, 'description': c['I'].get(l['code'], ''), 'url': canon, 'inLanguage': 'en',
         'educationalLevel': l['code'], 'teaches': 'French (%s)' % l['code'],
         'provider': {'@type': 'Organization', 'name': 'Pas à Pas FRENCH', 'url': SITE + '/'},
         'offers': [{'@type': 'Offer', 'name': p['name'], 'price': p['usd'], 'priceCurrency': 'USD',
                     'category': 'Paid', 'availability': 'https://schema.org/InStock', 'url': canon} for p in ps]},
        fil_ld(titre, canon)]}
    corps = '''<main class="exam-lp">
<section class="lp-hero"><div class="container lp-hero-inner">
<div class="lp-hero-text">
%(fil)s
<p class="eyebrow">French course for English speakers · Level %(code)s</p>
<h1>%(titre)s</h1>
<p class="lp-lead">%(intro)s</p>
%(appel)s
</div>
<div class="lp-hero-visual"><div class="level-badge" aria-hidden="true"><b>%(code)s</b><span>%(nom)s</span><small>%(resume)s</small></div></div>
</div></section>
<section class="container lp-pack"><h2 class="section-title">Choose your course</h2><ul class="obj-cards">%(cartes)s</ul></section>
<section class="container lp-format" id="syllabus"><h2 class="section-title">What you will learn, module by module</h2>%(syllabus)s%(suite)s</section>
%(methode)s
<section class="container lp-others"><h2>Other levels</h2><ul class="exam-links-list">%(voisins)s<li><a href="index.html">All French courses</a></li></ul></section>
</main>
''' % dict(fil=fil(titre), code=e(l['code']), titre=e(titre), intro=e(c['I'].get(l['code'], '')), appel=appel(l),
           nom=e(l['name']), resume=e(resume), cartes=cartes, syllabus=syllabus, suite=suite, methode=methode,
           voisins=voisins)
    desc = '%s %s, written for English speakers, with audio in every module.' % (c['I'].get(l['code'], ''), resume)
    return tete_cours('%s · French course for English speakers | Pas à Pas FRENCH' % titre, desc, canon, ld, v) + entete() + corps + pied(v)


def page_liste(c, v):
    canon = url()
    lis = ''
    for l in c['L']:
        ps = produits(c, l)
        if not ps:
            continue
        bas = min(ps, key=lambda p: p['usd'])
        lis += ('<li><a href="%s"><strong>%s</strong></a><span>%s</span><span class="price">from $%s</span>'
                '<span class="exam-index-cta"><a class="btn btn-ghost mini" href="%s">See the modules</a></span></li>') % (
            nom_page(l), e(titre_niveau(l)), e(c['I'].get(l['code'], '')), bas['usd'], nom_page(l))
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
            '<ul>%s</ul></nav>\n  %s') % (DEBUT, ''.join('<li><a href="courses/%s">%s</a></li>' % (
                nom_page(l), e(titre_niveau(l))) for l in c['L'] if produits(c, l)), FIN)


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
