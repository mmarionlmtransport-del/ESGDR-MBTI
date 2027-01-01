// Construit la démonstration seule, publiable sur n'importe quel hébergement de fichiers. Usage : node scripts/demo.js <dossier>
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { coquille } from '../server/pages.js';
import { h } from '../public/js/html.js';
const d = process.argv[2] || 'demo', pub = new URL('../public/', import.meta.url).pathname; mkdirSync(join(d, 'js'), { recursive: true });
for (const f of ['css', 'fonts']) cpSync(join(pub, f), join(d, f), { recursive: true });
mkdirSync(join(d, 'img'), { recursive: true }); cpSync(join(pub, 'img/icone.svg'), join(d, 'img/icone.svg'));
for (const f of ['app', 'api', 'vues', 'html', 'regle', 'calcul', 'modele', 'exemples', 'courrier', 'marque']) cpSync(join(pub, `js/${f}.js`), join(d, `js/${f}.js`));
writeFileSync(join(d, 'index.html'), coquille({ demo: true, statique: true, base: '', tete: h`<meta name="claude:search" content="Démonstration d'un logiciel d'audit de contrat de transport pour TPE et PME. On saisit les tournées, les prix et les coûts, puis on lit la rentabilité, le prix plancher et le prix à demander. Simulateur de négociation, contrôle des clauses, courrier et rapport. Bandeau bleu et jaune, règle des prix, chiffres fictifs.">` }));
console.log(`Démonstration prête dans ${d}`);
