# External visual fixtures

The committed manifest records public source URLs, media types and SHA-256 hashes.
Run `pnpm assets:fetch` from the harness to prepare its ignored binary cache.
Actual images are used; there are no blank replacements or committed binary
redistributions. Refresh the manifest deliberately with asset-recording mode,
review source and hash changes, then compare without network recording.
