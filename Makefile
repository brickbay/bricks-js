.PHONY: test typecheck build check site-build site-serve site-test

PORT ?= 8080

test:
	node --test

typecheck:
	tsc --noEmit

build:
	node scripts/build.mjs

check: typecheck test build

site-build:
	node scripts/build-site.mjs

site-serve: site-build
	python3 -m http.server $(PORT) --directory _site

site-test:
	node --test tests/site.test.ts
