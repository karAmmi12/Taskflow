// Remplit un compte de la recherche fictive de src/demo/example.ts.
// Usage : node scripts/fill-example.ts [identifiant]   (sans identifiant, crée d'abord un compte local)
import { createAccount } from '../src/accounts.ts';
import { fillExample } from '../src/demo/example.ts';
import { prisma } from '../src/prisma.ts';

const email = `exemple-${Date.now().toString(36)}@example.test`;
const password = 'exemple-local';
const given = process.argv[2];
try {
    await fillExample(given ?? (await createAccount({ name: 'Camille Exemple', email, password })).id);
    if (!given) console.log(`Compte d'exemple créé.\n  E-mail : ${email}\n  Mot de passe : ${password}`);
} finally {
    await prisma.$disconnect();
}
