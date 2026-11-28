# Wordle guess dictionaries

The two lexicon scripts contain 4–7 letter entries from the LibreOffice
English (US) and Russian Hunspell dictionaries at revision
`79195b017e6d70151337856c59e7d13d311d6630`. Spylls 0.1.7 generated word
forms from the affix rules and checked them against the respective Hunspell
dictionary. The generated lists exclude uppercase-only entries and punctuation.

The Russian list merges Ё with Е, matching keyboard input. The English list
also includes common British spelling variants. The Russian list retains four
previously accepted entries absent from the upstream list (ДОМЫ, ДРОН,
РОССИЯ and ЯЩИЦА). The generated files store the first two letters as keys
and place spaces around each suffix for exact lookup.

The source dictionaries and their distribution notices are linked below.
The copies of the notices in this repository accompany the modified data.

- [English source](https://github.com/LibreOffice/dictionaries/tree/79195b017e6d70151337856c59e7d13d311d6630/en) · [English notice](licenses/en.txt)
- [Russian source](https://github.com/LibreOffice/dictionaries/tree/79195b017e6d70151337856c59e7d13d311d6630/ru_RU) · [Russian notice](licenses/ru.txt)
