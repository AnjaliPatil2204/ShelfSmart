# AI log

## Tools
Claude (chat, with a code sandbox): planning, first version of the code, tests and README.

## Key prompts
1. The full task brief, followed by "help me to buiild this".
(Add your own follow-up prompts, word for word.)

## Where the AI was wrong, and how it was caught
- Claude created folders with `mkdir {server,test,src}`. The sandbox shell did not expand the braces, so no source files were written. The test and build commands failed, which exposed it; Claude created the folders and rewrote the files. This was caught by Claude, not by me.
(Add what you find in your own review.)

## What I wrote or checked myself
(Fill in only what you actually did.)
