import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { Auth } from '../src/auth'
import { catalogs, format, LOCALES, negotiate, plural, resolveLocale } from '../src/i18n'
import { config } from '../src/network'
import type { Store } from '../src/types'

test('panel locale uses explicit Chinese script before region and matches primary languages', () => {
  for (const [input, expected] of [
    ['zh-CN', 'zh'],
    ['zh-Hans-HK', 'zh'],
    ['zh-TW', 'zh-Hant'],
    ['zh-HK', 'zh-Hant'],
    ['zh-Hant', 'zh-Hant'],
    ['ZH_mo', 'zh-Hant'],
    ['zh-Hant-CN', 'zh-Hant'],
    ['zh', 'zh'],
    ['pt-PT', 'pt'],
    ['pt_BR', 'pt'],
    ['en-GB', 'en'],
    ['de-AT', 'de'],
    ['xx', 'en'],
    ['', 'en'],
    [undefined, 'en'],
    [null, 'en'],
  ] as const)
    assert.equal(resolveLocale(input), expected, String(input))
})

test('browser language preferences are bounded and stable, skipping unsupported and zero-weight entries', () => {
  assert.equal(negotiate('fr-CH, fr;q=0.9, en;q=0.8'), 'fr')
  assert.equal(negotiate('xx, ja;q=0.5'), 'ja')
  assert.equal(negotiate('de;q=0, es'), 'es')
  assert.equal(negotiate('*, tr;q=0.1, KO;q=0.9, ja;q=0.9'), 'ko')
  assert.equal(negotiate('de;q=invalid, en;q=0.8, ru;q=0.7'), 'en')
  assert.equal(negotiate('bad!?, *'), 'en')
  assert.equal(negotiate(undefined), 'en')
  assert.equal(negotiate('xx,'.repeat(20) + 'ja'), 'en')
  assert.equal(negotiate('x'.repeat(512) + ',fr'), 'en')
})

test('formats all placeholders once and selects plural forms with an other fallback', () => {
  assert.equal(format('{x} {x} {n}', { x: '$&{n}', n: 2 }), '$&{n} $&{n} 2')
  assert.equal(plural({ few: '{n} + {n}', other: 'fallback' }, 2, 'ru'), '2 + 2')
  assert.equal(plural({ other: '{n}' }, 1, 'en'), '1')
  assert.match(plural(catalogs.en.panel.selfTestOk, 1, 'en'), /1 tool is available/)
  assert.match(plural(catalogs.en.panel.selfTestOk, 0, 'en'), /0 tools are available/)
})

const shared = new Set(['panel.title', 'panel.kind.vpn'])
// Genuine cognates: the correct translation is spelled exactly like the English.
const cognates: Partial<Record<(typeof LOCALES)[number], string[]>> = {
  es: ['panel.kind.lan', 'panel.kind.internet', 'panel.authOAuth'],
  fr: ['panel.kind.lan', 'panel.kind.internet', 'panel.keyActive', 'panel.port', 'panel.diagnostics'],
  pt: ['panel.kind.lan', 'panel.kind.internet', 'panel.authOAuth'],
  de: ['panel.kind.lan', 'panel.kind.internet', 'panel.port'],
  tr: ['panel.kind.lan', 'panel.port'],
}
const placeholders = (value: string) => new Set(value.match(/\{\w+\}/g) ?? [])

for (const locale of LOCALES) {
  test('catalog integrity for ' + locale, () => {
    const source = readFileSync(new URL('../src/i18n/locales/' + locale + '.ts', import.meta.url), 'utf8')
    const translated = locale !== 'en' && !source.includes('TODO(translate)')
    const required = new Intl.PluralRules(locale).resolvedOptions().pluralCategories
    function check(actual: unknown, english: unknown, path: string) {
      if (typeof english === 'string') {
        assert.ok(typeof actual === 'string' && actual.trim(), path)
        // The approved English singular spells out the count as a literal 1.
        const template =
          locale === 'en' && path === 'panel.selfTestOk.one' ? actual.replace('1 tool', '{n} tool') : actual
        assert.deepEqual(placeholders(template), placeholders(english), path)
        if (translated && !shared.has(path) && !cognates[locale]?.includes(path))
          assert.notEqual(actual, english, path)
        return
      }
      assert.ok(actual && typeof actual === 'object' && english && typeof english === 'object', path)
      if ('other' in english) {
        for (const category of required) assert.ok(Object.hasOwn(actual, category), path + '.' + category)
        for (const [category, value] of Object.entries(actual)) {
          assert.match(category, /^(zero|one|two|few|many|other)$/)
          check(value, english.other, path + '.' + category)
          if (translated) assert.ok(!Object.values(english).includes(value), path + '.' + category)
        }
        return
      }
      assert.deepEqual(Object.keys(actual).sort(), Object.keys(english).sort(), path)
      for (const [key, value] of Object.entries(english)) {
        check(Reflect.get(actual, key), value, path ? path + '.' + key : key)
      }
    }
    check(catalogs[locale], catalogs.en, '')
  })
}

test('authorize page negotiates Japanese and escapes both catalog and client text inside the form page', async (t) => {
  const base = 'http://localhost'
  // The displayed client is the redirect URI. Seed storage to test raw markup
  // that registration would normally reject during URL canonicalization.
  const redirect = 'http://localhost/<script>&"'
  const store: Store = {
    async get<T>(key: string, fallback: T) {
      return key === 'clients' ? ([{ id: 'test', base, uris: [redirect] }] as T) : fallback
    },
    async set() {},
  }
  const auth = new Auth(store, store, () => config({}))
  await auth.init()
  const original = catalogs.ja.auth.returnTo
  t.after(() => {
    catalogs.ja.auth.returnTo = original
  })
  catalogs.ja.auth.returnTo = '<script> {client}'
  const server = createServer((req, res) => {
    void auth.oauth(base, new URL(req.url!, base), 'GET', '', res)
  }).listen(0, '127.0.0.1')
  t.after(() => {
    server.close()
  })
  await once(server, 'listening')
  const params = new URLSearchParams({
    client_id: 'test',
    redirect_uri: redirect,
    response_type: 'code',
    code_challenge_method: 'S256',
    code_challenge: 'a'.repeat(43),
  })
  const { port } = server.address() as { port: number }
  const response = await fetch('http://127.0.0.1:' + port + '/authorize?' + params, {
    headers: { 'Accept-Language': 'ja' },
  })
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('vary'), 'Accept-Language')
  assert.equal(response.headers.get('content-language'), 'ja')
  const html = await response.text()
  assert.ok(html.includes('<html lang="ja">'))
  assert.ok(html.includes('&lt;script&gt; <strong>http://localhost/&lt;script&gt;&amp;&quot;</strong>'))
  assert.ok(html.includes('<strong>read</strong>'))
  assert.doesNotMatch(html, /<script>/)
})
