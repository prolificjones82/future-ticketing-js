#!/usr/bin/env node
/**
 * Release the package to npm.
 *
 *   npm run release              # check, test, build, choose a version, publish, push
 *   npm run release -- --dry-run # everything except bumping, tagging, publishing and pushing
 *
 * Steps:
 *   1. Require the `main` branch, a clean working tree, and no difference from origin/main.
 *   2. Run the type check, format check, tests (which build) and package lint.
 *   3. Ask which version to release (the current one is only offered if it isn't on npm yet).
 *   4. Commit the bump and tag it vX.Y.Z (`npm version`), or tag the current version.
 *   5. `npm publish`, under the prerelease id as dist-tag (e.g. `alpha`) or `latest`.
 *   6. Push the commit and tag to origin.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { distTagFor, nextVersions, parseVersion } from './release-version.js';

const RELEASE_BRANCH = 'main';
const dryRun = process.argv.includes('--dry-run');

function run(command, args) {
    console.log(`\n$ ${command} ${args.join(' ')}`);
    const result = spawnSync(command, args, { stdio: 'inherit' });

    if (result.status !== 0) {
        throw new Error(`"${command} ${args.join(' ')}" failed (exit code ${result.status}).`);
    }
}

function capture(command, args) {
    const result = spawnSync(command, args, { encoding: 'utf8' });
    return { ok: result.status === 0, stdout: result.stdout.trim(), stderr: result.stderr.trim() };
}

function readPackage() {
    return JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
}

function checkGitState() {
    const branch = capture('git', ['branch', '--show-current']).stdout;
    if (branch !== RELEASE_BRANCH) {
        throw new Error(
            `Releases must be made from "${RELEASE_BRANCH}" (currently on "${branch}").`,
        );
    }

    if (capture('git', ['status', '--porcelain']).stdout !== '') {
        throw new Error('The working tree has uncommitted changes. Commit or stash them first.');
    }

    run('git', ['fetch', 'origin', RELEASE_BRANCH]);
    const local = capture('git', ['rev-parse', 'HEAD']).stdout;
    const remote = capture('git', ['rev-parse', `origin/${RELEASE_BRANCH}`]).stdout;
    if (local !== remote) {
        throw new Error(
            `Local ${RELEASE_BRANCH} differs from origin/${RELEASE_BRANCH}. Pull or push first.`,
        );
    }
}

function checkNpmLogin() {
    const whoami = capture('npm', ['whoami']);
    if (!whoami.ok) {
        if (dryRun) {
            console.warn('\nWarning: not logged in to npm. Run `npm login` before a real release.');
            return;
        }
        throw new Error('Not logged in to npm. Run `npm login` first.');
    }
    console.log(`\nLogged in to npm as ${whoami.stdout}.`);
}

function publishedVersions(name) {
    const result = capture('npm', ['view', name, 'versions', '--json']);

    if (!result.ok) {
        if (/E404/.test(result.stderr)) return [];
        throw new Error(`Could not read published versions of ${name}:\n${result.stderr}`);
    }

    const versions = JSON.parse(result.stdout || '[]');
    return Array.isArray(versions) ? versions : [versions];
}

async function chooseVersion(current, published) {
    const options = [];

    if (!published.includes(current)) {
        options.push({ label: 'current (not yet published)', version: current });
    }
    options.push(...nextVersions(current).filter(({ version }) => !published.includes(version)));

    console.log(`\nCurrent version: ${current}`);
    console.log(
        `Published versions: ${published.length ? published.slice(-5).join(', ') : 'none'}`,
    );
    console.log('\nWhich version do you want to release?');
    options.forEach(({ label, version }, index) =>
        console.log(`  ${index + 1}) ${version}  (${label})`),
    );
    console.log(`  ${options.length + 1}) enter a version`);
    console.log('  q) cancel');

    // Read answers line by line so none are lost when input is piped
    const rl = createInterface({ input: process.stdin });
    const lines = rl[Symbol.asyncIterator]();
    const ask = async (prompt) => {
        process.stdout.write(prompt);
        const { value, done } = await lines.next();
        if (done) throw new Error('No answer given.');
        return value;
    };

    try {
        const answer = (await ask('\n> ')).trim().toLowerCase();
        if (answer === 'q' || answer === '') return null;

        const choice = Number(answer);
        let version;

        if (choice >= 1 && choice <= options.length) {
            version = options[choice - 1].version;
        } else if (choice === options.length + 1) {
            version = (await ask('Version: ')).trim();
            parseVersion(version);
        } else {
            throw new Error(`"${answer}" isn't one of the options.`);
        }

        if (published.includes(version)) {
            throw new Error(`${version} is already published to npm.`);
        }

        const distTag = distTagFor(version);
        const confirm = await ask(
            `\nRelease ${version} under the "${distTag}" tag${dryRun ? ' (dry run)' : ''}? [y/N] `,
        );

        return confirm.trim().toLowerCase() === 'y' ? { version, distTag } : null;
    } finally {
        rl.close();
    }
}

async function main() {
    const { name, version: current } = readPackage();
    console.log(`Releasing ${name}${dryRun ? ' (dry run)' : ''}`);

    checkGitState();
    checkNpmLogin();

    run('npm', ['run', 'check']);
    run('npm', ['run', 'format:check']);
    run('npm', ['test']);
    run('npm', ['run', 'lint:package']);

    const release = await chooseVersion(current, publishedVersions(name));
    if (!release) {
        console.log('\nRelease cancelled.');
        return;
    }

    const { version, distTag } = release;
    const tag = `v${version}`;

    if (dryRun) {
        console.log(
            `\nDry run: would ${version === current ? `tag ${tag}` : `bump to ${version} and tag ${tag}`}, publish under "${distTag}" and push.`,
        );
        run('npm', ['publish', '--dry-run', '--tag', distTag]);
        return;
    }

    if (version === current) {
        if (!capture('git', ['rev-parse', '--verify', '--quiet', `refs/tags/${tag}`]).ok) {
            run('git', ['tag', '-a', tag, '-m', `Release ${tag}`]);
        }
    } else {
        run('npm', ['version', version, '-m', 'Release v%s']);
    }

    try {
        run('npm', ['publish', '--tag', distTag]);
    } catch (error) {
        console.error(`\nPublishing failed. Nothing has been pushed. To undo the local release:`);
        console.error(`  git tag -d ${tag}`);
        if (version !== current) console.error('  git reset --hard HEAD~1');
        throw error;
    }

    run('git', ['push', '--follow-tags', 'origin', RELEASE_BRANCH]);

    console.log(`\nReleased ${name}@${version} under the "${distTag}" tag.`);
}

main().catch((error) => {
    console.error(`\nRelease failed: ${error.message}`);
    process.exit(1);
});
