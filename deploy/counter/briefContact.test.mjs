import assert from 'node:assert/strict'
import {
  classifyContact,
  isValidEmail,
  isValidPhone,
  parseReachableContacts,
  parseTelegram,
} from './briefContact.mjs'

assert.equal(isValidEmail('a@b.co'), true)
assert.equal(isValidEmail('bad'), false)
assert.equal(isValidEmail('a@b'), false)
assert.equal(isValidPhone('+7 (999) 123-45-67'), true)
assert.equal(isValidPhone('123'), false)
assert.equal(isValidPhone('0000000000'), false)
assert.equal(parseTelegram('@gorelikov'), 'gorelikov')
assert.equal(parseTelegram('https://t.me/gorelikov'), 'gorelikov')
assert.equal(parseTelegram('ab'), null)
assert.equal(classifyContact('+79991234567'), 'phone')
assert.equal(classifyContact('@username'), 'telegram')
assert.equal(classifyContact('a@b.co'), 'email')
assert.equal(classifyContact('asdf'), null)

let p = parseReachableContacts('+79991234567', '')
assert.equal(p.ok, true)
assert.equal(p.phone, '+79991234567')

p = parseReachableContacts('', 'person@example.com')
assert.equal(p.ok, true)
assert.equal(p.email, 'person@example.com')

p = parseReachableContacts('@gorelikov', 'person@example.com')
assert.equal(p.ok, true)
assert.equal(p.telegram, 'gorelikov')
assert.equal(p.email, 'person@example.com')

p = parseReachableContacts('asdf', '')
assert.equal(p.ok, false)
p = parseReachableContacts('hi!!', '')
assert.equal(p.ok, false)
p = parseReachableContacts('12345', '')
assert.equal(p.ok, false)

p = parseReachableContacts('', 'not-email')
assert.equal(p.ok, false)

p = parseReachableContacts('', '')
assert.equal(p.ok, false)

console.log('briefContact.test.mjs: ok')
