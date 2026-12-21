import { expect, test } from 'vitest';
import { readToken, signToken } from '../../src/common/signed-token.js';
import { isSigned } from '../../src/payments/monobank.js';

// The example from https://monobank.ua/api-docs/acquiring/dev/webhooks/verify
const KEY =
  'LS0tLS1CRUdJTiBQVUJMSUMgS0VZLS0tLS0KTUZrd0V3WUhLb1pJemowQ0FRWUlLb1pJemowREFRY0RRZ0FFQUc1LzZ3NnZubGJZb0ZmRHlYWE4vS29CbVVjTgo3NWJSUWg4MFBhaEdldnJoanFCQnI3OXNSS0JSbnpHODFUZVQ5OEFOakU1c0R3RmZ5Znhub0ZJcmZBPT0KLS0tLS1FTkQgUFVCTElDIEtFWS0tLS0tCg==';
const SIGNATURE =
  'MEUCIQC/mVKhi8FKoayul2Mim3E2oaIOCNJk5dEXxTqbkeJSOQIgOM0hsW0qcP2H8iXy1aQYpmY0SJWEaWur7nQXlKDCFxA=';
const BODY = `{
  "invoiceId": "p2_9ZgpZVsl3",
  "status": "created",
  "failureReason": "string",
  "amount": 4200,
  "ccy": 980,
  "finalAmount": 4200,
  "createdDate": "2019-08-24T14:15:22Z",
  "modifiedDate": "2019-08-24T14:15:22Z",
  "reference": "84d0070ee4e44667b31371d8f8813947",
  "cancelList": [
    {
      "status": "processing",
      "amount": 4200,
      "ccy": 980,
      "createdDate": "2019-08-24T14:15:22Z",
      "modifiedDate": "2019-08-24T14:15:22Z",
      "approvalCode": "662476",
      "rrn": "060189181768",
      "extRef": "635ace02599849e981b2cd7a65f417fe"
    }
  ]
}`;

test("monobank's own example passes the signature check", () => {
  expect(isSigned(Buffer.from(BODY), SIGNATURE, KEY)).toBe(true);
});

test('a changed amount or a broken signature does not', () => {
  expect(isSigned(Buffer.from(BODY.replace('4200', '4201')), SIGNATURE, KEY)).toBe(false);
  expect(isSigned(Buffer.from(BODY), 'garbage', KEY)).toBe(false);
  expect(isSigned(Buffer.from(BODY), SIGNATURE, 'garbage')).toBe(false);
});

test('a session token cannot be forged, reused with another key or used after its time', () => {
  const token = signToken('customer-1', 60, 'secret');
  expect(readToken(token, 'secret')).toBe('customer-1');
  expect(readToken(token, 'other')).toBeNull();
  expect(readToken(token.replace('customer-1', 'customer-2'), 'secret')).toBeNull();
  expect(readToken(signToken('customer-1', -1, 'secret'), 'secret')).toBeNull();
  expect(readToken('', 'secret')).toBeNull();
});
