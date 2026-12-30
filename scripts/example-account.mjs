// Crée un compte rempli d'exemples sur l'app locale, déjà lancée avec `npm run dev`.
import { fillExample } from './example-data.mjs';

const url = `http://127.0.0.1:${process.env.API_PORT ?? '5050'}/api`;
const email = `exemple-${Date.now().toString(36)}@example.test`;
const password = 'exemple-local';
let cookie = '';

const send = async (method, path, data) => {
    const response = await fetch(`${url}/${path}`, {
        method, headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: data && JSON.stringify(data)
    });
    const body = await response.json();
    if (!response.ok) throw new Error(`${path} : ${body.error}`);
    cookie ||= response.headers.getSetCookie()[0]?.split(';')[0] ?? '';
    return body;
};

try {
    await send('POST', 'auth/register', { name: 'Camille Exemple', email, password });
    await fillExample(send);
    console.log(`Compte d'exemple créé.\n  E-mail : ${email}\n  Mot de passe : ${password}`);
} catch (error) {
    console.error(error.cause?.code === 'ECONNREFUSED' ? "L'app n'est pas lancée. Faites d'abord : npm run dev" : error.message);
    process.exitCode = 1;
}
