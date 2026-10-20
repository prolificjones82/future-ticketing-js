import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

test('Account index exports Account and AccountPublic', () => {
    const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const configPath = path.join(projectRoot, 'tsconfig.json');
    const config = ts.readConfigFile(configPath, ts.sys.readFile);
    assert.equal(config.error, undefined);

    const parsedConfig = ts.parseJsonConfigFileContent(config.config, ts.sys, projectRoot);
    const program = ts.createProgram(parsedConfig.fileNames, parsedConfig.options);
    const accountIndex = program.getSourceFile(path.join(projectRoot, 'src/Account/index.ts'));
    assert.ok(accountIndex);

    const moduleSymbol = program.getTypeChecker().getSymbolAtLocation(accountIndex);
    assert.ok(moduleSymbol);

    const exports = program
        .getTypeChecker()
        .getExportsOfModule(moduleSymbol)
        .map(({ name }) => name)
        .sort();
    assert.deepEqual(exports, ['Account', 'AccountPublic']);
});
