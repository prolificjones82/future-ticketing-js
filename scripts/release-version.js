/**
 * Version helpers for scripts/release.js.
 *
 * Supports `X.Y.Z` and `X.Y.Z-<id>.<n>` (e.g. `1.0.0-alpha.1`), which is all this
 * package uses; anything else is rejected rather than guessed at.
 */

const VERSION_PATTERN = /^(\d+)\.(\d+)\.(\d+)(?:-([a-z]+)\.(\d+))?$/;

/**
 * @param {string} version
 * @returns {{ major: number, minor: number, patch: number, preid: string | null, prenum: number | null }}
 */
export function parseVersion(version) {
    const match = VERSION_PATTERN.exec(version);

    if (!match) {
        throw new Error(
            `Unsupported version "${version}". Expected X.Y.Z or X.Y.Z-<id>.<n> (e.g. 1.0.0-alpha.1).`,
        );
    }

    const [, major, minor, patch, preid, prenum] = match;

    return {
        major: Number(major),
        minor: Number(minor),
        patch: Number(patch),
        preid: preid ?? null,
        prenum: prenum === undefined ? null : Number(prenum),
    };
}

/**
 * The versions that can follow `version`, in the order they should be offered.
 * @param {string} version
 * @returns {Array<{ label: string, version: string }>}
 */
export function nextVersions(version) {
    const { major, minor, patch, preid, prenum } = parseVersion(version);

    if (preid !== null) {
        return [
            {
                label: `next ${preid}`,
                version: `${major}.${minor}.${patch}-${preid}.${prenum + 1}`,
            },
            { label: 'release', version: `${major}.${minor}.${patch}` },
        ];
    }

    return [
        { label: 'patch', version: `${major}.${minor}.${patch + 1}` },
        { label: 'minor', version: `${major}.${minor + 1}.0` },
        { label: 'major', version: `${major + 1}.0.0` },
    ];
}

/**
 * The npm dist-tag to publish `version` under.
 * @param {string} version
 * @returns {string}
 */
export function distTagFor(version) {
    return parseVersion(version).preid ?? 'latest';
}
