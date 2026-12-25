# Hebrew-only, with no i18n layer

Kolbo has no internationalization framework. UI strings are written directly in Hebrew in the code. Layout is RTL-native, built with logical CSS properties and with no LTR mode. Currency is always ILS. Code, identifiers and comments are in English. Serving Hebrew-speaking Israeli merchants is the product itself, and an i18n layer would add indirection to every string with no user benefit. A fork that wants other languages is expected to add i18n itself. Do not add a translation layer to core without revisiting this decision.
