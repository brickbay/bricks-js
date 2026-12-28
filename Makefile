.PHONY: test typecheck check

test:
	node --test

typecheck:
	tsc --noEmit

check: typecheck test
