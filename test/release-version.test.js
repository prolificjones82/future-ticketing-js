import assert from 'node:assert/strict';
import test from 'node:test';
import { distTagFor, nextVersions, parseVersion } from '../scripts/release-version.js';

test('parseVersion reads stable and prerelease versions', () => {
    assert.deepEqual(parseVersion('1.2.3'), {
        major: 1,
        minor: 2,
        patch: 3,
        preid: null,
        prenum: null,
    });
    assert.deepEqual(parseVersion('1.0.0-alpha.1'), {
        major: 1,
        minor: 0,
        patch: 0,
        preid: 'alpha',
        prenum: 1,
    });
});

test('parseVersion rejects versions it cannot bump safely', () => {
    for (const version of ['1.2', 'v1.2.3', '1.2.3-alpha', '1.2.3-alpha.x', '1.2.3+build']) {
        assert.throws(() => parseVersion(version), /Unsupported version/, version);
    }
});

test('nextVersions from a stable version offers patch, minor and major', () => {
    assert.deepEqual(nextVersions('1.2.3'), [
        { label: 'patch', version: '1.2.4' },
        { label: 'minor', version: '1.3.0' },
        { label: 'major', version: '2.0.0' },
    ]);
});

test('nextVersions from a prerelease offers the next prerelease and the stable release', () => {
    assert.deepEqual(nextVersions('1.0.0-alpha.1'), [
        { label: 'next alpha', version: '1.0.0-alpha.2' },
        { label: 'release', version: '1.0.0' },
    ]);
    assert.deepEqual(nextVersions('1.4.0-beta.0'), [
        { label: 'next beta', version: '1.4.0-beta.1' },
        { label: 'release', version: '1.4.0' },
    ]);
});

test('distTagFor uses the prerelease id, or latest for stable versions', () => {
    assert.equal(distTagFor('1.0.0-alpha.2'), 'alpha');
    assert.equal(distTagFor('2.0.0-rc.0'), 'rc');
    assert.equal(distTagFor('1.0.0'), 'latest');
});
