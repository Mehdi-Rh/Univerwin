import { client } from '@univerwin/contracts/client';

// Same origin as the API (nginx in compose, Vite proxy in dev); the session cookie rides along.
client.setConfig({ baseUrl: '', credentials: 'include' });
