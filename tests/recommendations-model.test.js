import { describe, test } from 'node:test';
import assert from 'node:assert';
import cds from '@sap/cds';
import enhanceModel from '../lib/csn-enhancements/recommendations.js';

const compile = (annotateForeignKeys = {}) => {
  const csn = cds.compile.for.nodejs(
    cds.compile.to.csn(`
      entity Authors { key ID : Integer; name : String; }
      entity DbBooks {
        key ID   : Integer;
        author   : Association to Authors @Common.ValueList.CollectionPath: 'Authors';
        reviewer : Association to Authors @Common.ValueList.CollectionPath: 'Authors';
      }
      service S { @odata.draft.enabled entity Books as projection on DbBooks; }
    `)
  );
  // The CDS compiler does not accept annotations on generated foreign keys, so
  // they are set on the inferred model.
  for (const [fk, state] of Object.entries(annotateForeignKeys)) {
    csn.definitions['S.Books'].elements[fk]['@UI.RecommendationState'] = state;
  }
  enhanceModel(csn);
  return csn.definitions['S.Books_Recommendations']?.elements;
};

describe('Recommendation targets of opted-out foreign keys', () => {
  test('all value-help foreign keys are targets without an opt-out', () => {
    const targets = compile();
    assert.ok(targets.author_ID && targets.reviewer_ID);
  });

  for (const state of [0, false]) {
    test(`foreign key annotated with ${state} is skipped while its association is not opted out`, () => {
      const targets = compile({ author_ID: state });
      assert.ok(!('author_ID' in targets));
      assert.ok(targets.reviewer_ID);
    });
  }
});
