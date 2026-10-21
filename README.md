# Future Ticketing SDK

[![CI](https://github.com/prolificjones82/future-ticketing/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/prolificjones82/future-ticketing/actions/workflows/ci.yml)

Future Ticketing TypeScript SDK.

## Development

Install dependencies, then run the type check:

```sh
npm install
npm test
```

The test suite uses Node.js's built-in test runner. `npm test` builds the
TypeScript source and runs the tests in `test/`.

Build the package and its TypeScript declarations with:

```sh
npm run build
```

Format the project or check formatting with:

```sh
npm run format
npm run format:check
```

The package entry point is `src/index.ts`; build output is written to `dist/`.
