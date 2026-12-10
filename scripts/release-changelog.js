/**
 * CHANGELOG.md helper for scripts/release.js.
 *
 * The changelog follows Keep a Changelog: new entries go under `## [Unreleased]`, and a release
 * moves them under a `## [X.Y.Z] - YYYY-MM-DD` heading, leaving `## [Unreleased]` empty.
 */

const UNRELEASED = '## [Unreleased]';

/**
 * @param {string} text the current CHANGELOG.md
 * @param {string} version the version being released, e.g. `1.0.0-alpha.3`
 * @param {string} date the release date, `YYYY-MM-DD`
 * @returns {string} the updated changelog
 * @throws {Error} when there's no Unreleased section, it's empty, or `version` already has one
 */
export function releaseChangelog(text, version, date) {
    const start = text.indexOf(UNRELEASED);
    if (start === -1) {
        throw new Error(`CHANGELOG.md has no "${UNRELEASED}" section.`);
    }

    if (text.includes(`## [${version}]`)) {
        throw new Error(`CHANGELOG.md already has a section for ${version}.`);
    }

    const bodyStart = start + UNRELEASED.length;
    const next = text.indexOf('\n## ', bodyStart);
    const bodyEnd = next === -1 ? text.length : next + 1;
    const body = text.slice(bodyStart, bodyEnd).trim();

    if (body === '') {
        throw new Error(`CHANGELOG.md has no entries under "${UNRELEASED}".`);
    }

    const rest = text.slice(bodyEnd);

    return (
        `${text.slice(0, start)}${UNRELEASED}\n\n## [${version}] - ${date}\n\n${body}\n` +
        (rest === '' ? '' : `\n${rest}`)
    );
}

/**
 * The entries released in `version`, without its heading, e.g. for GitHub release notes
 *
 * @param {string} text CHANGELOG.md
 * @param {string} version e.g. `1.0.0-alpha.3`
 * @returns {string}
 * @throws {Error} when there's no section for `version`
 */
export function changelogSection(text, version) {
    const heading = `## [${version}]`;
    const start = text.indexOf(heading);
    if (start === -1) {
        throw new Error(`CHANGELOG.md has no section for ${version}.`);
    }

    const lineEnd = text.indexOf('\n', start);
    if (lineEnd === -1) return '';

    const bodyStart = lineEnd + 1;
    const next = text.indexOf('\n## ', bodyStart);

    return text.slice(bodyStart, next === -1 ? text.length : next).trim();
}
