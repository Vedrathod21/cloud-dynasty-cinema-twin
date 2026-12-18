import { createApiApp } from '../src/serverApp.js';

// Vercel Serverless Function entry point — exports Express 5 app without calling listen()
const app = createApiApp();

export default app;
