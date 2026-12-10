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
 *   4. Move CHANGELOG.md's "Unreleased" entries under a `## [X.Y.Z] - YYYY-MM-DD` heading, bump
 *      package.json / package-lock.json (unless releasing the current version), commit that as
 *      "Release vX.Y.Z" and tag it vX.Y.Z.
 *   5. `npm publish`, under the prerelease id as dist-tag (e.g. `alpha`) or `latest`.
 *   6. Push the commit and tag to origin.
 *   7. Create a GitHub release for the tag (`gh release create`), with that version's
 *      CHANGELOG.md section as its notes, marked as a pre-release for X.Y.Z-<id>.<n> versions.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { changelogSection, releaseChangelog } from './release-changelog.js';
import { distTagFor, nextVersions, parseVersion } from './release-version.js';

const RELEASE_BRANCH = 'main';
const CHANGELOG_URL = new URL('../CHANGELOG.md', import.meta.url);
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
    // stdout / stderr are null when the command couldn't be started (e.g. it isn't installed)
    return {
        ok: result.status === 0,
        stdout: (result.stdout ?? '').trim(),
        stderr: (result.stderr ?? '').trim(),
    };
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

function checkGitHubLogin() {
    if (!capture('gh', ['auth', 'status']).ok) {
        const message =
            'The GitHub CLI (gh) is not installed or not logged in, so the GitHub release ' +
            "can't be created. Install it and run `gh auth login`.";
        if (dryRun) {
            console.warn(`\nWarning: ${message}`);
            return;
        }
        throw new Error(message);
    }
    console.log('Logged in to the GitHub CLI.');
}

/**
 * Create a GitHub release for `tag` with the version's changelog entries as its notes. Runs after
 * publishing and pushing, so a failure only prints how to finish by hand.
 */
function createGitHubRelease(tag, version) {
    const prerelease = parseVersion(version).preid !== null;
    const manual = `gh release create ${tag} --verify-tag --title ${tag}${prerelease ? ' --prerelease' : ''}`;

    try {
        const notes = changelogSection(readFileSync(CHANGELOG_URL, 'utf8'), version);
        run('gh', [
            'release',
            'create',
            tag,
            '--verify-tag',
            '--title',
            tag,
            '--notes',
            notes,
            ...(prerelease ? ['--prerelease'] : []),
        ]);
        return true;
    } catch (error) {
        console.error(`\nCreating the GitHub release failed: ${error.message}`);
        console.error(`The release is published and pushed. Create the GitHub release with:`);
        console.error(`  ${manual} --notes "<the ${version} section of CHANGELOG.md>"`);
        return false;
    }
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
    checkGitHubLogin();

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
    const date = new Date().toISOString().slice(0, 10);

    // A tag that already exists means a previous run committed and tagged but failed to publish
    const tagExists = capture('git', ['rev-parse', '--verify', '--quiet', `refs/tags/${tag}`]).ok;
    const changelog = tagExists
        ? null
        : releaseChangelog(readFileSync(CHANGELOG_URL, 'utf8'), version, date);

    if (dryRun) {
        console.log(
            tagExists
                ? `\nDry run: ${tag} already exists; would publish it under "${distTag}" and push.`
                : `\nDry run: would add "## [${version}] - ${date}" to CHANGELOG.md, ${version === current ? '' : `bump to ${version}, `}commit and tag ${tag}, publish under "${distTag}", push and create a GitHub ${parseVersion(version).preid ? 'pre-release' : 'release'}.`,
        );
        run('npm', ['publish', '--dry-run', '--tag', distTag]);
        return;
    }

    if (changelog !== null) {
        if (version !== current) {
            run('npm', ['version', version, '--no-git-tag-version']);
        }
        writeFileSync(CHANGELOG_URL, changelog);
        run('git', ['add', 'package.json', 'package-lock.json', 'CHANGELOG.md']);
        run('git', ['commit', '-m', `Release ${tag}`]);
        run('git', ['tag', '-a', tag, '-m', `Release ${tag}`]);
    }

    try {
        run('npm', ['publish', '--tag', distTag]);
    } catch (error) {
        console.error(`\nPublishing failed. Nothing has been pushed. To undo the local release:`);
        console.error(`  git tag -d ${tag}`);
        console.error('  git reset --hard HEAD~1');
        throw error;
    }

    run('git', ['push', '--follow-tags', 'origin', RELEASE_BRANCH]);

    const githubRelease = createGitHubRelease(tag, version);

    console.log(
        `\nReleased ${name}@${version} under the "${distTag}" tag${githubRelease ? ', with a GitHub release' : ''}.`,
    );
}

main().catch((error) => {
    console.error(`\nRelease failed: ${error.message}`);
    process.exit(1);
});
