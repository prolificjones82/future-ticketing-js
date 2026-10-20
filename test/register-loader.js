import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier.startsWith('.') && !specifier.endsWith('.js')) {
            for (const suffix of ['.js', '/index.js']) {
                try {
                    return nextResolve(`${specifier}${suffix}`, context);
                } catch (error) {
                    if (error.code !== 'ERR_MODULE_NOT_FOUND') {
                        throw error;
                    }
                }
            }
        }

        return nextResolve(specifier, context);
    },
});
