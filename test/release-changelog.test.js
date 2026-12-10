import assert from 'node:assert/strict';
import test from 'node:test';
import { changelogSection, releaseChangelog } from '../scripts/release-changelog.js';

const changelog = `# Changelog

Intro text.

## [Unreleased]

### Added

- New thing.

### Fixed

- A bug.

## [1.0.0-alpha.1] - 2026-12-01

### Added

- First thing.
`;

test('releaseChangelog moves the Unreleased entries under the new version', () => {
    assert.equal(
        releaseChangelog(changelog, '1.0.0-alpha.2', '2026-12-10'),
        `# Changelog

Intro text.

## [Unreleased]

## [1.0.0-alpha.2] - 2026-12-10

### Added

- New thing.

### Fixed

- A bug.

## [1.0.0-alpha.1] - 2026-12-01

### Added

- First thing.
`,
    );
});

test('releaseChangelog works when Unreleased is the only section', () => {
    assert.equal(
        releaseChangelog('# Changelog\n\n## [Unreleased]\n\n- Thing.\n', '1.0.0', '2026-12-10'),
        '# Changelog\n\n## [Unreleased]\n\n## [1.0.0] - 2026-12-10\n\n- Thing.\n',
    );
});

test('releaseChangelog refuses an empty Unreleased section', () => {
    assert.throws(
        () =>
            releaseChangelog(
                '# Changelog\n\n## [Unreleased]\n\n## [1.0.0] - 2026-12-01\n',
                '1.0.1',
                '2026-12-10',
            ),
        { message: 'CHANGELOG.md has no entries under "## [Unreleased]".' },
    );
});

test('releaseChangelog refuses a changelog without an Unreleased section', () => {
    assert.throws(() => releaseChangelog('# Changelog\n', '1.0.0', '2026-12-10'), {
        message: 'CHANGELOG.md has no "## [Unreleased]" section.',
    });
});

test('releaseChangelog refuses a version that already has a section', () => {
    assert.throws(() => releaseChangelog(changelog, '1.0.0-alpha.1', '2026-12-10'), {
        message: 'CHANGELOG.md already has a section for 1.0.0-alpha.1.',
    });
});

test('changelogSection returns the entries for one version, without its heading', () => {
    const released = releaseChangelog(changelog, '1.0.0-alpha.2', '2026-12-10');

    assert.equal(
        changelogSection(released, '1.0.0-alpha.2'),
        '### Added\n\n- New thing.\n\n### Fixed\n\n- A bug.',
    );
    assert.equal(changelogSection(released, '1.0.0-alpha.1'), '### Added\n\n- First thing.');
});

test('changelogSection refuses a version without a section', () => {
    assert.throws(() => changelogSection(changelog, '9.9.9'), {
        message: 'CHANGELOG.md has no section for 9.9.9.',
    });
});
