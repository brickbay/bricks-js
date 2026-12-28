.PHONY: test typecheck build check

test:
	node --test

typecheck:
	tsc --noEmit

build:
	node scripts/build.mjs

check: typecheck test build
