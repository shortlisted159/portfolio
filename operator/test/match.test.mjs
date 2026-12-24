/* The checks that stand between the models and a recruiter */
import assert from 'assert'; import { readAsk, readVerdict } from '../src/match.js';
const job = 'We need someone with 7+ years of product management and strong SQL. Experience with voice AI agents is a plus.';
assert.deepEqual(readAsk('1. | must | 7+ years of product management.', job), { need: 'must', text: '7+ years of product management' }); assert.equal(readAsk('2 | nice | **Experience with voice AI agents**', job).need, 'nice');
assert.equal(readAsk('3 | must | Kubernetes cluster administration', job), null, 'an invented requirement is dropped'); assert.equal(readAsk('Here is the list:', job), null);
const asks = [{ text: '7+ years of product management' }, { text: 'Strong SQL' }, { text: 'Experience with voice AI agents' }, { text: '3 to 5 years in product' }], given = new Set(['who', 'road', 'calls', 'builder']);
const v = l => readVerdict(l, asks, given);
assert.equal(v('1 | shown | who | She has seven years.').verdict, 'partly', 'years are checked in code'); assert.match(v('1 | shown | who | x y z').text, /asks for 7 years/); assert.equal(v('4 | shown | who | She has four years of building products.').verdict, 'shown');
assert.deepEqual([v('2 | shown | sql | She writes SQL daily.').verdict, v('2 | shown | meru | Meru is hers.').verdict], ['missing', 'missing'], 'no passage, no claim');
assert.equal(v('3 | shown | [calls] | She built a phone agent that takes 400 to 500 calls a day.').id, 'calls'); assert.match(v('3 | shown | calls | It takes 9,000 calls a day.').text, /^See/, 'a made-up figure removes the sentence'); assert.equal(v('9 | shown | who | x'), null); assert.equal(v('2 | missing | none | SQL is not mentioned.').text, 'SQL is not mentioned.');
assert.match(v('3 | shown | builder | She sold more than $600K of agent work.').text, /^See/, 'credit for what others did'); assert.match(v('3 | shown | builder | More than $600K of agent work has been sold on it.').text, /^More/); console.log('job match checks ok');
