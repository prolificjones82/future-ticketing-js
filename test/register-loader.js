import { register } from 'node:module';

register(new URL('./resolve-loader.js', import.meta.url));
