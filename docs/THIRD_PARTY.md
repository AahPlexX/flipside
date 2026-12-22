# Third-party software

## @breezystack/lamejs

Flipside uses the `@breezystack/lamejs` fork of lamejs for MP3 encoding in the
export worker.

- Package: `@breezystack/lamejs` (pinned to 1.2.7 in `package.json`)
- Fork source: https://github.com/gideonstele/lamejs (the npm metadata lists
  `github.com/shijinyu/lamejs`, which now resolves to this repository)
- Original project: https://github.com/zhuker/lamejs
- License: LGPL-3.0 (as declared in the package's npm metadata)

The encoder is kept isolated in its own replaceable worker chunk. As of this
revision no source file imports the package yet: the export worker arrives in
the Phase 3 export round. The full license text and any additional attribution
requirements must be reviewed and completed before a production release; this
Phase 2 document is the notice stub required by the architecture decision
record.
