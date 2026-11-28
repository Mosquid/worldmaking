import { defineConfig } from 'vite';

// main.js uses top-level await to load the character.
export default defineConfig({ build: { target: 'es2022' } });
