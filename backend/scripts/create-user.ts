// Crée un compte même quand les inscriptions sont fermées.
// Usage : npm run user:create -- <email> <nom>   (le mot de passe est demandé, sans s'afficher)
import 'dotenv/config';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { createAccount } from '../src/accounts.ts';
import { prisma } from '../src/prisma.ts';

const [email, name] = process.argv.slice(2);
if (!email || !name) {
    console.error('Usage : npm run user:create -- <email> <nom>');
    process.exit(1);
}

console.log('Mot de passe (il ne s’affiche pas) :');
const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
const input = createInterface({ input: process.stdin, output: silent, terminal: process.stdin.isTTY });
const password = await new Promise<string>((resolve) => {
    input.once('line', resolve);
    input.once('close', () => resolve(''));
});
input.close();

try {
    await createAccount({ email, name, password });
    console.log('Compte créé.');
} catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
} finally {
    await prisma.$disconnect();
}
